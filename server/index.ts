import 'dotenv/config';
import { initDatabase } from './db.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 3001);

async function start() {
  await initDatabase();
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`BoardTrack server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start BoardTrack server:', err);
  process.exit(1);
});
