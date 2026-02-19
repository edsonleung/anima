# Anima Architecture

## Overview
Anima is a visual AI companion overlay. An animated character on your desktop shows what your AI agent is doing in real-time.

## System Architecture

```
┌─────────────────┐     ┌──────────────┐     ┌─────────────────┐
│   AI Agent       │────►│ Event Server │────►│ Electron Overlay │
│ (Claude Code,    │ WS  │ :4444        │ WS  │ (Canvas render)  │
│  Clover, etc.)   │     │ Validates +  │     │ State Machine →  │
│                  │     │ Broadcasts   │     │ Animation        │
└─────────────────┘     └──────────────┘     └─────────────────┘
        │                       │                      │
    Adapter/Hook           Ring Buffer            Sprite Engine
    emits AnimaEvent      (last 100)            + Tool Layer
```

## Package Dependency Graph

```
@anima/protocol  ← (no deps, foundation)
    ↑
    ├── @anima/state-machine  (+ xstate)
    ├── @anima/event-server   (+ ws)
    ├── @anima/renderer       (DOM APIs)
    └── @anima/sdk            (Phase 2)
            ↑
    apps/overlay  (Electron, depends on all)
```

## Packages

### `packages/protocol` — @anima/protocol
**Purpose:** Defines the vocabulary everything speaks. Zero runtime dependencies.
**Key files:**
- `src/states.ts` — `AgentState` enum (13 values), `TRANSITION_MAP`, `ALL_STATES`
- `src/events.ts` — `AnimaEvent` interface, `createEvent()`, `validateEvent()`, `PROTOCOL_VERSION`
- `src/index.ts` — Barrel export

**Tests:** 21 tests — enum completeness, transition map validity, event creation/validation

### `packages/state-machine` — @anima/state-machine
**Purpose:** Manages animation state transitions with validation and auto-timeouts.
**Key files:**
- `src/machine.ts` — `createAnimaStateMachine()` with subscribe/transition API, timeout logic
- `src/interpreter.ts` — `classifyToolEvent()` maps tool names to states, `classifyHookEvent()` maps hook types

**Tests:** 35 tests — every transition path, guard rejections, timeouts, BFS reachability, tool classification

### `packages/event-server` — @anima/event-server
**Purpose:** WebSocket relay on localhost:4444. Accepts events from adapters, validates, broadcasts to overlays.
**Key files:**
- `src/server.ts` — `startServer()` returns `AnimaServer` with close/clientCount
- `src/store.ts` — `EventStore` ring buffer (last 100 events for late-joining clients)

**Tests:** 9 tests — connection, history replay, validation, broadcast, ping/pong, no echo

### `packages/renderer` — @anima/renderer
**Purpose:** Canvas sprite rendering engine with tool layer compositing.
**Key files:**
- `src/sprite-sheet.ts` — `SpriteManifest` type, `validateManifest()`
- `src/animation-controller.ts` — Frame timing, playback, loop/one-shot handling
- `src/sprite-renderer.ts` — `createRenderer()` draws base animation + tool sprite overlay
- `src/tool-layer.ts` — `resolveToolSprite()` resolves tool name to sprite + anchor position

**Tests:** 17 tests — frame timing, animation switching, tool sprite resolution, manifest validation

### `apps/overlay` — anima-overlay
**Purpose:** Electron desktop app. Transparent always-on-top window that renders the character.
**Key files:**
- `src/main/index.ts` — App entry. Starts event server, creates overlay window, sets up tray
- `src/main/overlay-window.ts` — Transparent, frameless, click-through BrowserWindow
- `src/main/tray.ts` — System tray with position picker and visibility toggle
- `src/main/ipc.ts` — Starts embedded event server, exposes IPC handlers
- `src/renderer/index.html` — Self-contained renderer with Canvas + WebSocket client
- `assets/sprites/default/manifest.json` — Sprite sheet manifest (13 animations + tool sprites)

### `packages/evolution` — @anima/evolution (Phase 4)
**Purpose:** XP tracking, domain specialization, agent identity persistence.
**Planned files:** tracker.ts, evolution.ts, identity.ts, persistence.ts

### `packages/sdk` — @anima/sdk (Phase 2)
**Purpose:** Agent integration SDK with adapter registry.
**Planned files:** client.ts, adapters/ (claude-code, openclaw, generic)

## Animation States (13)

| State | Trigger | Auto-transition |
|-------|---------|-----------------|
| sleeping | Session end, 5min idle | → idle (on wake) |
| idle | No activity | → sleeping (5min) |
| listening | User input | |
| thinking | LLM processing | → idle (30s) |
| coding | Edit/Write/Bash | |
| researching | Read/Glob/Grep/Web | |
| auditing | Test/lint commands | |
| tool_use | Unknown tools | |
| speaking | Response streaming | |
| deploying | Push/deploy commands | |
| waiting | Permission prompts | |
| success | Task complete | → idle (3s) |
| error | Tool failure | → idle (3s) |

## Wire Protocol
JSON over WebSocket. Message types:
- `{ type: 'event', event: AnimaEvent }` — New event from adapter
- `{ type: 'history', events: AnimaEvent[] }` — Sent to new connections
- `{ type: 'ping' }` / `{ type: 'pong' }` — Keepalive

## Tool Sprites
When the agent uses a tool, a small sprite is composited on the character's hand area.
Mapping defined in `manifest.json` → `toolSprites` section. Anchor points can be overridden per animation state.
