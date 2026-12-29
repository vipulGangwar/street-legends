# Street Legends

A sunny Miami / Vice City-inspired 3D open-world action game built with **Three.js**, **TypeScript**, and **Vite**.

## Features (First Playable Milestone)

- **Procedural Vice City World:** 6×6 city block grid with asphalt roads, double yellow lane markings, crosswalks, raised sidewalks, streetlights, palm parks with fountains, pastel Art Deco buildings with neon trim, boardwalk, sandy beach, lifeguard tower, and animated turquoise ocean.
- **On-Foot & Driving Gameplay:** Articulated third-person player character (walk, sprint, jump) and 7 vehicle types (`coupe`, `convertible`, `muscle`, `sedan`, `suv`, `taxi`, `police`) with arcade drift physics, brake lights, and dynamic speed FOV.
- **Smart AI Entities:**
  - **AI Pedestrians:** Sidewalk/crosswalk navigation with FSM states (`WANDER`, `CROSS_ROAD`, `FLEE`, `CURIOUS`, `CONFRONT`, `STUNNED`) and personalities (`cautious`, `curious`, `bold`, `aggressive`).
  - **AI Traffic:** Right-hand lane following, intersection turning, forward-cone obstacle detection (`CRUISE`, `YIELD`, `BRAKE`, `PANIC`).
  - **AI Police (VCPD):** Escalating 1–5 star wanted level with `PATROL`, `CHASE`, `INTERCEPT`, and `SEARCH` states, line-of-sight checks, building-avoidance feelers, sirens, flashing lightbars, and busted/evasion mechanics.
- **HUD & AI Brain Overlay:** Live circular minimap radar, wanted stars, cash counter, HP/stamina bars, speedometer/gear readout, procedural Web Audio SFX, and a toggleable **AI Brain Overlay (`Tab`)** showing real-time AI state labels above nearby NPCs and cars.

## Controls

| Key | Action |
| --- | --- |
| `WASD` / `Arrows` | Move on foot / Drive |
| `F` or `E` | Enter / Exit vehicle |
| `Shift` | Sprint |
| `Space` | Jump / Handbrake drift |
| `H` | Honk horn (startles nearby NPCs) |
| `R` | Stabilize vehicle |
| `Tab` | Toggle AI Brain Overlay |
| `Drag` / `Scroll` | Orbit camera / Zoom |
| `M` | Mute / Unmute audio |

## Getting Started

```bash
npm install
npm run dev
```

To create a production build:

```bash
npm run build
```
