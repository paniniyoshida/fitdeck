import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { buildApp } from './app.js';
import { startBot } from './bot/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '../../.env') });

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

const app = await buildApp();

try {
  await app.listen({ port, host });
  app.log.info(`FitCoach API: http://localhost:${port}`);

  const botToken = process.env.BOT_TOKEN;
  if (botToken) {
    startBot(botToken, (msg) => app.log.info(msg)).catch((err) => {
      app.log.error(`Telegram bot: ${err instanceof Error ? err.message : err}`);
    });
  } else {
    app.log.warn('BOT_TOKEN не задан — Telegram-бот не запущен');
  }
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
