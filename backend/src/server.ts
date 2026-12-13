import { createApp } from './app';
import { connectDatabase } from './config/db';
import { env } from './config/env';

async function startServer(): Promise<void> {
  await connectDatabase(env.activeMongoUri);
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Backend listening on port ${env.PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
