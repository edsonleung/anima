import { AgentState, type AnimaMessage } from '@anima/protocol';
import { createAnimaStateMachine } from '@anima/state-machine';

/**
 * Main app controller for the overlay renderer.
 * Wires: WebSocket → State Machine → Canvas Rendering
 *
 * For MVP, we render colored squares per state since we don't have a real sprite sheet yet.
 * The architecture is ready for sprite sheets — just swap the render function.
 */

const STATE_COLORS: Record<string, string> = {
  [AgentState.Idle]: '#4a9eff',       // Blue — calm
  [AgentState.Thinking]: '#ffa94a',   // Orange — processing
  [AgentState.Coding]: '#4aff7f',     // Green — active
  [AgentState.Researching]: '#c04aff', // Purple — exploring
  [AgentState.Auditing]: '#ffea4a',   // Yellow — checking
  [AgentState.Waiting]: '#ff4a9e',    // Pink — paused
  [AgentState.Error]: '#ff4a4a',      // Red — error
  [AgentState.Success]: '#4aff4a',    // Bright green — done
  [AgentState.Listening]: '#4affea',  // Cyan — attentive
  [AgentState.Speaking]: '#ea4aff',   // Magenta — talking
  [AgentState.ToolUse]: '#ffc04a',    // Amber — using tool
  [AgentState.Deploying]: '#ff7b4a',  // Orange-red — launching
  [AgentState.Sleeping]: '#2a2a4a',   // Dark blue — sleeping
};

const STATE_LABELS: Record<string, string> = {
  [AgentState.Idle]: '😊',
  [AgentState.Thinking]: '🤔',
  [AgentState.Coding]: '⌨️',
  [AgentState.Researching]: '🔍',
  [AgentState.Auditing]: '📋',
  [AgentState.Waiting]: '⏳',
  [AgentState.Error]: '❌',
  [AgentState.Success]: '✨',
  [AgentState.Listening]: '👂',
  [AgentState.Speaking]: '💬',
  [AgentState.ToolUse]: '🔧',
  [AgentState.Deploying]: '🚀',
  [AgentState.Sleeping]: '💤',
};

export async function initApp(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  canvas.width = 128;
  canvas.height = 128;

  // Create state machine
  const machine = createAnimaStateMachine();

  // Subscribe to state changes → re-render
  let currentTool: string | null = null;

  machine.subscribe((state, tool) => {
    currentTool = tool;
    render(state, tool);
  });

  function render(state: AgentState, tool: string | null) {
    const color = STATE_COLORS[state] ?? '#333';
    const label = STATE_LABELS[state] ?? '?';

    // Clear
    ctx.clearRect(0, 0, 128, 128);

    // Draw rounded square
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(8, 8, 112, 112, 16);
    ctx.fill();

    // Draw emoji
    ctx.font = '48px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 56);

    // Draw state name
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#fff';
    ctx.fillText(state.toUpperCase(), 64, 96);

    // Draw tool name if active
    if (tool) {
      ctx.font = '9px monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText(tool, 64, 110);
    }
  }

  // Initial render
  render(machine.getState() as AgentState, null);

  // Connect to event server
  connectWebSocket(machine);
}

function connectWebSocket(machine: ReturnType<typeof createAnimaStateMachine>) {
  let reconnectDelay = 1000;

  function connect() {
    const ws = new WebSocket('ws://localhost:4444');

    ws.onopen = () => {
      console.log('[anima] Connected to event server');
      reconnectDelay = 1000; // Reset backoff on success
    };

    ws.onmessage = (msg) => {
      const data: AnimaMessage = JSON.parse(msg.data);

      if (data.type === 'event') {
        machine.transition(data.event.state as AgentState, data.event.metadata);
      }

      if (data.type === 'history' && data.events.length > 0) {
        const latest = data.events[data.events.length - 1];
        machine.transition(latest.state as AgentState, latest.metadata);
      }
    };

    ws.onclose = () => {
      console.log(`[anima] Disconnected. Reconnecting in ${reconnectDelay}ms...`);
      setTimeout(connect, reconnectDelay);
      reconnectDelay = Math.min(reconnectDelay * 2, 30000); // Exponential backoff, max 30s
    };

    ws.onerror = () => {
      ws.close(); // Will trigger onclose → reconnect
    };
  }

  connect();
}
