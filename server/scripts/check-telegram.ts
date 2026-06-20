import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { checkTelegramConnection } from '../src/lib/telegram-fetch.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, '../../.env') });

const token = process.env.BOT_TOKEN?.trim();
if (!token) {
  console.error('❌ BOT_TOKEN не задан в .env');
  process.exit(1);
}

const proxy = process.env.TELEGRAM_PROXY?.trim();
console.log(`Проверка Telegram API${proxy ? ` через прокси ${proxy}` : ''}...`);

try {
  const data = await checkTelegramConnection(token);
  if (data.ok && data.result?.username) {
    console.log(`✅ Связь есть. Бот: @${data.result.username}`);
    process.exit(0);
  }
  console.error('❌ Telegram вернул ошибку:', data.description ?? data);
  process.exit(1);
} catch (err) {
  console.error('❌ Нет связи с api.telegram.org');
  console.error(err instanceof Error ? err.message : err);
  console.error('\nЧто делать:');
  console.error('  1. Включите VPN (Telegram API часто недоступен без него)');
  console.error('  2. Или добавьте в .env: TELEGRAM_PROXY=http://127.0.0.1:7890');
  console.error('     (порт смотрите в настройках Clash / v2ray / Proxifier)');
  console.error('  3. Перезапустите: npm run dev');
  process.exit(1);
}
