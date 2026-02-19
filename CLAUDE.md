# Anima — Visual AI Companion Overlay

## What This Is
Desktop overlay that renders an animated character reflecting what an AI agent is doing in real-time. Hooks into agent event streams via WebSocket. Character evolves visually based on usage patterns.

## Architecture
Monorepo (pnpm workspaces + Turborepo). All TypeScript, strict mode.

```
packages/protocol     → @anima/protocol     — AgentState enum, AnimaEvent type, TRANSITION_MAP. Zero deps.
packages/state-machine → @anima/state-machine — Transition validation, auto-timeouts. Depends on protocol.
packages/event-server  → @anima/event-server  — WebSocket server (flat mode :4444 + relay/room mode). Depends on protocol.
packages/renderer      → @anima/renderer      — Canvas sprite engine + tool layer compositing. Depends on protocol.
packages/evolution     → @anima/evolution      — XP tracking, domain specialization, evolution stages, accessories, persistence. Depends on protocol.
packages/sdk           → @anima/sdk           — WebSocket client (auto-reconnect, queue, ping), adapter base class + registry. Depends on protocol, state-machine.
apps/overlay           → anima-overlay         — Electron app. Wires everything together.
adapters/claude-code   → @anima/adapter-claude-code — Claude Code hooks adapter. Reads stdin JSON, classifies, sends WS event.
adapters/openclaw      → OpenClaw integration adapter. (Future)
```

## Data Flow
```
LOCAL:   Agent hook → AnimaEvent (JSON) → ws://localhost:4444 → Broadcast → Overlay (Sprite 1) → Canvas
REMOTE:  Remote agent → wss://relay.app/room/<id> → Broadcast → Overlay (Sprite 2+) → Canvas
                                                  ↘ Evolution Tracker → XP/Domain/Stage → Visual Evolution
                                                  ↘ Persistence → ~/.anima/evolution.json
```

## Commands
- `pnpm test` — run all tests (245+ tests across 7 packages)
- `pnpm --filter @anima/protocol test` — run single package tests
- `pnpm --filter @anima/evolution test` — run evolution tests (58 tests)
- `pnpm --filter @anima/sdk test` — run SDK tests (77 tests)
- `pnpm --filter @anima/event-server dev` — start event server standalone
- `pnpm --filter @anima/event-server relay` — start relay server (room mode, uses PORT env)
- `pnpm --filter anima-overlay dev` — launch Electron overlay
- `node adapters/claude-code/install.mjs` — install Claude Code hooks (user-level)
- `node adapters/claude-code/install.mjs --project` — install hooks (project-level)
- `node adapters/claude-code/install.mjs --uninstall` — remove Anima hooks
- `pnpm --filter anima-overlay package` — package Electron app (no installer)
- `pnpm --filter anima-overlay make` — build distributable .zip/.dmg

## Critical Rules

### Registration & Wiring
1. Every `AgentState` value MUST have an animation entry in `manifest.json` — Test: count assertion in renderer tests
2. Every state in `TRANSITION_MAP` MUST be reachable from `sleeping` via BFS — Test: `machine.test.ts`
3. Every adapter MUST be registered in `sdk/src/adapters/index.ts` — Test: registry completeness
4. New modules MUST be added to this CLAUDE.md with purpose and dependencies

### State Management
5. State count: exactly 13 states. If adding a state, update `AGENT_STATE_COUNT` and all tests
6. `TRANSITION_MAP` governs all valid transitions. No state can transition to itself
7. Auto-timeouts: idle→sleeping (5min), thinking→idle (30s), success/error→idle (3s)

### Protocol
8. Protocol version in `packages/protocol/src/events.ts` — bump on breaking changes
9. All events go through `validateEvent()` before acceptance
10. Wire format: `{ type: 'event', event: AnimaEvent }` over WebSocket
11. Evolution wire format: `{ type: 'evolution', data: EvolutionData, delta?: EvolutionDelta }` over WebSocket

### Testing
12. Every new module gets unit tests. No exceptions
13. Run `pnpm test` after every change. All 245+ tests must pass
14. Count assertions exist for states (13), transitions (13), manifest completeness, accessories (10), evolution stages (5), adapters (2)

### Claude Code Integration
15. All hooks MUST use `"async": true` — never block the agent
16. Hook classification logic mirrored in `adapters/claude-code/hooks/anima-hook.mjs` (zero-dep standalone) and `state-machine/src/interpreter.ts`
17. Hook script uses Node.js built-in WebSocket (Node 22+) — zero npm dependencies
18. Installer patches `~/.claude/settings.json` (user-level) or `.claude/settings.local.json` (project-level)
19. 9 hook events registered: PreToolUse, PostToolUse, PostToolUseFailure, SessionStart, SessionEnd, Stop, UserPromptSubmit, SubagentStart, SubagentStop

### SDK
20. AnimaClient: auto-reconnect with exponential backoff (1s→30s max), event queue for offline, ping/pong every 30s
21. Every adapter MUST extend BaseAdapter and implement classify() → { state, metadata }
22. ADAPTER_COUNT in `sdk/src/adapters/index.ts` — bump when adding adapters. Tests assert registry size matches
23. ClaudeCodeAdapter wraps state-machine classifiers — no duplicated classification logic
24. GenericAdapter is a passthrough — agents that know their own state use this directly

### Evolution System
25. XP is awarded per event: PreToolUse(2), PostToolUse(3), PostToolUseFailure(1), SessionStart(5), SessionEnd(10), UserPromptSubmit(1)
26. 5 evolution stages: Hatchling(0)→Juvenile(100)→Adult(500)→Veteran(1500)→Master(5000)
27. 5 domains: Coder(coding), Scholar(researching), Guardian(auditing), Engineer(deploying), Generalist(balanced)
28. Domain specialization requires 30% dominance over next highest domain
29. 10 accessories defined — unlocked by stage + domain thresholds
30. Accessory slots per stage: Hatchling(0), Juvenile(1), Adult(2), Veteran(3), Master(5)
31. Evolution data persisted to `~/.anima/evolution.json` — auto-saved every 30s + on quit
32. Character visually scales with evolution: 0.85x(hatchling)→1.1x(master)
33. Glow aura intensity increases with stage, orbiting particles at Master

### Distribution & Auto-Launch
34. Electron Forge config in `apps/overlay/forge.config.ts` — prune disabled for pnpm compatibility
35. Build all packages (`pnpm build`) before running `make` — workspace deps need dist/ folders
36. Auto-launch enabled by default via `app.setLoginItemSettings()` — togglable from tray menu
37. Preload exposes: getServerPort, getServerStatus, getEvolutionData, equipAccessory, unequipAccessory, onAccessoryToggle, setInteractive, focusTerminal, hideOverlay, showOverlay, setSlotCount, addRemoteAgent, removeRemoteAgent, getRemoteAgents, onRemoteAdded, onRemoteRemoved

### Interactive Overlay
38. Overlay is click-through by default (`setIgnoreMouseEvents(true, { forward: true })`) — forwarded events enable hover detection
39. On mouseenter: `setInteractive(true)` makes window accept clicks, shows close button (✕)
40. On mouseleave: `setInteractive(false)` resumes click-through (unless `waiting` state is active)
41. `waiting` state: shows pulsing notification badge + exclamation mark, keeps window interactive, clicking sprite calls `focusTerminal()` to activate terminal app
42. `hideOverlay()` hides the window; user restores via tray "Toggle Visibility"
43. `focusTerminal()` uses AppleScript on macOS to activate the first running terminal (iTerm2 > Terminal > Warp > etc.)
44. Preload must be wired in `overlay-window.ts` BrowserWindow config — `preload: path.join(__dirname, '../preload/index.js')`

### Relay / Remote Agents
45. Event server has two modes: flat (default, backward compatible) and relay (`rooms: true`, room-based routing via URL path `/room/<id>`)
46. `Room` class: isolated EventStore + `Set<WebSocket>`, rooms created on first connection, cleaned up when empty
47. Relay standalone entry: `packages/event-server/src/relay-standalone.ts` — reads `PORT` + `ANIMA_MAX_ROOMS` env vars
48. SDK room support: `AnimaClient({ url, room })` appends `/room/<room>` to URL; `AnimaClient.relay(url, room)` factory
49. Invite codes: base64url of `url#room`; plain room names fall back to `ANIMA_DEFAULT_RELAY` env; encode/decode in `sdk/src/invite.ts`
50. Remote agents persisted to `~/.anima/remotes.json` — loaded on startup, updated on add/remove
51. Multi-sprite overlay: `ConnectionManager` in renderer manages N slots (local slot 0 + remote slots), each with independent state/evo/WebSocket
52. `resizeForSlots(win, count)` dynamically widens window, right edge anchored
53. Tray "Remote Agents" submenu: "Connect (Invite Code)..." opens input dialog, connected remotes listed with "Disconnect" option
54. Dockerfile in `packages/event-server/Dockerfile` — multi-stage build, copies only protocol + event-server, exposes port 8080

## State Reference
idle, thinking, coding, researching, auditing, waiting, error, success, listening, speaking, tool_use, deploying, sleeping

## Tool → State Mapping
Edit/Write → coding | Read/Glob/Grep → researching | WebSearch/WebFetch → researching | Bash (test/lint) → auditing | Bash (deploy/push) → deploying | Bash (other) → coding | Task → thinking | Unknown → tool_use

## State → Domain Mapping
coding → Coder | researching → Scholar | auditing → Guardian | deploying → Engineer | all others → Generalist
