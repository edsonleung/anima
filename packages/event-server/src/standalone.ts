import { startServer } from './server.js';

const PORT = Number(process.env.ANIMA_PORT) || 4444;

const server = await startServer({ port: PORT });
console.log(`[anima] Event server running on ws://localhost:${PORT}`);
console.log(`[anima] Waiting for connections...`);

process.on('SIGINT', async () => {
  console.log('\n[anima] Shutting down...');
  await server.close();
  process.exit(0);
});
