# TAIVAS SHIELD — Finland Air Defence

**Play now:** [https://mat-ocl.github.io/kh101defence/](https://mat-ocl.github.io/kh101defence/)

An **Amiga 1200-inspired pixel-art arcade air-defence game** built with vanilla HTML5 Canvas, modern CSS, ES Modules, and a Web Audio API Paula-style chiptune synthesizer — zero build tools, hosted straight on **GitHub Pages**.

## Gameplay

Hostile **Kh-101 cruise missiles** continuously cross Finland's eastern border targeting **Helsinki, Tampere, Kuopio, and Oulu**.

1. **Place Compact-Range Defence Towers** on Finnish soil to build layered coverage:
   - **`[1]` MARKS-23 AA (70 CR):** Tight-range rapid twin autocannon — ideal close-in city guard.
   - **`[2]` ITO-05 NASAMS (100 CR):** Compact-range homing SAM battery — defend it from resilient Kh-101s!
   - **`[3]` KEVA RADAR SAM (160 CR):** Medium-range high-altitude SAM + spinning radar dome — reveals stealth low-altitude Kh-101s and boosts nearby F/A-18 lock-on speed.
   - Resilient Kh-101s can target and **destroy a tower in 1 direct hit** — use your F/A-18 to defend your grid!
   - Click any placed tower to **Upgrade (Tier 2 & 3)** or **Scrap (75% credit refund)**.
2. **Fly Finnish F/A-18C Hornets (`HN-401`):**
   - Press **`A` / `D`** (or Left/Right) to turn, **`W`** (or Up) to accelerate, **`S`** to airbrake, and **`Q`** for Afterburner!
   - **Finite Weapons, Fuel & Pirkkala Reload:** Your short-range **20mm Vulcan (120 rounds)**, **6 AIM-9X Sidewinders** (requiring steady forward tracking for a 100% lock), and **Afterburner fuel** all run out — fly over **Pirkkala Airbase** to refuel, rearm, and repair hull armor.
   - **Rare Pickups:** Occasionally *"Receive apology from Lavrov"* or *"Suppress emergency warning SMS"* drops appear on the map; collect them to heal the closest damaged city by +1 green bar!
   - **Proximity Danger:** Flying too close to active Kh-101 cruise missiles strips your Hornet's hull integrity!
   - Chain air-to-air kills to fill your **QRA Wingman (`R`)** gauge and scramble `HN-412`!
3. **Classic Amiga 4:3 (640×480) Campaign + Endless Alert:**
   - Progresses dynamically across **Nordic Daylight**, **Karelia Dusk**, **Arctic Aurora Borealis**, and **Winter Dawn**.
   - Includes **CADET** (approachable arcade pace) and **ACE (1.5x score)** difficulty modes, plus a local Top-5 callsign high-score table.

## Controls

| Action | Keys / Pointer |
| :--- | :--- |
| Turn F/A-18C Hornet | `A` / `D` or `Left` / `Right` |
| Accelerate / Airbrake | `W` (or `Up`) / `S` (or `Down`) |
| 20mm Vulcan Cannon | `SPACE` / `J` / `Z` (plus `AUTO-GUN` toggle; 120 rounds) |
| Fire AIM-9X Sidewinder | `E` / `Right-Click` (6 missiles) |
| Afterburner Boost | `Q` / `C` |
| Reload & Repair | Fly over **Pirkkala Airbase** |
| Select Tower to Build | `1` (AA-23), `2` (NASAMS), `3` (KEVA Radar) + `Left-Click` |
| Cancel / Deselect | `ESC` / `Right-Click` |
| Scramble QRA Wingman | `R` |
| Launch Next Wave | `ENTER` |
| Pause / Briefing | `P` / `H` |

## Play NOW

No build step or bundler is required — play directly in your browser:

[Play TAIVAS SHIELD on GitHub Pages](https://mat-ocl.github.io/kh101defence/)


## Local Preview

Serve the folder with any static HTTP server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.
