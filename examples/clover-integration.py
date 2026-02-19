"""
Anima integration for Project Clover (or any Python agent).

Usage:
    1. Start the relay server:
       cd ~/Desktop/phoenix/anima
       pnpm --filter @anima/event-server relay

    2. In Clover's agent.py, add this near the top:
       from anima_bridge import AnimaBridge
       anima = AnimaBridge("ws://localhost:8080", room="clover")

    3. Emit state changes at the right points:
       anima.send("thinking")    # when Claude API call starts
       anima.send("coding")      # when a write/edit tool is used
       anima.send("researching") # when a search/read tool is used
       anima.send("idle")        # when session ends

    4. In the overlay tray menu, use "Remote Agents > Connect" and
       enter the invite code: clover
       (or the full base64 invite if using a remote relay)

    5. A second sprite appears in the overlay showing Clover's state!

This file is a standalone example. For the actual drop-in module,
see anima_bridge.py (copy it into Clover's project root).
"""

import asyncio
import json
import time
import uuid

# Python 3.11+ has websockets in stdlib? No — we use the `websockets` package
# But to keep it zero-dep, we can use Node.js-style raw socket or the built-in
# For simplicity, this uses the `websockets` library (pip install websockets)

try:
    import websockets
    HAS_WEBSOCKETS = True
except ImportError:
    HAS_WEBSOCKETS = False


# ── Tool → State mapping (matches Anima's classification) ─────────────
TOOL_STATE_MAP = {
    # Coding tools
    "write_file": "coding",
    "create_directory": "coding",
    "run_command": "coding",
    # Research tools
    "read_file": "researching",
    "list_directory": "researching",
    "web_search": "researching",
    "recall_memories": "researching",
    "list_memories": "researching",
    "read_knowledge": "researching",
    "review_sessions": "researching",
    # Memory / thinking
    "save_memory": "thinking",
    "update_knowledge": "thinking",
    "think": "thinking",
    "goal_decompose": "thinking",
    # Content / deploying
    "content_pipeline": "deploying",
    "github_publish": "deploying",
    "github_create_repo": "deploying",
    "netlify_deploy": "deploying",
    # Revenue / auditing
    "track_revenue": "auditing",
    "revenue_summary": "auditing",
    "business_health_check": "auditing",
}


def classify_tool(tool_name: str) -> str:
    """Map a Clover tool name to an Anima state."""
    return TOOL_STATE_MAP.get(tool_name, "tool_use")


class AnimaBridge:
    """
    Lightweight bridge that sends Anima events to a relay server.

    Designed to be non-blocking and failure-tolerant — if the relay
    is down, events are silently dropped. Never blocks the agent.
    """

    def __init__(self, relay_url: str = "ws://localhost:8080", room: str = "clover"):
        self.url = f"{relay_url}/room/{room}"
        self.session_id = str(uuid.uuid4())[:8]
        self.agent_id = "clover"
        self._ws = None
        self._connected = False
        self._queue: list[dict] = []

    async def connect(self):
        """Connect to the relay. Call once at startup."""
        if not HAS_WEBSOCKETS:
            print("[anima-bridge] websockets not installed — pip install websockets")
            return
        try:
            self._ws = await websockets.connect(self.url)
            self._connected = True
            # Drain any queued events
            for event in self._queue:
                await self._send_raw(event)
            self._queue.clear()
            print(f"[anima-bridge] Connected to {self.url}")
        except Exception as e:
            print(f"[anima-bridge] Could not connect: {e}")
            self._connected = False

    async def _send_raw(self, event: dict):
        """Send a raw event dict over WebSocket."""
        if not self._ws or not self._connected:
            return
        try:
            msg = json.dumps({"type": "event", "event": event})
            await self._ws.send(msg)
        except Exception:
            self._connected = False

    async def send(self, state: str, metadata: dict | None = None):
        """
        Send a state change event.

        Args:
            state: One of: idle, thinking, coding, researching, auditing,
                   waiting, error, success, listening, speaking, tool_use,
                   deploying, sleeping
            metadata: Optional dict with extra info (e.g. {"tool": "web_search"})
        """
        event = {
            "state": state,
            "source": self.agent_id,
            "sessionId": self.session_id,
            "timestamp": int(time.time() * 1000),
            "version": "1",
        }
        if metadata:
            event["metadata"] = metadata

        if self._connected:
            await self._send_raw(event)
        else:
            self._queue.append(event)
            # Try to connect in background
            if not self._ws:
                asyncio.ensure_future(self.connect())

    async def send_tool(self, tool_name: str):
        """Convenience: classify a tool name and send the appropriate state."""
        state = classify_tool(tool_name)
        await self.send(state, {"tool": tool_name})

    async def close(self):
        """Disconnect gracefully."""
        if self._ws:
            await self.send("sleeping")
            await self._ws.close()
            self._connected = False


# ── Quick test ────────────────────────────────────────────────────────
if __name__ == "__main__":
    async def demo():
        bridge = AnimaBridge("ws://localhost:8080", room="clover-test")
        await bridge.connect()

        print("Sending: idle")
        await bridge.send("idle")
        await asyncio.sleep(1)

        print("Sending: thinking")
        await bridge.send("thinking")
        await asyncio.sleep(1)

        print("Sending: coding (write_file tool)")
        await bridge.send_tool("write_file")
        await asyncio.sleep(1)

        print("Sending: researching (web_search tool)")
        await bridge.send_tool("web_search")
        await asyncio.sleep(1)

        print("Sending: success")
        await bridge.send("success")
        await asyncio.sleep(2)

        await bridge.close()
        print("Done!")

    asyncio.run(demo())
