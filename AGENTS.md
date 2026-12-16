---
description: RentVision project standards for UI/UX, Bahasa Melayu terminology, accessibility, React 19 safety, and PostgreSQL endpoint parity.
---

# RentVision Project Guidelines

## Institutional Identity & Copy
- **Agency Naming:** Always use **Jabatan Statistik Malaysia** (never *Jabatan Perangkaan Malaysia*) alongside **Kementerian Ekonomi** and **NBDAC**.
- **Top Navbar Brand:** Keep title **RentVision** and subtitle **Portal Pengawasan Harga Rumah Sewa** with the Jata Negara favicon (`/jata-negara.png`).
- **Audience Tone:** Write in clear, non-technical Bahasa Melayu. Use **Paras** instead of **Ambang** in affordability explanations and technical notes.

## Visual & Choropleth Standards
- **Home Page Layout:** Use an open, borderless editorial layout separated by subtle hairline dividers (`divide-y divide-slate-900/10`), without heavy boxed cards or background dot-grid overlays.
- **Choropleth Palette (`HeroMalaysiaMap.jsx`):** Use soft single-hue pastel scales (`#eff6ff`–`#60a5fa` for rent prices, `#e0e7ff`–`#818cf8` for ratios), neutral grey (`#cbd5e1`) for districts without data, and darker slate grey (`#64748b`) for district borders.

## Frontend Correctness & Accessibility
- **React 19 Effects:** Satisfy `react-hooks/set-state-in-effect` — never call `setState` synchronously inside a `useEffect` body (defer via `requestAnimationFrame`, `IntersectionObserver`, or event callbacks).
- **Count-Up & Loading Gates:** Clamp `requestAnimationFrame` progress with `Math.max(0, Math.min(1, ...))` so ease curves never go negative (`-1`), and gate summary figures behind all dependent fetch loading states (using `.finally()`) so transient `0%` or `RM 0` values do not flash.
- **SVG Map Keyboard Support:** Put `tabIndex={0}`, `role="button"`, `aria-label`, `onFocus`/`onBlur`, and `onKeyDown` (`Enter` and `Space` with `e.preventDefault()`) directly on the interactive `<path>` layer, use `role="group"` on the `<svg>`, and mark decorative 3D shadow layers `aria-hidden="true"`.
- **Responsive & Drawers:** Use `flex-col sm:flex-row` (without `shrink-0`) on header date labels so narrow 320px viewports never clip, and attach a `keydown` listener (`Escape`) to close collapsible navigation drawers.

## Backend Data Parity & Git Hygiene
- **Price Range Consistency:** Keep `/search` filtering (`df['rent_price'] > 0`) aligned with `/heatmap-stats` and `/options` — never reintroduce arbitrary floors like `750` that hide valid lower-rent districts shown on the map.
- **Configurable Source Table:** Preserve `RENTAL_TABLE` support (`rental_data_clean` default, `main_listings` profile kept intact) in `backend/main_csv.py`.
- **URL Parameter Hydration (`MarketExplorer.jsx`):** Hydrate standalone `?houseType=...` links even when `state`/`district` are absent, and show a clear notice if a URL-supplied district has no database records.
- **Secrets & Large Assets:** Never commit `.env`, `backend/.env`, `backend/others/`, `*.pkl`, or `backend/*.csv`.
