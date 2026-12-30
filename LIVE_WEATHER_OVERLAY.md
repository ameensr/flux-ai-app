# Live Weather Overlay — Technical Documentation

The **Live Weather Overlay** (`WeatherEffect`) renders modular, theme-aware, performance-scaled atmospheric effects over the public landing page (`/`) and authentication pages (`/login`, `/signup`), automatically matching either the visitor's real-time weather or an administrator-selected preset.

---

## 1. Key Source Files

| Role | File |
|---|---|
| Canvas host, fetcher & adaptive 30 FPS loop | `src/components/landing/WeatherEffect.tsx` |
| Modular effect registry & shared contracts | `src/components/landing/weather/index.ts`, `types.ts` |
| Atmospheric subsystems (wind, parallax, sprites, puddles, bloom, beams, mood, quality) | `src/components/landing/weather/atmosphere.ts` |
| Deterministic PRNG, 2D value noise & depth layers | `src/components/landing/weather/seedAndNoise.ts` |
| WMO weather code & telemetry interpreter | `src/components/landing/weather/wmoMapper.ts` |
| Multi-provider geolocation & live weather client | `src/components/landing/weather/liveWeatherService.ts` |
| Precipitation & storm modules | `rainBase.ts`, `rain.ts`, `drizzle.ts`, `thunderstorm.ts` |
| Snow, mist, fog, clouds & clear modules | `snow.ts`, `mistBase.ts`, `mist.ts`, `fog.ts`, `clouds.ts`, `clear.ts` |
| Landing & auth page mounts (lazy-loaded) | `src/pages/LandingPage.tsx`, `src/pages/AuthPage.tsx` |
| Global config state & Supabase sync | `src/store/useAppConfigStore.ts` |
| Super Admin configuration UI | `src/pages/EnterpriseAdmin/AppConfigSettings.tsx` |

---

## 2. How It Works

### Mount & Lazy Loading
- In `src/pages/LandingPage.tsx` and `src/pages/AuthPage.tsx`, `WeatherEffect` is lazy-loaded via `React.lazy` inside `<Suspense fallback={null}>` at `z-[5]`, keeping the initial route bundles lightweight and keeping form cards and interactive controls at `z-10` completely unobscured.
- The overlay wrapper uses `pointer-events-none` and `aria-hidden="true"`, leaving navigation, hero CTAs, and the bottom `DottedHorizonGlobe` completely interactive.

### Live Weather Resolution (`liveWeatherService.ts` & `wmoMapper.ts`)
When `config.weatherMode === 'auto'`:
1. **Location Resolution (`resolveVisitorGeo` & Precise GPS)**:
   - If the user has already granted browser `geolocation` permission (or previously opted in by clicking the Location Badge), it silently resolves exact device coordinates and reverse-geocodes the town/city name via BigDataCloud (`api.bigdatacloud.net/data/reverse-geocode-client`).
   - Otherwise, it cascades through HTTPS CORS IP providers in priority order (`https://ipapi.co/json/` → `https://ipinfo.io/json` → `https://get.geojs.io/v1/ip/geo.json` → `https://ipwho.is/`, 4.5-second timeout each), with an automatic IANA browser timezone coordinate fallback (`resolveTimezoneFallbackGeo`).
   - Visitors can also click the bottom-left Location Badge (`pointer-events-auto` on the pill only) at any time to upgrade an approximate ISP-gateway IP city to exact device coordinates (`fetchWeatherWithPreciseLocation`). Coordinates are cached for 30 minutes.
2. **Redundant Meteorological Fetch (`fetchLiveWeather`)**:
   - **Primary**: Queries Open-Meteo with enriched atmospheric fields (`weather_code,temperature_2m,relative_humidity_2m,precipitation,rain,showers,snowfall,cloud_cover,wind_speed_10m,wind_gusts_10m,visibility`).
   - **Failover**: Falls back to `https://wttr.in/{lat},{lon}?format=j1` normalized into the same telemetry model if Open-Meteo is unreachable.
   - Results are cached in `sessionStorage` for 10 minutes with single-flight request deduplication (instant navigation between `/` and `/login`) and refreshed automatically every 15 minutes while active.
3. **Telemetry & WMO Code Mapping (`wmoMapper.ts`)**:
   - `>= 95` → `thunderstorm`
   - `85–86` → `snow` (snow showers)
   - `80–82` → `rain` (rain showers)
   - `71–77` → `snow`
   - `61–67` → `rain`
   - `51–57` → `drizzle`
   - `45–48` → `mist` (when visibility `>= 1500m`) or `fog`
   - Low visibility (`< 4500m`) or high saturation (`relativeHumidity >= 94%` & `cloudCover >= 45%`) → `mist` / `fog`
   - `1–3` → `clouds` (`cloudCover > 30`) or `clear`
   - Computes real `windFactor` from surface `wind_speed_10m` and `wind_gusts_10m` to drive particle wind speed, and enriches the location pill with live `temperatureC`.

---

## 3. Redesigned Visual System & 8 Weather Modules

Every effect runs an `init` / `update` / `draw` module across **three seeded depth layers** (`far`, `middle`, `near`) with smoothed parallax (`scroll` + desktop pointer, `scroll`-only on touch devices) and shared gusting wind (`rain`, `snow`, `mist`, `clouds`).

| Mode (`WeatherType`) | Detailed Visual Design |
|---|---|
| `rain` | 3-layer tapered streaks with specular tip glints driven by wind gusts, drop brightening near active light sources, V-shaped impact splashes, bottom wet sheen band with stretched drop/lightning reflections, noise-shaped clipped puddles with expanding ripple rings, and wavy sliding edge droplets along outer viewport margins. |
| `drizzle` | Gossamer 3-layer fine spray needles paired with drifting suspended vapor beads (`VaporBead`) for a humid misted atmosphere without heavy splashes or puddles. |
| `thunderstorm` | Heavy sweeping 3-layer rain, upper brooding storm anvil clouds (`stormClouds`) illuminated by localized intracloud sheet light, and 3-tier recursive jagged branching lightning bolts (`buildBranchingBolt`) with smooth non-strobing decay and wet puddle reflections. |
| `snow` | Rotating 6-point dendritic crystal snowflakes (`crystalSnow` sprites) in `near`/`middle` layers mixed with soft snow flurries, gentle flutter + gust drift, Dark-mode bright highlight bloom, and lacy multi-branch corner frost confined strictly to viewport corners. |
| `mist` / `fog` | Sculpted volumetric fog/cloud banks (`cloudPuff` sprites) + noise-modulated horizontal vapor ribbons across upper/lower bands and half-resolution hazy outer lamp cones (`drawHalfResLightBeams`). |
| `clouds` | 3-layer parallax deck of multi-lobed cumulus/stratus sprites and high-altitude drifting wisps (`CloudWisp`) pushed smoothly by gusts. |
| `clear` | Faint half-resolution crepuscular sun shafts modulated by `valueNoise2D`, subtle upper-right solar corona + diagonal bokeh lens glints, warm mood wash, and peripheral shimmering dust motes away from hero headings. |

All themes cross-fade color mood tints smoothly, frame edges with a soft subtle vignette, tile a pre-baked 96×96 micro-grain pattern, and composite Dark-mode selective offscreen bloom (`renderDarkThemeBloom`) strictly on bright sources.

---

## 4. Admin Configuration (`useAppConfigStore`)

| Setting Key | Type / Values | Default |
|---|---|---|
| `weatherEnabled` | `boolean` | `true` |
| `weatherMode` | `'auto' \| 'clear' \| 'clouds' \| 'rain' \| 'drizzle' \| 'snow' \| 'thunderstorm' \| 'mist' \| 'fog'` | `'auto'` |
| `weatherIntensity` | `number` (`0.1` – `1.0`) | `0.6` |
| `weatherShowBadge` | `boolean` | `true` |
| `weatherQuality` | `'auto' \| 'low' \| 'medium' \| 'high'` | `'auto'` |

- **`Auto` Quality**: Chooses `low`, `medium`, or `high` using device capabilities (`hardwareConcurrency`, `deviceMemory`, coarse pointer detection) and steps down automatically if rolling frame render cost exceeds `15.5 ms` over sustained frames.

---

## 5. Performance & Accessibility Safeguards

- **Reduced Motion**: Honors `usePrefersReducedMotion()` (`WeatherEffect` renders `null`).
- **30 FPS Cap & Visibility Pause**: Throttles `requestAnimationFrame` to `30 FPS` and pauses when out of view via `IntersectionObserver`.
- **Pre-Baked Sprite & Geometry Caches**: Tapered drops, 6-branch snow crystals, multi-lobed clouds, grain patterns, and noise-shaped puddle `Path2D` outlines are cached offscreen to eliminate per-frame gradient/path allocations.
