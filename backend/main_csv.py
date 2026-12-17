import os
import urllib.parse
import json
import random
import re
import threading
import logging
import time
import math
import secrets
from pathlib import Path
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional, List, Dict, Any, Tuple

import pandas as pd
import numpy as np
from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai
from google.genai import types
import joblib
from sklearn.cluster import DBSCAN
from sqlalchemy import create_engine, text

from dotenv import load_dotenv
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

# --- LOGGING (Item 8.1) ---
logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("rentvision")

# --- SECURE CONFIGURATION VIA ENVIRONMENT VARIABLES ---
load_dotenv()


def require_env(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


DB_USER = require_env("DB_USER")
DB_PASSWORD = urllib.parse.quote_plus(require_env("DB_PASSWORD"))
DB_HOST = require_env("DB_HOST")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "postgres")
GEMINI_API_KEY = require_env("GEMINI_API_KEY")
ADMIN_TOKEN = os.getenv("ADMIN_TOKEN")  # optional; endpoint disabled if unset

DATABASE_URL = f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
engine = create_engine(DATABASE_URL, pool_pre_ping=True, pool_size=10, max_overflow=20)

RF_MODEL_PATH = os.getenv("RF_MODEL_PATH", "rental_predictive_model.pkl")
AI_CACHE_CSV = "ai_insights_cache.csv"

GEMINI_MODEL = "gemini-2.5-flash-lite"

# Source table configuration: switch via RENTAL_TABLE env var (main_listings | rental_data_clean)
TABLE_PROFILES: Dict[str, Dict[str, str]] = {
    "main_listings": {
        "load_cols": (
            "state, district, standard_type, rent_price, descriptions, "
            "latitude, longitude, property_size as size_sqft, "
            "bedrooms as no_of_bedroom, bathrooms as no_of_bathroom, "
            "furnishing, property_type as strata, extract_date, "
            "property_name, address"
        ),
        "raw_cols": (
            "extract_date, standard_type, property_name, address, rent_price, "
            "property_size as size_sqft, bedrooms as no_of_bedroom, "
            "bathrooms as no_of_bathroom, furnishing, state, district, "
            "property_type as strata"
        ),
    },
    "rental_data_clean": {
        "load_cols": (
            "state, district, standard_type, rent_price, descriptions, "
            "latitude, longitude, property_size as size_sqft, "
            "bedrooms as no_of_bedroom, bathrooms as no_of_bathroom, "
            "furnishing, extract_date"
        ),
        "raw_cols": (
            "extract_date, standard_type, rent_price, "
            "property_size as size_sqft, bedrooms as no_of_bedroom, "
            "bathrooms as no_of_bathroom, furnishing, state, district"
        ),
    },
}

RENTAL_TABLE = os.getenv("RENTAL_TABLE", "rental_data_clean").strip()
if RENTAL_TABLE not in TABLE_PROFILES:
    raise RuntimeError(
        f"Invalid RENTAL_TABLE={RENTAL_TABLE!r}. Expected one of: {', '.join(sorted(TABLE_PROFILES))}"
    )

# Global state containers
df = pd.DataFrame()
inc_dist_master = pd.DataFrame()
inc_state_master = pd.DataFrame()
ai_cache_df = pd.DataFrame()
cache_lock = threading.Lock()
reload_lock = threading.Lock()  # Item 12.2

# Cleaned-name -> set of raw DB spellings, used by /raw-data (Tier 1 Item 5.2)
geo_raw_variants: Dict[str, Dict[str, set]] = {"state": {}, "district": {}}

# Item 12.1: cached /options payload
options_cache: Dict[str, Any] = {"all_types": [], "location_tree": {}}

# Item 8.3: startup status for /health
startup_status = {
    "source_table": RENTAL_TABLE,
    "df_rows": 0,
    "income_district_rows": 0,
    "income_state_rows": 0,
    "model_loaded": False,
    "feature_count": 0,
    "loaded_at": None,
    "last_reload_error": None,
}

rf_model = None
size_scaler = None
le_district = None
feature_columns: List[str] = []
target_transform: str = 'log1p'

# Item 9.1: client with 25 s timeout
client = genai.Client(
    api_key=GEMINI_API_KEY,
    http_options=types.HttpOptions(timeout=25_000),  # milliseconds
)


# --- PYDANTIC SCHEMAS ---
class PropData(BaseModel):
    strata: str = ""
    houseType: str
    district: Optional[str] = ""
    sqft: str
    beds: str
    baths: str
    furnishing: str
    amenities: List[str] = []


class ScenarioInput(BaseModel):
    id: int
    name: str
    data: PropData


class PredictRequest(BaseModel):
    scenarios: List[ScenarioInput] = Field(..., max_length=4)


class ExplainRequest(BaseModel):
    scenarios: List[Dict[str, Any]] = Field(..., max_length=4)


class VibeRequest(BaseModel):
    state: str
    district: str
    houseType: Optional[str] = ""


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=500)
    context: Dict[str, Any]


# --- HELPERS ---
def clean_listing_text(text_list: List[str]) -> List[str]:
    cleaned = []
    phone_pattern = re.compile(r'(\+?6?01)[0-46-9]-*[0-9]{7,8}')
    for t in text_list:
        if not t or pd.isna(t):
            continue
        s = re.sub(phone_pattern, '', str(t))
        s = re.sub(r'(call|whatsapp|contact)\s+(me|now|us)', '', s, flags=re.IGNORECASE)
        cleaned.append(s[:300].strip())
    return cleaned


GEO_ALIASES = {
    "w.p. kuala lumpur": "Kuala Lumpur",
    "wilayah persekutuan kuala lumpur": "Kuala Lumpur",
    "kuala lumpur": "Kuala Lumpur",
    "w.p. putrajaya": "Putrajaya",
    "putrajaya": "Putrajaya",
    "w.p. labuan": "Labuan",
    "labuan": "Labuan",
    "penang": "Pulau Pinang",
    "pulau pinang": "Pulau Pinang",
    "malacca": "Melaka",
    "melaka": "Melaka"
}


def clean_geo(name: Any) -> str:
    if pd.isna(name) or name is None:
        return ""
    name_str = str(name).strip()

    return GEO_ALIASES.get(name_str.lower(), name_str.title())


def build_geo_variants() -> Dict[str, Dict[str, set]]:
    """Map every cleaned state/district name to the set of raw DB spellings that produce it."""
    variants_out: Dict[str, Dict[str, set]] = {"state": {}, "district": {}}
    try:
        raw = pd.read_sql_query(f"SELECT DISTINCT state, district FROM {RENTAL_TABLE}", engine)
    except Exception as e:
        logger.exception("Failed to build geo variants: %s", e)
        return variants_out
    for col in ("state", "district"):
        variants: Dict[str, set] = {}
        for v in raw[col].dropna().unique():
            variants.setdefault(clean_geo(v), set()).add(str(v).lower())
        variants_out[col] = variants
    return variants_out


def build_options(frame: pd.DataFrame) -> Dict[str, Any]:
    """Item 12.1: compute /options once at load time."""
    if frame.empty:
        return {"all_types": [], "location_tree": {}}
    tree: Dict[str, Dict[str, List[str]]] = {}
    for (state, district), types_ in frame.groupby(["state", "district"])["standard_type"].unique().items():
        tree.setdefault(state, {})[district] = sorted(types_.tolist())
    return {
        "all_types": sorted(frame["standard_type"].dropna().unique().tolist()),
        "location_tree": tree,
    }


def simple_grid_aggregation(points_df: pd.DataFrame, grid_size: float = 0.01) -> List[List[Any]]:
    if points_df.empty:
        return []
    try:
        agg_df = points_df.copy()
        agg_df['lat_grid'] = np.round(agg_df['latitude'] / grid_size) * grid_size
        agg_df['lng_grid'] = np.round(agg_df['longitude'] / grid_size) * grid_size

        grid_stats = agg_df.groupby(['lat_grid', 'lng_grid']).agg(
            latitude=('latitude', 'mean'),
            longitude=('longitude', 'mean'),
            cluster_median=('rent_price', 'median'),
            total_houses=('rent_price', 'count')
        ).reset_index()

        grid_stats['above_count'] = 0
        grid_stats['above_avg'] = 0
        grid_stats['below_count'] = 0
        grid_stats['below_avg'] = 0

        return grid_stats[['latitude', 'longitude', 'cluster_median', 'total_houses',
                           'above_count', 'above_avg', 'below_count', 'below_avg']].values.tolist()
    except Exception as e:
        logger.warning("Grid aggregation fallback failed: %s", e)
        return []


# --- GEMINI VALIDATION HELPERS (Item 9.2) ---
def parse_json_response(response) -> dict:
    raw = getattr(response, "text", None)
    if not raw:
        raise ValueError("Empty Gemini response (possibly blocked)")
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip()).strip()
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Gemini response is not a JSON object")
    return data


def clean_str(value, max_len, default=""):
    return value.strip()[:max_len] if isinstance(value, str) else default


def to_number(value):
    try:
        n = float(value)
    except (TypeError, ValueError):
        return None
    return n if math.isfinite(n) else None


VIBE_KEYS = ["Luxury", "Family", "Student", "Transit", "Commercial"]
CHART_TYPES = {"bar", "pie", "line"}


def validate_vibes(d: dict) -> dict:
    raw_vibes = d.get("vibes")
    if not isinstance(raw_vibes, dict):
        raise ValueError("vibes missing")
    vibes = {}
    for k in VIBE_KEYS:
        n = to_number(raw_vibes.get(k))
        if n is None:
            raise ValueError(f"vibe '{k}' invalid")
        vibes[k] = int(max(0, min(100, round(n))))
    summary = clean_str(d.get("summary"), 600)
    if not summary:
        raise ValueError("summary missing")
    score = to_number(d.get("openness_score"))
    score = 5 if score is None else score
    if score > 10:
        score = round(score / 10)
    tags = d.get("tags") if isinstance(d.get("tags"), list) else []
    return {
        "vibes": vibes,
        "openness_score": max(1, min(10, int(score))),
        "anchor_identity": clean_str(d.get("anchor_identity"), 80) or "Not specified",
        "tags": [clean_str(t, 40) for t in tags if isinstance(t, str) and t.strip()][:5],
        "summary": summary,
    }


def validate_chat(d: dict) -> dict:
    reply = clean_str(d.get("reply"), 2000)
    if not reply:
        raise ValueError("reply missing")
    chart, clean_chart = d.get("chart"), None
    if isinstance(chart, dict) and chart.get("type") in CHART_TYPES and isinstance(chart.get("data"), list):
        points = []
        for item in chart["data"][:30]:
            if isinstance(item, dict):
                name, value = clean_str(item.get("name"), 40), to_number(item.get("value"))
                if name and value is not None:
                    points.append({"name": name, "value": value})
        if points:
            clean_chart = {"type": chart["type"], "data": points}
    return {"reply": reply, "chart": clean_chart}


def validate_explanation(d: dict) -> dict:
    body = clean_str(d.get("text"), 3000)
    if not body:
        raise ValueError("text missing")
    keys = ("top_driver_label", "top_driver_value", "negative_driver_label", "negative_driver_value")
    return {"text": body, **{k: clean_str(d.get(k), 80) or "-" for k in keys}}


def call_gemini_json(contents: list, validator, retries: int = 1) -> dict:
    last_err = None
    for attempt in range(retries + 1):
        try:
            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=contents,
                config={"response_mime_type": "application/json"},
            )
            return validator(parse_json_response(response))
        except ValueError as e:
            last_err = e
            logger.warning("Gemini output invalid (attempt %d): %s", attempt + 1, e)
        # timeouts / auth / quota propagate immediately
    raise last_err


def analyze_market_vibes(description_list: List[str], location_name: str) -> Tuple[Dict[str, Any], bool]:
    sample_size = min(len(description_list), 15)
    selected_descriptions = random.sample(description_list, sample_size)
    clean_descriptions = clean_listing_text(selected_descriptions)
    combined_text = "\n---\n".join(clean_descriptions)

    prompt = f"""
    You are a Real Estate Strategy Consultant analyzing {location_name}.
    Read the {sample_size} listing descriptions provided below.

    TASK: Extract insights from the text and output ONLY valid JSON.

    RULES FOR JSON VALUES:
    - "vibes": Assign an integer score (0-100) for EXACTLY these 5 keys: "Luxury", "Family", "Student", "Transit", "Commercial".
    - "openness_score": 1 to 10 (1 = highly restrictive/strict rules, 10 = completely welcoming).
    - "anchor_identity": 2-4 words summarizing the main draw.
    - "tags": Array of 3 to 5 unique selling points.
    - "summary": Write ONE descriptive sentence analyzing the market.

    EXPECTED JSON STRUCTURE:
    {{
        "vibes": {{"Luxury": int, "Family": int, "Student": int, "Transit": int, "Commercial": int}},
        "openness_score": int,
        "anchor_identity": "string",
        "tags": ["string", "string", "string"],
        "summary": "string"
    }}
    """
    try:
        parsed = call_gemini_json([prompt, combined_text], validate_vibes)
        return parsed, True
    except Exception as e:
        logger.warning("Gemini vibe analysis failed: %s", e)
        return {
            "vibes": {"Luxury": 0, "Family": 0, "Student": 0, "Transit": 0, "Commercial": 0},
            "openness_score": 5,
            "anchor_identity": "Analysis Unavailable",
            "tags": ["Service Unavailable"],
            "summary": "AI market vibe analysis could not be completed at this time.",
            "fallback": True,
        }, False


# --- DISTRICT-AWARE LAND-POLYGON COORDINATE FILTER ---
_DISTRICT_POLYS: Optional[Dict[Tuple[str, str], List[Tuple[float, float, float, float, List[List[float]]]]]] = None
_STATE_POLYS: Optional[Dict[str, List[Tuple[float, float, float, float, List[List[float]]]]]] = None
_DISTRICT_ALIASES = {
    "larut & matang": "larut dan matang",
}


def _norm_poly_district(name: Any) -> str:
    cleaned = clean_geo(name).lower()
    if cleaned.startswith("daerah "):
        cleaned = cleaned[7:].strip()
    return _DISTRICT_ALIASES.get(cleaned, cleaned)


def _get_district_and_state_polys() -> Tuple[
    Dict[Tuple[str, str], List[Tuple[float, float, float, float, List[List[float]]]]],
    Dict[str, List[Tuple[float, float, float, float, List[List[float]]]]],
]:
    """Lazy-load Malaysia ADM2 district & state exterior polygon rings for coordinate validation."""
    global _DISTRICT_POLYS, _STATE_POLYS
    if _DISTRICT_POLYS is not None and _STATE_POLYS is not None:
        return _DISTRICT_POLYS, _STATE_POLYS

    geojson_path = Path(__file__).resolve().parent.parent / "public" / "data" / "administrative_2_district.geojson"
    dist_map: Dict[Tuple[str, str], List[Tuple[float, float, float, float, List[List[float]]]]] = {}
    state_map: Dict[str, List[Tuple[float, float, float, float, List[List[float]]]]] = {}

    if geojson_path.exists():
        try:
            with open(geojson_path, "r", encoding="utf-8") as f:
                gj = json.load(f)
            for feat in gj.get("features", []):
                props = feat.get("properties") or {}
                st_key = clean_geo(props.get("state", "")).lower()
                dt_key = _norm_poly_district(props.get("district", ""))
                geom = feat.get("geometry") or {}
                gtype = geom.get("type")
                coords = geom.get("coordinates") or []
                rings = [coords[0]] if gtype == "Polygon" and coords else (
                    [p[0] for p in coords if p] if gtype == "MultiPolygon" else []
                )
                for ring in rings:
                    xs = [pt[0] for pt in ring]
                    ys = [pt[1] for pt in ring]
                    entry = (min(xs) - 0.025, max(xs) + 0.025, min(ys) - 0.025, max(ys) + 0.025, ring)
                    dist_map.setdefault((st_key, dt_key), []).append(entry)
                    state_map.setdefault(st_key, []).append(entry)
        except Exception as exc:
            logger.warning("Failed to load Malaysia district GeoJSON (%s): %s", geojson_path, exc)

    _DISTRICT_POLYS = dist_map
    _STATE_POLYS = state_map
    return dist_map, state_map


def _point_in_ring(x: float, y: float, ring: List[List[float]]) -> bool:
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _is_in_polys(
    lat: float,
    lon: float,
    polys: List[Tuple[float, float, float, float, List[List[float]]]],
) -> bool:
    if not (0.8 <= lat <= 7.5 and 99.5 <= lon <= 119.5):
        return False
    if not polys:
        return True
    for dlat, dlon in ((0.0, 0.0), (0.015, 0.0), (-0.015, 0.0), (0.0, 0.015), (0.0, -0.015)):
        px, py = lon + dlon, lat + dlat
        for minx, maxx, miny, maxy, ring in polys:
            if minx <= px <= maxx and miny <= py <= maxy and _point_in_ring(px, py, ring):
                return True
    return False


def filter_malaysia_land_coords(frame: pd.DataFrame) -> pd.DataFrame:
    """Null out off-land/sea or wrong-state/district coordinates at load time so map pins stay accurate."""
    if "latitude" not in frame.columns or "longitude" not in frame.columns:
        return frame
    frame["latitude"] = pd.to_numeric(frame["latitude"], errors="coerce")
    frame["longitude"] = pd.to_numeric(frame["longitude"], errors="coerce")
    dist_map, state_map = _get_district_and_state_polys()
    valid_mask = frame["latitude"].between(0.8, 7.5) & frame["longitude"].between(99.5, 119.5)

    if valid_mask.any() and dist_map:
        sub = frame.loc[valid_mask, ["state", "district", "latitude", "longitude"]].drop_duplicates()
        bad_keys = set()
        for r in sub.itertuples(index=False):
            st_key = clean_geo(r.state).lower()
            dt_key = _norm_poly_district(r.district)
            polys = dist_map.get((st_key, dt_key)) or state_map.get(st_key) or []
            if not _is_in_polys(float(r.latitude), float(r.longitude), polys):
                bad_keys.add((r.state, r.district, float(r.latitude), float(r.longitude)))
        if bad_keys:
            row_keys = zip(frame["state"], frame["district"], frame["latitude"], frame["longitude"])
            in_district_mask = [k not in bad_keys for k in row_keys]
            valid_mask = valid_mask & pd.Series(in_district_mask, index=frame.index)

    dropped = int((~valid_mask & frame["latitude"].notna()).sum())
    frame.loc[~valid_mask, ["latitude", "longitude"]] = np.nan
    if dropped:
        logger.info("Filtered %d off-land/mismatched coordinates from map plotting.", dropped)
    return frame


# --- DATASET LOADING (Item 8.2) ---
def load_dataset() -> dict:
    """Build a fresh dataset dict; does NOT touch globals."""
    t0 = time.time()

    load_cols = TABLE_PROFILES[RENTAL_TABLE]["load_cols"]
    query = f"""
        SELECT 
            {load_cols}
        FROM {RENTAL_TABLE}
        WHERE rent_price IS NOT NULL
    """
    new_df = pd.read_sql_query(query, engine)
    new_df['rent_price'] = pd.to_numeric(
        new_df['rent_price'].astype(str).str.replace(r'[^\d.]', '', regex=True),
        errors='coerce'
    )
    new_df = new_df.dropna(subset=['rent_price'])
    new_df['state'] = new_df['state'].apply(clean_geo)
    new_df['district'] = new_df['district'].apply(clean_geo)
    new_df['standard_type'] = new_df['standard_type'].astype(str).str.strip().str.title()
    new_df = filter_malaysia_land_coords(new_df)

    if new_df.empty:
        raise RuntimeError("main_listings returned 0 usable rows")
    required = {"state", "district", "standard_type", "rent_price"}
    if not required.issubset(new_df.columns):
        raise RuntimeError(f"Missing columns: {required - set(new_df.columns)}")

    # income tables (start from empty frames with columns so /search can't KeyError)
    new_inc_dist = pd.DataFrame(columns=["state", "district", "income_median"])
    new_inc_state = pd.DataFrame(columns=["state", "income_median"])

    district_latest = pd.read_sql_query("SELECT MAX(date) as latest_date FROM hh_income_district", engine)
    state_latest = pd.read_sql_query("SELECT MAX(date) as latest_date FROM hh_income_state", engine)

    district_date = district_latest['latest_date'].iloc[0] if not district_latest.empty else None
    state_date = state_latest['latest_date'].iloc[0] if not state_latest.empty else None

    if district_date:
        new_inc_dist = pd.read_sql_query(
            text("SELECT * FROM hh_income_district WHERE date = :dt"),
            engine,
            params={"dt": district_date}
        )
        new_inc_dist['state'] = new_inc_dist['state'].apply(clean_geo)
        new_inc_dist['district'] = new_inc_dist['district'].apply(clean_geo)
        new_inc_dist = new_inc_dist.drop_duplicates(subset=['state', 'district'], keep='first')

    if state_date:
        new_inc_state = pd.read_sql_query(
            text("SELECT * FROM hh_income_state WHERE date = :dt"),
            engine,
            params={"dt": state_date}
        )
        new_inc_state['state'] = new_inc_state['state'].apply(clean_geo)
        new_inc_state = new_inc_state.drop_duplicates(subset=['state'], keep='first')

    logger.info(
        "Loaded %d listings (%d with coordinates) in %.1fs; income rows: %d district / %d state",
        len(new_df), int(new_df["latitude"].notna().sum()), time.time() - t0,
        len(new_inc_dist), len(new_inc_state),
    )
    if new_inc_dist.empty or new_inc_state.empty:
        logger.warning("An income table is empty - rent-to-income ratios will be 0")

    new_geo_variants = build_geo_variants()
    new_options = build_options(new_df)

    return {
        "df": new_df,
        "inc_dist": new_inc_dist,
        "inc_state": new_inc_state,
        "geo_variants": new_geo_variants,
        "options": new_options,
    }


def apply_dataset(ds: dict):
    global df, inc_dist_master, inc_state_master, geo_raw_variants, options_cache
    df = ds["df"]
    inc_dist_master = ds["inc_dist"]
    inc_state_master = ds["inc_state"]
    geo_raw_variants = ds["geo_variants"]
    options_cache = ds["options"]
    startup_status.update(
        df_rows=len(df),
        income_district_rows=len(inc_dist_master),
        income_state_rows=len(inc_state_master),
        loaded_at=datetime.now().isoformat(),
    )


def load_ai_cache():
    global ai_cache_df
    if os.path.exists(AI_CACHE_CSV):
        ai_cache_df = pd.read_csv(AI_CACHE_CSV)
    else:
        ai_cache_df = pd.DataFrame(columns=["cache_key", "insights_json", "timestamp"])
        ai_cache_df.to_csv(AI_CACHE_CSV, index=False)


def load_model():
    global rf_model, size_scaler, le_district, feature_columns, target_transform
    if not os.path.exists(RF_MODEL_PATH):
        logger.warning("Model file not found at %s - predictor will use its fallback formula", RF_MODEL_PATH)
        return
    try:
        model_bundle = joblib.load(RF_MODEL_PATH)
        if isinstance(model_bundle, dict):
            rf_model = model_bundle.get('model')
            size_scaler = model_bundle.get('size_scaler')
            le_district = model_bundle.get('le_district')
            feature_columns = model_bundle.get('feature_columns', [])
            target_transform = model_bundle.get('target_transform', 'log1p')
        else:
            rf_model = model_bundle
        startup_status.update(model_loaded=rf_model is not None, feature_count=len(feature_columns))
        if rf_model is not None and not feature_columns:
            logger.warning("Model bundle has no feature_columns - predictions will fall back")
    except Exception:
        logger.exception("Model failed to load - predictor will use its fallback formula")


# --- APPLICATION LIFECYCLE (Item 8.3) ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Loading datasets from PostgreSQL...")
    apply_dataset(load_dataset())   # any error here aborts startup on purpose
    load_ai_cache()
    load_model()                    # non-fatal: logged and flagged in /health
    logger.info("Startup complete: %s", startup_status)
    yield
    logger.info("Releasing database connection pools...")
    engine.dispose()


# --- APP SETUP ---
ENABLE_DOCS = os.getenv("ENABLE_DOCS", "false").lower() == "true"

app = FastAPI(
    title="Real Estate Market Surveillance Engine",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

ALLOWED_ORIGINS = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


# --- HEALTH (Item 8.4) ---
@app.get("/health")
def health():
    db_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        logger.warning("Health check: database unreachable")
        db_ok = False
    data_ok = not df.empty
    model_ok = startup_status["model_loaded"]
    body = {
        "status": "ok" if (db_ok and data_ok and model_ok) else "degraded",
        "database": db_ok,
        "data_loaded": data_ok,
        "model_loaded": model_ok,
        "income_loaded": startup_status["income_district_rows"] > 0 and startup_status["income_state_rows"] > 0,
        "gemini_configured": bool(GEMINI_API_KEY),
        "rows": startup_status["df_rows"],
        "loaded_at": startup_status["loaded_at"],
    }
    return JSONResponse(body, status_code=200 if (db_ok and data_ok) else 503)


# --- ROUTES ---
@app.get("/options")
def get_form_options():
    # Item 12.1: return the cached value
    return options_cache


@app.get("/stats")
def get_home_stats():
    if df.empty:
        return {"median_rent": 0, "total_listings": 0, "total_states": 0, "total_districts": 0}
    return {
        "median_rent": int(df['rent_price'].median()),
        "total_listings": int(len(df)),
        "total_states": int(df['state'].nunique()),
        "total_districts": int(df['district'].nunique())
    }


def _safe_group_median(series: pd.Series, *, positive_only: bool = False, as_int: bool = False, decimals: int = 1):
    nums = pd.to_numeric(series, errors="coerce").dropna()
    nums = nums[nums > 0] if positive_only else nums[nums >= 0]
    if nums.empty:
        return None
    med = float(nums.median())
    if not math.isfinite(med):
        return None
    if as_int:
        return int(round(med))
    return int(med) if med.is_integer() else round(med, decimals)


@app.get("/home-segments")
def get_home_segments():
    if df.empty or "standard_type" not in df.columns or "rent_price" not in df.columns:
        return {"total_listings": 0, "segments": []}

    total_listings = int(len(df))
    type_str = df["standard_type"].astype(str).str.strip()
    invalid_types = {"", "nan", "none", "null", "na", "n/a", "unknown"}
    valid_mask = df["standard_type"].notna() & ~type_str.str.lower().isin(invalid_types)
    valid_df = df.loc[valid_mask]
    if valid_df.empty:
        return {"total_listings": total_listings, "segments": []}

    bed_col = next((c for c in ("no_of_bedroom", "bedrooms") if c in valid_df.columns), None)
    bath_col = next((c for c in ("no_of_bathroom", "bathrooms") if c in valid_df.columns), None)
    size_col = next((c for c in ("size_sqft", "property_size") if c in valid_df.columns), None)

    top_counts = valid_df["standard_type"].value_counts().head(6)
    top_df = valid_df[valid_df["standard_type"].isin(top_counts.index)]
    grouped = {k: grp for k, grp in top_df.groupby("standard_type", sort=False)}

    segments = []
    for prop_type, count_val in top_counts.items():
        grp = grouped.get(prop_type)
        if grp is None or grp.empty:
            continue
        count_int = int(count_val)
        median_rent = _safe_group_median(grp["rent_price"], positive_only=True, as_int=True)
        if median_rent is None:
            median_rent = _safe_group_median(grp["rent_price"], positive_only=False, as_int=True) or 0
        median_rent_per_sqft = None
        if size_col:
            rents = pd.to_numeric(grp["rent_price"], errors="coerce")
            sizes = pd.to_numeric(grp[size_col], errors="coerce")
            valid_pairs = (rents > 0) & (sizes > 0) & np.isfinite(rents) & np.isfinite(sizes)
            rent_per_sqft = rents[valid_pairs] / sizes[valid_pairs]
            median_rent_per_sqft = _safe_group_median(rent_per_sqft, positive_only=True, decimals=2)
        segments.append({
            "type": str(prop_type),
            "count": count_int,
            "share_pct": round((count_int / total_listings) * 100, 1) if total_listings > 0 else 0.0,
            "median_rent": median_rent,
            "median_rent_per_sqft": median_rent_per_sqft,
            "median_bedrooms": _safe_group_median(grp[bed_col], positive_only=False, as_int=False) if bed_col else None,
            "median_bathrooms": _safe_group_median(grp[bath_col], positive_only=True, as_int=False) if bath_col else None,
            "median_size": _safe_group_median(grp[size_col], positive_only=True, as_int=True) if size_col else None,
        })

    return {"total_listings": total_listings, "segments": segments}


@app.get("/search")
def search_rentals(state: str, district: str, houseType: str = ""):
    if df.empty:
        return {"found": False}

    cleaned_state = clean_geo(state)
    cleaned_district = clean_geo(district)

    mask = (
        (df['state'] == cleaned_state) &
        (df['district'] == cleaned_district) &
        (df['rent_price'] > 0)
    )
    district_df = df[mask]
    if district_df.empty:
        return {"found": False}

    target_df = district_df[district_df['standard_type'] == houseType].copy() if houseType.strip() else district_df.copy()
    if target_df.empty:
        return {"found": False}

    total_listings = len(target_df)
    target_df['latitude'] = pd.to_numeric(target_df['latitude'], errors='coerce')
    target_df['longitude'] = pd.to_numeric(target_df['longitude'], errors='coerce')
    valid_geo_df = target_df.dropna(subset=['latitude', 'longitude'])
    valid_geo_df = valid_geo_df[
        valid_geo_df['latitude'].between(0.8, 7.5) &
        valid_geo_df['longitude'].between(99.5, 119.5)
    ].copy()

    median_rent = int(target_df['rent_price'].median())
    min_rent = int(target_df['rent_price'].min())
    max_rent = int(target_df['rent_price'].max())

    local_income = 0.0
    dist_match = inc_dist_master[(inc_dist_master['state'] == cleaned_state) & (inc_dist_master['district'] == cleaned_district)]
    if not dist_match.empty:
        local_income = float(dist_match['income_median'].iloc[0])
    else:
        state_match = inc_state_master[inc_state_master['state'] == cleaned_state]
        if not state_match.empty:
            local_income = float(state_match['income_median'].iloc[0])

    rent_to_income_ratio = round((median_rent / local_income) * 100, 1) if local_income > 0 else 0

    features = {
        "sqft": int(target_df['size_sqft'].median()) if 'size_sqft' in target_df.columns and not pd.isna(target_df['size_sqft'].median()) else None,
        "beds": int(target_df['no_of_bedroom'].mode()[0]) if 'no_of_bedroom' in target_df.columns and not target_df['no_of_bedroom'].mode().empty else None,
        "baths": int(target_df['no_of_bathroom'].mode()[0]) if 'no_of_bathroom' in target_df.columns and not target_df['no_of_bathroom'].mode().empty else None,
        "furnishing": str(target_df['furnishing'].mode()[0]).title() if 'furnishing' in target_df.columns and not target_df['furnishing'].mode().empty else None
    }

    comp_stats = district_df.groupby('standard_type')['rent_price'].median().reset_index()
    comparison_list = [
        {"type": row['standard_type'], "medianRent": int(row['rent_price'])}
        for _, row in comp_stats.iterrows() if not houseType or row['standard_type'] != houseType
    ]
    comparison_list.sort(key=lambda x: x['medianRent'], reverse=True)

    trend_data = []
    if 'extract_date' in target_df.columns:
        valid_dates = target_df.assign(date=pd.to_datetime(target_df['extract_date'], dayfirst=True, errors='coerce')).dropna(subset=['date']).copy()
        if not valid_dates.empty:
            valid_dates['month_year'] = valid_dates['date'].dt.to_period('D').astype(str)
            trend_data = valid_dates.groupby('month_year')['rent_price'].median().reset_index().rename(
                columns={'month_year': 'name', 'rent_price': 'price'}
            ).to_dict('records')

    distribution_data = []
    prices = target_df['rent_price'].dropna()
    if not prices.empty:
        max_val = int(prices.max())
        bins = range(0, max_val + 500, 500)
        labels = [f"{i}-{i+500}" for i in bins[:-1]]
        price_dist = pd.cut(prices, bins=bins, labels=labels, right=False).value_counts().sort_index()
        distribution_data = [{"range": k, "count": int(v)} for k, v in price_dist.items() if v > 0]

    points = []
    center_lat, center_lng = 3.1319, 101.6841
    map_min, map_max = 0, 0
    mapped_listings = 0

    if not valid_geo_df.empty:
        sampled_df = valid_geo_df.sample(n=min(len(valid_geo_df), 5000), random_state=42).copy()
        try:
            coords_rad = np.radians(sampled_df[['latitude', 'longitude']].values)
            db = DBSCAN(eps=0.5 / 6371.0, min_samples=1, metric='haversine', algorithm='ball_tree')
            sampled_df['cluster'] = db.fit_predict(coords_rad)

            cluster_stats = sampled_df.groupby('cluster').agg(
                latitude=('latitude', 'mean'),
                longitude=('longitude', 'mean'),
                cluster_median=('rent_price', 'median'),
                total_houses=('rent_price', 'count')
            ).reset_index()

            merged = sampled_df.merge(cluster_stats[['cluster', 'cluster_median']], on='cluster')
            above_stats = merged[merged['rent_price'] > merged['cluster_median']].groupby('cluster').agg(
                above_count=('rent_price', 'count'), above_avg=('rent_price', 'mean')
            ).reset_index()
            below_stats = merged[merged['rent_price'] <= merged['cluster_median']].groupby('cluster').agg(
                below_count=('rent_price', 'count'), below_avg=('rent_price', 'mean')
            ).reset_index()

            final_clusters = cluster_stats.merge(above_stats, on='cluster', how='left').merge(below_stats, on='cluster', how='left').fillna(0)
            points = final_clusters[['latitude', 'longitude', 'cluster_median', 'total_houses', 'above_count', 'above_avg', 'below_count', 'below_avg']].values.tolist()

            center_lat = float(final_clusters['latitude'].mean())
            center_lng = float(final_clusters['longitude'].mean())
            map_min = int(final_clusters['cluster_median'].min())
            map_max = int(final_clusters['cluster_median'].max())
            mapped_listings = len(points)
        except Exception as e:
            logger.warning("Clustering failed: %s. Falling back to grid aggregation.", e)
            points = simple_grid_aggregation(sampled_df)
            if points:
                mapped_listings = len(points)
                center_lat = sum(p[0] for p in points) / len(points)
                center_lng = sum(p[1] for p in points) / len(points)
                map_min = int(min(p[2] for p in points))
                map_max = int(max(p[2] for p in points))

    return {
        "found": True,
        "location": f"{cleaned_district}, {cleaned_state}",
        "total_listings": total_listings,
        "mapped_listings": mapped_listings,
        "medianRent": median_rent,
        "minRent": min_rent,
        "maxRent": max_rent,
        "suitableIncome": round(median_rent / 0.3),
        "localIncome": int(local_income),
        "rentToIncomeRatio": rent_to_income_ratio,
        "coordinates": [center_lat, center_lng],
        "points": points,
        "mapMin": map_min,
        "mapMax": map_max,
        "commonFeatures": features,
        "trends": trend_data,
        "distribution": distribution_data,
        "comparison": comparison_list
    }


@app.post("/analyze-vibe")
@limiter.limit("5/minute")
def analyze_vibe_endpoint(request: Request, req: VibeRequest):
    global ai_cache_df
    req.state = clean_geo(req.state)
    req.district = clean_geo(req.district)

    ht_key = req.houseType.strip().lower() if req.houseType else "all_types"
    cache_key = f"{req.state}_{req.district}_{ht_key}".lower()

    with cache_lock:
        if not ai_cache_df.empty and cache_key in ai_cache_df['cache_key'].values:
            cached_json_str = ai_cache_df.loc[ai_cache_df['cache_key'] == cache_key, 'insights_json'].iloc[0]
            return json.loads(cached_json_str)

    mask = (df['state'] == req.state) & (df['district'] == req.district)
    if req.houseType and req.houseType.strip():
        mask = mask & (df['standard_type'] == req.houseType)
        location_label = f"{req.houseType} in {req.district}, {req.state}"
    else:
        location_label = f"All property types in {req.district}, {req.state}"

    text_data = df.loc[mask, 'descriptions'].dropna().astype(str).tolist()
    if not text_data:
        return {
            "vibes": {"Luxury": 0, "Family": 0, "Student": 0, "Transit": 0, "Commercial": 0},
            "openness_score": 5,
            "anchor_identity": "Data Unavailable",
            "tags": ["No Data"],
            "summary": "Not enough listing descriptions in this area to generate an AI market vibe analysis."
        }

    insights, from_ai = analyze_market_vibes(text_data, location_label)

    if not from_ai:
        return insights

    with cache_lock:
        try:
            new_row = pd.DataFrame([{
                "cache_key": cache_key,
                "insights_json": json.dumps(insights),
                "timestamp": datetime.now().isoformat()
            }])
            ai_cache_df = pd.concat([ai_cache_df, new_row], ignore_index=True)
            ai_cache_df.to_csv(AI_CACHE_CSV, index=False)
        except Exception:
            logger.exception("Failed to update cache CSV")

    return insights


@app.post("/chat")
@limiter.limit("10/minute")
def chat_with_analyst(request: Request, req: ChatRequest):
    allowed_keys = {"location", "medianRent", "ai_insights", "comparison", "distribution", "trends"}
    filtered_context = {k: v for k, v in req.context.items() if k in allowed_keys}
    if len(json.dumps(filtered_context)) > 100_000:
        raise HTTPException(status_code=413, detail="Context too large")

    try:
        ctx = filtered_context
        location = ctx.get('location', 'Unknown')
        median = ctx.get('medianRent', 'N/A')
        insights = ctx.get('ai_insights') or {}
        summary = insights.get('summary', '')
        anchor = insights.get('anchor_identity', 'Not specified')

        system_prompt = f"""
        You are an expert Real Estate Data Analyst for {location}.
        Current Market Data:
        - Median Rent: RM {median}
        - Market Anchor: {anchor}
        - AI Summary: {summary}

        Market Context:
        - Property Type Comparison: {json.dumps(ctx.get('comparison', []))}
        - Price Distribution: {json.dumps(ctx.get('distribution', []))}
        - Historical Trends: {json.dumps(ctx.get('trends', []))}

        INSTRUCTIONS:
        - Answer the user's question concisely.
        - If the user asks for breakdowns, comparisons, or distributions, supply the `chart` object.
        - Output STRICTLY valid JSON with no markdown wrapping:
        {{
            "reply": "Conversational reply text.",
            "chart": {{
                "type": "bar",
                "data": [{{"name": "Category", "value": 1500}}]
            }}
        }}
        Set "chart" to null if no visual comparison is requested.
        """
        return call_gemini_json([system_prompt, f"User Question: {req.message}"], validate_chat)
    except Exception:
        logger.exception("Chat API Error")
        return {
            "reply": "Sorry, I encountered an error generating the market analysis.",
            "chart": None,
            "fallback": True,
        }


MONTH_NAMES_MY = {
    1: "Jan", 2: "Feb", 3: "Mac", 4: "Apr", 5: "Mei", 6: "Jun",
    7: "Jul", 8: "Ogos", 9: "Sep", 10: "Okt", 11: "Nov", 12: "Dis",
}


def format_month_year_my(dt: pd.Timestamp) -> str:
    return f"{MONTH_NAMES_MY[dt.month]} {dt.year}"


@app.get("/portal-metadata")
def get_portal_metadata():
    try:
        query = f"""
            SELECT MIN(extract_date) AS min_dt, MAX(extract_date) AS max_dt
            FROM {RENTAL_TABLE}
            WHERE extract_date IS NOT NULL
              AND rent_price IS NOT NULL
        """
        res = pd.read_sql_query(query, engine)
        if res.empty:
            return {"date_range": "Date Not Available"}

        min_dt = pd.to_datetime(res.loc[0, "min_dt"], errors="coerce")
        max_dt = pd.to_datetime(res.loc[0, "max_dt"], errors="coerce")
        if pd.isna(min_dt) or pd.isna(max_dt):
            return {"date_range": "Date Not Available"}

        min_label = format_month_year_my(min_dt)
        max_label = format_month_year_my(max_dt)
        return {"date_range": min_label if min_label == max_label else f"{min_label} - {max_label}"}
    except Exception:
        logger.exception("Error fetching extract date range from PostgreSQL")
        return {"date_range": "Date Not Available"}


def get_district_rent_changes():
    query = f"""
        WITH reference AS (
            SELECT DATE_TRUNC('month', MAX(extract_date)) AS month
            FROM {RENTAL_TABLE}
            WHERE extract_date < DATE_TRUNC('month', CURRENT_DATE)
              AND rent_price > 0
        ), recent AS (
            SELECT LOWER(BTRIM(state)) AS state_key,
                   LOWER(BTRIM(district)) AS district_key,
                   DATE_TRUNC('month', extract_date) AS month,
                   rent_price
            FROM {RENTAL_TABLE}
            CROSS JOIN reference
            WHERE extract_date >= reference.month - INTERVAL '1 month'
              AND extract_date < reference.month + INTERVAL '1 month'
              AND rent_price > 0
              AND NULLIF(BTRIM(state), '') IS NOT NULL
              AND NULLIF(BTRIM(district), '') IS NOT NULL
        ), normalized AS (
            SELECT COALESCE(CAST(:geo_aliases AS jsonb) ->> state_key, state_key) AS state,
                   COALESCE(CAST(:geo_aliases AS jsonb) ->> district_key, district_key) AS district,
                   month,
                   rent_price
            FROM recent
        ), monthly AS (
            SELECT state, district, month,
                   COUNT(*) AS listing_count,
                   percentile_cont(0.5) WITHIN GROUP (ORDER BY rent_price) AS median_price
            FROM normalized
            GROUP BY state, district, month
            HAVING COUNT(*) >= 20
        )
        SELECT recent_month.state, recent_month.district, recent_month.listing_count,
               ROUND(recent_month.median_price::numeric, 0) AS median_price,
               ROUND((
                   (recent_month.median_price::numeric - previous_month.median_price::numeric)
                   / previous_month.median_price::numeric * 100
               ), 1) AS mom_pct,
               TO_CHAR(reference.month, 'YYYY-MM') AS month,
               TO_CHAR(reference.month - INTERVAL '1 month', 'YYYY-MM') AS previous_month
        FROM reference
        JOIN monthly recent_month ON recent_month.month = reference.month
        JOIN monthly previous_month ON previous_month.month = reference.month - INTERVAL '1 month'
             AND previous_month.state = recent_month.state
             AND previous_month.district = recent_month.district
        ORDER BY mom_pct DESC, recent_month.state, recent_month.district
    """
    return pd.read_sql_query(text(query), engine, params={"geo_aliases": json.dumps(GEO_ALIASES)})


@app.get("/heatmap-stats")
def get_heatmap_stats():
    try:
        state_stats_query = f"""
            WITH latest_state_income AS (
                SELECT DISTINCT ON (LOWER(state)) state, income_median
                FROM hh_income_state ORDER BY LOWER(state), date DESC
            ),
            rental_aggregates AS (
                SELECT state, 
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY rent_price) AS median_price,
                       COUNT(*) AS listing_count
                FROM {RENTAL_TABLE} WHERE rent_price IS NOT NULL GROUP BY state
            )
            SELECT r.state as name,
                   COALESCE(r.median_price, 0) as median_price,
                   COALESCE(i.income_median, 0) as median_income,
                   COALESCE(r.listing_count, 0) as listing_count
            FROM rental_aggregates r
            LEFT JOIN latest_state_income i ON LOWER(i.state) = LOWER(r.state)
        """
        district_stats_query = f"""
            WITH latest_district_income AS (
                SELECT DISTINCT ON (LOWER(state), LOWER(district)) state, district, income_median
                FROM hh_income_district ORDER BY LOWER(state), LOWER(district), date DESC
            ),
            rental_aggregates AS (
                SELECT state, district,
                       percentile_cont(0.5) WITHIN GROUP (ORDER BY rent_price) AS median_price,
                       COUNT(*) AS listing_count
                FROM {RENTAL_TABLE} WHERE rent_price IS NOT NULL GROUP BY state, district
            )
            SELECT r.state, r.district as name,
                   COALESCE(r.median_price, 0) as median_price,
                   COALESCE(i.income_median, 0) as median_income,
                   COALESCE(r.listing_count, 0) as listing_count,
                   r.state as parent_state
            FROM rental_aggregates r
            LEFT JOIN latest_district_income i ON LOWER(i.state) = LOWER(r.state) AND LOWER(i.district) = LOWER(r.district)
        """
        states_df = pd.read_sql_query(state_stats_query, engine)
        districts_df = pd.read_sql_query(district_stats_query, engine)

        states_df['name'] = states_df['name'].apply(clean_geo)
        districts_df['state'] = districts_df['state'].apply(clean_geo)
        districts_df['name'] = districts_df['name'].apply(clean_geo)
        districts_df['parent_state'] = districts_df['parent_state'].apply(clean_geo)

        comparison_period = None
        rent_changes = {}
        hotspots_list = []
        try:
            changes = get_district_rent_changes()
            if not changes.empty:
                comparison_period = {
                    "month": changes.iloc[0]["month"],
                    "previous_month": changes.iloc[0]["previous_month"],
                }
                for change in changes.itertuples(index=False):
                    state = clean_geo(change.state)
                    district = clean_geo(change.district)
                    mom_pct = float(change.mom_pct)
                    rent_changes[(state, district)] = mom_pct
                    if mom_pct > 0 and len(hotspots_list) < 5:
                        hotspots_list.append({
                            "state": state,
                            "district": district,
                            "listing_count": int(change.listing_count),
                            "median_price": int(change.median_price),
                            "mom_pct": mom_pct,
                        })
        except Exception:
            logger.warning("District month-over-month comparison skipped.", exc_info=True)

        districts = districts_df.drop_duplicates(subset=['state', 'name'], keep='first').to_dict('records')
        for district in districts:
            district["mom_pct"] = rent_changes.get((district["state"], district["name"]))

        return {
            "states": states_df.drop_duplicates(subset=['name'], keep='first').to_dict('records'),
            "districts": districts,
            "hotspots": hotspots_list,
            "comparison_period": comparison_period,
        }
    except Exception:
        logger.exception("Heatmap aggregation error")
        return {"error": "Datasets not loaded", "states": [], "districts": [], "hotspots": [], "comparison_period": None}


@app.post("/predict-scenarios")
@limiter.limit("20/minute")
def predict_only(request: Request, req: PredictRequest):
    predicted_scenarios = []

    for s in req.scenarios:
        try:
            sqft = float(s.data.sqft) if s.data.sqft and float(s.data.sqft) > 0 else 0.0
            beds = int(s.data.beds) if s.data.beds else 0
            baths = int(s.data.baths) if s.data.baths else 0
        except ValueError:
            sqft, beds, baths = 0.0, 0, 0

        amenities = s.data.amenities or []
        predicted_price = 0.0
        lower_bound = 0.0
        upper_bound = 0.0
        prediction_source = "UNKNOWN"

        if rf_model is not None and sqft > 0:
            try:
                if size_scaler is not None:
                    if hasattr(size_scaler, "feature_names_in_"):
                        size_input = pd.DataFrame([[sqft]], columns=size_scaler.feature_names_in_)
                    else:
                        size_input = pd.DataFrame([[sqft]], columns=['property_size'])
                    scaled_sqft = float(size_scaler.transform(size_input)[0][0])
                else:
                    scaled_sqft = sqft
                district_code = 0
                district_input = s.data.district or ''
                if le_district is not None and district_input:
                    classes_map = {str(c).strip().lower(): c for c in le_district.classes_}
                    cleaned_input = clean_geo(district_input).strip().lower()
                    matched = classes_map.get(cleaned_input) or classes_map.get(district_input.strip().lower())
                    if matched:
                        district_code = int(le_district.transform([matched])[0])

                feature_row = {col: 0 for col in feature_columns}
                feature_row.update({
                    'bedrooms': beds,
                    'bathrooms': baths,
                    'property_size': scaled_sqft,
                    'amenities_place_of_worship': 1 if "worship" in amenities else 0,
                    'amenities_education': 1 if "education" in amenities else 0,
                    'amenities_healthcare': 1 if "healthcare" in amenities else 0,
                    'amenities_lifestyle': 1 if "lifestyle" in amenities else 0,
                    'amenities_public_transport': 1 if "transport" in amenities else 0,
                    'district_encoded': district_code
                })

                selected_type = str(s.data.houseType).strip().lower()
                for col in feature_columns:
                    if col.startswith("standard_type_") and col.replace("standard_type_", "").strip().lower() == selected_type:
                        feature_row[col] = 1
                        break

                furn_val = str(s.data.furnishing).strip().lower()
                if "unfurnished" in furn_val or "not furnished" in furn_val:
                    if 'furnishing_Not Furnished' in feature_row:
                        feature_row['furnishing_Not Furnished'] = 1
                elif "partially" in furn_val:
                    if 'furnishing_Partially Furnished' in feature_row:
                        feature_row['furnishing_Partially Furnished'] = 1

                if str(s.data.strata).strip().upper() == "LUAR BANDAR" and 'strata_LUAR BANDAR' in feature_row:
                    feature_row['strata_LUAR BANDAR'] = 1

                input_df = pd.DataFrame([[feature_row[col] for col in feature_columns]], columns=feature_columns)

                raw_pred = rf_model.predict(input_df)[0]
                predicted_price = float(np.expm1(raw_pred))

                raw_tree_preds = np.array([tree.predict(input_df.values)[0] for tree in rf_model.estimators_])
                tree_prices = np.expm1(raw_tree_preds)
                # 10th-90th percentile avoids extreme single-tree outlier spikes
                model_low = float(np.percentile(tree_prices, 10))
                model_high = float(np.percentile(tree_prices, 90))

                # Blend with actual local market IQR spread when >= 10 matching listings exist
                lower_bound, upper_bound = model_low, model_high
                if not df.empty and predicted_price > 0:
                    target_type = str(s.data.houseType).strip().lower()
                    target_dist = clean_geo(s.data.district).lower() if s.data.district else ""
                    mkt_mask = df['standard_type'].str.lower() == target_type
                    if target_dist:
                        mkt_mask = mkt_mask & (df['district'].str.lower() == target_dist)
                    mkt_df = df[mkt_mask]
                    if sqft > 0 and 'size_sqft' in mkt_df.columns:
                        sizes = pd.to_numeric(mkt_df['size_sqft'], errors='coerce')
                        sized = mkt_df[(sizes >= sqft * 0.65) & (sizes <= sqft * 1.35)]
                        if len(sized) >= 10:
                            mkt_df = sized
                    if len(mkt_df) >= 10:
                        mkt_prices = mkt_df['rent_price'].dropna().values
                        mkt_median = float(np.median(mkt_prices))
                        if mkt_median > 0:
                            mkt_q25, mkt_q75 = np.percentile(mkt_prices, [25, 75])
                            mkt_low = predicted_price * (float(mkt_q25) / mkt_median)
                            mkt_high = predicted_price * (float(mkt_q75) / mkt_median)
                            lower_bound = 0.5 * model_low + 0.5 * mkt_low
                            upper_bound = 0.5 * model_high + 0.5 * mkt_high

                # Guardrails: ensure predicted_price stays bracketed and avoid extreme collapses/spikes
                lower_bound = max(100.0, min(lower_bound, predicted_price * 0.95))
                lower_bound = max(lower_bound, predicted_price * 0.60)
                upper_bound = min(max(upper_bound, predicted_price * 1.05), predicted_price * 1.45)
                prediction_source = "RANDOM_FOREST"
            except Exception as e:
                prediction_source = "FALLBACK_EXCEPTION"
                base_sqft = sqft if sqft > 0 else 850.0
                predicted_price = 1500.0 + (base_sqft * 0.8)
                lower_bound = predicted_price * 0.85
                upper_bound = predicted_price * 1.15
                logger.warning("Prediction fallback due to error: %s", e)
        else:
            prediction_source = "FALLBACK_NO_MODEL"
            base_sqft = sqft if sqft > 0 else 850.0
            predicted_price = 1800.0 + (base_sqft * 0.5)
            lower_bound = predicted_price * 0.85
            upper_bound = predicted_price * 1.15

        real_comps = []
        if not df.empty and predicted_price > 0:
            target_type = str(s.data.houseType).strip().lower()
            target_dist = clean_geo(s.data.district).lower() if s.data.district else ""

            type_mask = df['standard_type'].str.lower() == target_type
            dist_mask = (df['district'].str.lower() == target_dist) if target_dist else pd.Series(False, index=df.index)

            candidates = df[type_mask & dist_mask].copy() if target_dist else df[type_mask].copy()
            if len(candidates) < 5:
                broad_type = df[type_mask & ~df.index.isin(candidates.index)].copy()
                if not broad_type.empty:
                    candidates = pd.concat([candidates, broad_type])
            if len(candidates) < 5 and target_dist:
                broad_dist = df[dist_mask & ~df.index.isin(candidates.index)].copy()
                if not broad_dist.empty:
                    candidates = pd.concat([candidates, broad_dist])

            if not candidates.empty:
                candidates['price_diff'] = (candidates['rent_price'] - predicted_price).abs()
                # Prioritize exact district+type matches first, then closest predicted price
                candidates['in_district'] = (candidates['district'].str.lower() == target_dist) if target_dist else True
                candidates = candidates.sort_values(['in_district', 'price_diff'], ascending=[False, True]).head(5)

                def _clean_int(val):
                    try:
                        if pd.isna(val) or str(val).strip() in ('', 'N/A', 'nan', 'None'):
                            return "N/A"
                        return int(float(val))
                    except (ValueError, TypeError):
                        return "N/A"

                def _clean_str(val):
                    if pd.isna(val) or str(val).strip() in ('', 'N/A', 'nan', 'None'):
                        return "N/A"
                    return str(val).strip()

                for _, row in candidates.iterrows():
                    real_comps.append({
                        "price": int(row['rent_price']),
                        "standard_type": _clean_str(row.get('standard_type')),
                        "bedrooms": _clean_int(row.get('no_of_bedroom')),
                        "bathrooms": _clean_int(row.get('no_of_bathroom')),
                        "sqft": _clean_int(row.get('size_sqft')),
                        "furnishing": _clean_str(row.get('furnishing')),
                        "district": _clean_str(row.get('district')),
                    })

        predicted_scenarios.append({
            "id": s.id,
            "name": s.name,
            "data": s.data.model_dump(),
            "prediction_source": prediction_source,
            "prediction": {
                "price": int(predicted_price),
                "rangeLow": int(lower_bound),
                "rangeHigh": int(upper_bound)
            },
            "real_comps": real_comps
        })

    return {"scenarios": predicted_scenarios}


@app.post("/explain-scenarios")
@limiter.limit("10/minute")
def explain_scenarios(request: Request, req: ExplainRequest):
    prompt = f"""
    You are an expert Real Estate Economist analyzing rental valuation drivers.
    A Random Forest regression model forecast rental prices based on: Size (sqft), Bedrooms, Bathrooms, House Type, Furnishing Status, Strata Classification, Surrounding Amenities (transit, worship, lifestyle, healthcare, education), and District.

    Scenarios Data:
    {json.dumps([{'name': sc.get('name'), 'data': sc.get('data'), 'predicted_price': sc.get('prediction', {}).get('price')} for sc in req.scenarios], indent=2)}

    TASK:
    - If multiple scenarios are provided, compare them directly and explain the primary mathematical and market driver for the price divergence.
    - If a single scenario is provided, explain the key positive and negative contributors to its valuation.

    OUTPUT ONLY VALID JSON:
    {{
        "text": "Detailed strategic explanation...",
        "top_driver_label": "e.g., Size Premium",
        "top_driver_value": "e.g., 1200 Sqft",
        "negative_driver_label": "e.g., Furnishing Discount",
        "negative_driver_value": "e.g., Unfurnished"
    }}
    """
    try:
        return {"ai_explanation": call_gemini_json([prompt], validate_explanation)}
    except Exception:
        logger.warning("Gemini Explanation failed; returning fallback")
        return {
            "ai_explanation": {
                "text": "Automated explanation generation is temporarily unavailable.",
                "top_driver_label": "Unavailable",
                "top_driver_value": "-",
                "negative_driver_label": "Unavailable",
                "negative_driver_value": "-",
                "fallback": True,
            }
        }


@app.get("/raw-data")
@limiter.limit("10/minute")
def get_raw_data(request: Request, state: Optional[str] = None, district: Optional[str] = None, houseType: Optional[str] = None):
    try:
        raw_cols = TABLE_PROFILES[RENTAL_TABLE]["raw_cols"]
        query = f"""
            SELECT 
                {raw_cols}
            FROM {RENTAL_TABLE}
            WHERE 1=1
        """
        conditions = []
        params = {}

        if state and state.strip():
            raw_states = geo_raw_variants["state"].get(clean_geo(state), {state.strip().lower()})
            conditions.append("LOWER(state) = ANY(:states)")
            params["states"] = sorted(raw_states)
        if district and district.strip():
            raw_districts = geo_raw_variants["district"].get(clean_geo(district), {district.strip().lower()})
            conditions.append("LOWER(district) = ANY(:districts)")
            params["districts"] = sorted(raw_districts)
        if houseType and houseType.strip():
            types_list = [t.strip().lower() for t in houseType.split(',')]
            conditions.append("LOWER(TRIM(standard_type)) = ANY(:types)")
            params["types"] = types_list

        if conditions:
            query += " AND " + " AND ".join(conditions)

        query += " ORDER BY extract_date DESC NULLS LAST LIMIT 5000"

        temp_df = pd.read_sql_query(text(query), engine, params=params).fillna("N/A")
        if temp_df.empty:
            return {"data": [], "source_table": RENTAL_TABLE}

        def safe_int(val):
            try:
                return int(float(val))
            except (ValueError, TypeError):
                return 0

        temp_df['rent_price'] = temp_df['rent_price'].apply(safe_int)
        return {"data": temp_df.to_dict(orient='records'), "source_table": RENTAL_TABLE}
    except Exception:
        logger.exception("Raw data error")
        raise HTTPException(status_code=500, detail="Failed to retrieve data.")


# --- ADMIN RELOAD (Item 12.2) ---
@app.post("/admin/reload")
@limiter.limit("2/minute")
def reload_data(request: Request, x_admin_token: str = Header(default="")):
    if not ADMIN_TOKEN:
        raise HTTPException(status_code=404)
    if not secrets.compare_digest(x_admin_token, ADMIN_TOKEN):
        raise HTTPException(status_code=403, detail="Forbidden")
    if not reload_lock.acquire(blocking=False):
        raise HTTPException(status_code=409, detail="A reload is already running.")
    try:
        before = len(df)
        ds = load_dataset()
        if len(ds["df"]) < 0.5 * before:
            raise RuntimeError(f"New dataset has {len(ds['df'])} rows vs {before}; refusing to swap")
        apply_dataset(ds)
        startup_status["last_reload_error"] = None
        logger.info("Reload complete: %d -> %d rows", before, len(df))
        return {
            "status": "reloaded",
            "rows_before": before,
            "rows_after": len(df),
            "loaded_at": startup_status["loaded_at"],
        }
    except Exception:
        logger.exception("Reload failed; continuing with previous data")
        startup_status["last_reload_error"] = datetime.now().isoformat()
        raise HTTPException(status_code=500, detail="Reload failed; previous data is still being served.")
    finally:
        reload_lock.release()
