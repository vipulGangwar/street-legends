# Street Legends — Bareilly Edition

A 3D open-world action game set in **Bareilly, Uttar Pradesh**, playable on both **desktop** and **mobile browsers**. Built with **Three.js**, **TypeScript**, and **Vite**.

## Bareilly Map & Landmarks

- **Jhumka Tiraha (`JT`)** — Iconic golden Jhumka monument on a decorative roundabout plinth with marigold beds and sandstone arches (player spawn point!).
- **Civil Lines & Gandhi Udyan (`GU`)** — Leafy central park with neem trees and fountain.
- **Alakhnath Temple (`AT`)** — Historic white/saffron temple complex with tiered shikhara spire and kalash.
- **Phoenix United Mall (`PM`)** — Modern glass & neon-lit mall along the Pilibhit Bypass side.
- **Bareilly Junction (`BJ`)** — Heritage red-brick station with railway tracks spanning the south edge.
- **Kutubkhana Bazaar** — Bustling market district with colorful shopfront awnings.
- **Bareilly Cantt (`CT`)** — Open green parade lawns and colonial-style bungalows.
- **Ramganga Ghat (`RG`)** — East-side sandy riverbank, stepped stone ghat, chhatri pavilions, moored wooden boats, and river water.

## Features

- **Left-Hand Indian Traffic & AI Entities:**
  - **AI Pedestrians:** FSM states (`WANDER`, `CROSS_ROAD`, `FLEE`, `CURIOUS`, `CONFRONT`, `STUNNED`) with 4 personalities.
  - **AI Traffic:** Left-hand lane following, intersection turning, yielding/braking, and panic reactions.
  - **UP Police 112:** Escalating 1–5 star wanted level with `PATROL`, `CHASE`, `INTERCEPT`, and `SEARCH` states, sirens, flashing lightbars, and busted/evasion mechanics.
- **Full Mobile & Desktop Support:**
  - Auto-enables touch controls on phones/tablets (and toggleable anytime via the **`PAD`** button).
  - Virtual analog joystick (multi-touch safe) + context-aware action buttons (`CAR`/`JUMP`/`RUN` on foot, `GAS`/`BRK`/`DRIFT`/`HORN`/`EXIT` while driving).
  - Touch-drag camera orbit anywhere on the canvas.
  - Responsive minimap docking (`top-left` on mobile, `bottom-left` on desktop).
- **HUD & AI Brain Overlay:** Live circular minimap with Bareilly landmark pins, dynamic district badge, `₹` cash counter, wanted stars, speedometer/gear readout, procedural Web Audio SFX, and toggleable **`Tab` AI Brain Overlay**.

## Controls

| Action | Desktop | Mobile |
| --- | --- | --- |
| Move / Steer | `WASD` / `Arrows` | Virtual Joystick |
| Enter / Exit Car | `F` or `E` | `CAR` / `EXIT` |
| Sprint | `Shift` | `RUN` |
| Jump / Drift | `Space` | `JUMP` / `DRIFT` |
| Gas / Brake | `W` / `S` | `GAS` / `BRK` |
| Horn | `H` | `HORN` |
| Orbit Camera | Mouse Drag / Scroll | Swipe Canvas |
| AI Brain Overlay | `Tab` | `AI` button |
| Touch Controls | `PAD` button | Auto-enabled |
| Mute Audio | `M` | `SFX` button |

## Getting Started

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
```
