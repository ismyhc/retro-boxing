# CLAUDE.md — Retro Boxing (Atari Boxing Clone)

## Project Overview

A web-based P2P multiplayer clone of Activision's *Boxing* (Atari 2600, 1980). Two players connect peer-to-peer via Poki Netlib and fight in a top-down boxing ring. The game faithfully recreates the original's mechanics — movement, punch distance scoring, blocking with gloves, rope physics, KO/decision win conditions — with modern pixel-art visuals rendered via PixiJS.

## Tech Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Runtime / Bundler | **Bun** | Dev server, bundling, TypeScript transpilation |
| Rendering | **PixiJS 8** | 2D WebGPU/WebGL renderer, sprite-based |
| Networking | **@poki/netlib** | P2P via WebRTC DataChannels (UDP unreliable + reliable) |
| Language | **TypeScript** (strict mode) | Single shared codebase, no server game logic |
| Deployment | Static hosting (Poki, Vercel, etc.) | No game server required — P2P only |

## Original Game Reference

Source: Activision *Boxing* (1980), programmed by Bob Whitehead.

### Core Mechanics (faithful recreation)

- **View**: Top-down, single-screen boxing ring
- **Boxers**: Two fighters always face each other. Each has a body hitbox and two glove hitboxes
- **Movement**: 4-directional (up/down/left/right), no diagonal. Boxers mirror-face each other at all times
- **Punching**: Single action button. The game auto-selects which hand punches (alternating left/right). Punch type is determined by distance:
  - **Long punch** (far): 1 point
  - **Power punch** (close): 2 points
  - **Too close**: Punch is ineffective (whiff)
  - **Too far**: Miss entirely
- **Blocking**: Hitting the opponent's gloves scores 0 points. Gloves act as a shield in front of the body
- **Knockback**: A landed punch pushes the opponent backward slightly and briefly stuns them
- **Ropes**: Ring boundary. A boxer pushed into the ropes bounces/snaps back to a valid position
- **Win conditions**:
  - **KO**: First to 100 points wins instantly
  - **Decision**: After 2-minute timer expires, highest score wins
  - **Tie**: Equal scores at timer expiry
- **No rounds, no knockdowns** — continuous single-round fight

### Modernizations (deviations from original)

- Higher resolution pixel art (original was ~160×192; target ~480×540 logical, scaled to fit)
- Sound effects for punches, crowd, bell
- Online P2P multiplayer (original was local 2P or vs CPU)
- Optional CPU opponent for practice / when no peer is available
- Mobile touch controls (virtual d-pad + punch button)

---

## Architecture

### Directory Structure

```
retro-boxing/
├── CLAUDE.md
├── package.json
├── tsconfig.json
├── bunfig.toml
├── index.html
├── public/
│   └── assets/
│       ├── sprites/        # Boxer spritesheets, ring tiles
│       └── audio/          # SFX: punch, bell, crowd
└── src/
    ├── main.ts             # Entry point — boot PixiJS, init scenes
    ├── constants.ts        # Game tuning: speeds, hitbox sizes, scoring, timers
    ├── types.ts            # Shared interfaces & enums
    ├── scenes/
    │   ├── TitleScene.ts   # Main menu: Create / Join lobby
    │   ├── LobbyScene.ts   # Lobby code display, waiting for peer
    │   ├── FightScene.ts   # Core gameplay loop
    │   └── ResultScene.ts  # KO / Decision / Tie screen
    ├── game/
    │   ├── GameState.ts    # Authoritative game state struct
    │   ├── Boxer.ts        # Boxer entity: position, velocity, animation state, hitboxes
    │   ├── PunchSystem.ts  # Punch initiation, distance calc, hit detection, scoring
    │   ├── PhysicsSystem.ts# Movement, collision, rope boundary, knockback
    │   ├── TimerSystem.ts  # 2-minute round countdown
    │   └── InputManager.ts # Keyboard + touch → abstract actions (move dirs + punch)
    ├── net/
    │   ├── NetworkManager.ts   # Poki Netlib wrapper: create/join lobby, send/receive
    │   ├── NetMessages.ts      # Message type definitions (input, state, events)
    │   ├── Rollback.ts         # Input-delay or rollback netcode (see Networking section)
    │   └── PeerClock.ts        # RTT estimation, clock sync between peers
    ├── render/
    │   ├── BoxerRenderer.ts    # Sprite rendering, animation frames for boxer
    │   ├── RingRenderer.ts     # Boxing ring background, ropes, corner posts
    │   ├── HUDRenderer.ts      # Score display, timer, KO bar
    │   └── EffectsRenderer.ts  # Punch impact particles, screen shake
    └── ai/
        └── CPUBoxer.ts         # Simple AI for single-player practice mode
```

### Scene Flow

```
TitleScene → LobbyScene → FightScene → ResultScene → TitleScene
                ↑                            |
                └────────── Rematch ──────────┘
```

---

## Networking Design (Poki Netlib P2P)

### Connection Flow

1. **Player A** clicks "Create Game" → `network.create()` → receives lobby `code`
2. **Player A** shares the 4-character lobby code with Player B
3. **Player B** enters code → `network.join(code)` → peers connect via WebRTC
4. On `'connect'` event both peers transition to `FightScene`

### Authority Model: Lockstep with Input Delay

Since Poki Netlib is P2P (no authoritative server), use **deterministic lockstep with input delay**:

- Both peers run identical simulation logic
- Each peer sends their **input** for frame N to the other peer
- Simulation only advances when inputs from both peers for frame N are received
- Fixed timestep: **60 Hz** simulation tick (16.67ms)
- **Input delay**: 3 frames (~50ms) to absorb typical LAN/nearby latency
- If a peer's input hasn't arrived, the simulation **stalls** (with a brief visual indicator)

### Message Types

All messages are compact binary or JSON over netlib channels:

| Channel | Type | Message | Fields |
|---------|------|---------|--------|
| `unreliable` | Frequent | `INPUT` | `{ frame: u32, dirs: u8 (bitmask UDLR), punch: bool }` |
| `reliable` | Rare | `READY` | `{ seed: u32 }` — random seed agreement |
| `reliable` | Rare | `PAUSE` / `RESUME` | Pause sync |
| `reliable` | Rare | `REMATCH_REQ` / `REMATCH_ACK` | Post-match rematch flow |
| `reliable` | Rare | `DESYNC_CHECK` | `{ frame: u32, hash: u32 }` — periodic state hash for desync detection |

### Determinism Requirements

For lockstep to work, simulation must be **fully deterministic**:

- Use fixed-point or integer math for positions/velocities (no floats in sim)
- Seed any RNG at match start via `READY` message exchange
- No `Date.now()` or `Math.random()` in simulation — use frame counter and seeded PRNG
- Sort entity processing in consistent order (Player 1 always processes first)

### Clock Sync

- On connection, peers exchange `PING`/`PONG` to estimate RTT
- Input delay can be dynamically adjusted: `inputDelay = max(3, ceil(RTT / frameDuration))`
- `PeerClock.ts` tracks rolling RTT average

---

## Game State

### `GameState` (per-frame snapshot)

```typescript
interface GameState {
  frame: number
  timer: number            // remaining time in frames (7200 = 2 min at 60fps)
  boxers: [BoxerState, BoxerState]
  status: 'countdown' | 'fighting' | 'ko' | 'decision' | 'tie'
  winner: 0 | 1 | null
}

interface BoxerState {
  x: number               // integer, in sub-pixels (×100 for fixed-point)
  y: number
  score: number
  facing: 'left' | 'right'
  punchCooldown: number   // frames remaining before can punch again
  punchFrame: number      // current frame of punch animation (0 = not punching)
  punchHand: 'left' | 'right'
  stunFrames: number      // frames of knockback stun remaining
  knockbackVx: number     // knockback velocity
  knockbackVy: number
}
```

### Hitbox Layout (per boxer)

Each boxer has 3 rectangles (relative to their position):

- **Body** (head): ~12×12 px centered — this is the scoring target
- **Left glove**: offset left-forward — blocks incoming punches
- **Right glove**: offset right-forward — blocks incoming punches
- **Punch extension**: When punching, the active glove extends forward; if it overlaps the opponent's **body** hitbox → score. If it overlaps the opponent's **glove** hitbox → blocked

---

## Scoring & Punch Distance

```
distance = |attacker.punchGlove - defender.body|

if distance > MAX_PUNCH_RANGE   → miss (no contact)
if distance > POWER_PUNCH_RANGE → long punch → +1 point
if distance <= POWER_PUNCH_RANGE → power punch → +2 points
if distance < MIN_PUNCH_RANGE   → too close, whiff → 0 points

Glove-on-glove contact → blocked → 0 points
```

### Tuning Constants (`constants.ts`)

```typescript
export const RING_WIDTH = 480
export const RING_HEIGHT = 540
export const BOXER_SPEED = 200            // sub-pixels per frame
export const PUNCH_COOLDOWN = 20          // frames (~333ms)
export const PUNCH_ACTIVE_FRAMES = 8      // frames the punch hitbox is live
export const STUN_FRAMES = 12             // frames the defender is stunned
export const KNOCKBACK_FORCE = 400        // sub-pixels per frame
export const MAX_PUNCH_RANGE = 6000       // sub-pixels
export const POWER_PUNCH_RANGE = 3000     // sub-pixels
export const MIN_PUNCH_RANGE = 1500       // sub-pixels
export const KO_SCORE = 100
export const ROUND_DURATION = 7200        // frames (2 min at 60fps)
export const INPUT_DELAY_FRAMES = 3
export const DESYNC_CHECK_INTERVAL = 60   // check hash every 60 frames
```

---

## Rendering (PixiJS 8)

### Sprite Design

- **Boxer**: 4-frame walk cycle, 3-frame punch animation (wind-up, extend, retract), idle, stunned. Each hand rendered as a separate sprite child for independent glove animation
- **Ring**: Tiled floor, rope borders drawn as thick lines or 9-slice sprites, corner posts as sprites
- **HUD**: Bitmap font score counters at top (P1 left, P2 right), centered countdown timer, "KO!" / "DECISION" banner

### Render Pipeline

```
RingRenderer.draw(stage)       // Background layer
BoxerRenderer.draw(stage, p1)  // Player 1 sprite group
BoxerRenderer.draw(stage, p2)  // Player 2 sprite group
EffectsRenderer.draw(stage)    // Particles, screen shake
HUDRenderer.draw(stage)        // Score, timer overlay
```

### Animation State Machine (per boxer)

```
IDLE → WALKING (on movement input)
IDLE → PUNCHING (on punch input, if cooldown == 0)
WALKING → PUNCHING
PUNCHING → IDLE (after PUNCH_ACTIVE_FRAMES)
ANY → STUNNED (on hit received)
STUNNED → IDLE (after STUN_FRAMES)
```

---

## Input

### Keyboard (Desktop)

| Player | Up | Down | Left | Right | Punch |
|--------|-----|------|------|-------|-------|
| P1 (local) | W / ↑ | S / ↓ | A / ← | D / → | Space / F |

In online mode only one local player; both key sets map to the same local boxer.

### Touch (Mobile)

- Left side of screen: Virtual d-pad (rendered as transparent overlay)
- Right side of screen: Large punch button
- D-pad uses angle from touch origin to determine direction (no diagonal)

### Input Encoding

```typescript
// Pack into single byte for network efficiency
const INPUT_UP    = 0b0001
const INPUT_DOWN  = 0b0010
const INPUT_LEFT  = 0b0100
const INPUT_RIGHT = 0b1000
const INPUT_PUNCH = 0b10000
```

---

## AI (Single Player Fallback)

`CPUBoxer.ts` implements a simple state-machine AI:

- **APPROACH**: Move toward player until in punch range
- **ATTACK**: Punch when aligned vertically with player's body
- **RETREAT**: After punching, back away briefly to avoid counter
- **DODGE**: Randomly move up/down to avoid being an easy target
- Difficulty tuning: reaction delay (frames before responding), accuracy (% chance to aim correctly vs. hit gloves)

---

## Development Phases

### Phase 1: Local Prototype (no networking)
- [ ] Bun project setup, PixiJS 8 bootstrap, index.html canvas
- [ ] Ring rendering (static background)
- [ ] Single boxer: movement, sprite rendering, punch animation
- [ ] Second boxer (keyboard-controlled locally, two players one keyboard)
- [ ] Hitbox collision: punch → body = score, punch → glove = block
- [ ] Scoring system, HUD (scores + timer)
- [ ] Knockback + stun on hit
- [ ] Rope boundaries (ring edges)
- [ ] Win conditions: KO at 100, decision at 2:00, tie
- [ ] Result screen, restart flow

### Phase 2: Networking
- [ ] Poki Netlib integration: `NetworkManager.ts`
- [ ] Lobby flow: create → show code, join → enter code
- [ ] `READY` handshake: agree on random seed, player assignment (P1/P2)
- [ ] Input serialization and sending (`INPUT` messages on unreliable channel)
- [ ] Lockstep simulation: wait for peer input before advancing frame
- [ ] Input delay buffer (3 frames default)
- [ ] Desync detection: periodic state hash comparison
- [ ] Disconnect handling: pause → timeout → return to title

### Phase 3: Polish
- [ ] Sound effects: punch land, punch block, punch whiff, bell, crowd ambient
- [ ] Screen shake on power punch
- [ ] Hit particles / impact flash
- [ ] Countdown "3-2-1-FIGHT!" at match start
- [ ] KO banner animation
- [ ] CPU opponent (AI) for practice mode
- [ ] Mobile touch controls
- [ ] Rematch flow (reliable channel `REMATCH_REQ`/`REMATCH_ACK`)

### Phase 4: Ship
- [ ] Bundle with Bun for production
- [ ] Performance profiling (target 60fps on mid-tier mobile)
- [ ] Poki SDK integration (if publishing to Poki: `PokiSDK.gameplayStart()`, ad breaks, etc.)
- [ ] OG meta tags, favicon, share card
- [ ] Deploy to static host

---

## Key Decisions & Rationale

**Why lockstep over rollback?**
The original Atari Boxing is very simple — two entities, no projectiles, no complex state. Lockstep is dramatically simpler to implement and debug. The 3-frame input delay (~50ms) is imperceptible for this style of game. If playtesting reveals latency issues with faraway peers, rollback can be layered on later since the simulation is already deterministic.

**Why fixed-point integer math?**
Determinism across peers. JavaScript floating-point is technically IEEE 754 compliant but edge cases with different browser JITs can produce different results. Integer math in the simulation loop avoids this class of bugs entirely.

**Why PixiJS 8 over Phaser?**
This game doesn't need Phaser's physics, tilemaps, or scene manager — it's a single-screen two-entity game. PixiJS gives us a lean, fast renderer without the overhead. All game logic is custom anyway for deterministic lockstep.

**Why Poki Netlib over Colyseus/WebSockets?**
P2P means no server costs and no server-side game logic to maintain. For a 1v1 game with simple state, P2P is ideal. Netlib's unreliable channel (UDP semantics) is perfect for per-frame input packets.

---

## Commands

```bash
# Install dependencies
bun install

# Dev server with hot reload
bun run dev

# Production build
bun run build

# Type check
bun run typecheck
```

## `package.json` Scripts (planned)

```json
{
  "scripts": {
    "dev": "bun run --hot src/main.ts",
    "build": "bun build src/main.ts --outdir=dist --minify",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "pixi.js": "^8",
    "@poki/netlib": "^0.0.16"
  },
  "devDependencies": {
    "typescript": "^5"
  }
}
```
