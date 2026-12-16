import json, sys, pathlib, requests

BASE = "http://10.21.103.62:8000"          # ← adjust if the API host changes

out = pathlib.Path(sys.argv[1])
out.mkdir(exist_ok=True)

def save(name, r):
    r.raise_for_status()
    (out / f"{name}.json").write_text(json.dumps(r.json(), sort_keys=True, indent=1))

save("stats",   requests.get(f"{BASE}/stats"))
save("options", requests.get(f"{BASE}/options"))
save("heatmap", requests.get(f"{BASE}/heatmap-stats"))

# Use 4-5 (state, district) pairs that exist in YOUR /options response.
# The guide's examples: Selangor/Petaling, Kuala Lumpur/Kuala Lumpur,
# Pulau Pinang/Timur Laut, Johor/Johor Bahru, Melaka/Melaka Tengah.
# Replace any that don't exist for you.
for st, di in [
    ("Selangor",     "Petaling"),
    ("Kuala Lumpur", "Kuala Lumpur"),
    ("Pulau Pinang", "Timur Laut"),
    ("Johor",        "Johor Bahru"),
    ("Melaka",       "Melaka Tengah"),
]:
    save(f"search_{di}",
         requests.get(f"{BASE}/search", params={"state": st, "district": di}))

payload = {"scenarios": [{"id": 1, "name": "S1", "data": {
    "strata": "Bandar",
    "houseType": "Sewa rumah kondominium",
    "district": "Petaling",
    "sqft": "1000", "beds": "3", "baths": "2",
    "furnishing": "Fully Furnished",
    "amenities": ["transport", "lifestyle"]}}]}
save("predict", requests.post(f"{BASE}/predict-scenarios", json=payload))