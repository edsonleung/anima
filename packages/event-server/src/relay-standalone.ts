import { startServer } from './server.js';

const PORT = Number(process.env.PORT) || 8080;
const MAX_ROOMS = Number(process.env.ANIMA_MAX_ROOMS) || 100;

const server = await startServer({ port: PORT, rooms: true, maxRooms: MAX_ROOMS });
console.log(`[anima-relay] Relay server running on port ${PORT} (room mode)`);
console.log(`[anima-relay] Max rooms: ${MAX_ROOMS}`);
console.log(`[anima-relay] Health check: http://localhost:${PORT}/health`);
console.log(`[anima-relay] Connect to a room: ws://localhost:${PORT}/room/<room-id>`);

process.on('SIGINT', async () => {
  console.log('\n[anima-relay] Shutting down...');
  await server.close();
  process.exit(0);
});
