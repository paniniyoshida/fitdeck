import type { ApiClientOptions } from 'grammy';

async function proxyFetch(input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) {
  const proxy = process.env.TELEGRAM_PROXY?.trim();
  if (!proxy) return fetch(input, init);

  const { ProxyAgent, fetch: undiciFetch } = await import('undici');
  const dispatcher = new ProxyAgent(proxy);
  return undiciFetch(input, { ...init, dispatcher } as NonNullable<Parameters<typeof undiciFetch>[1]>);
}

export function telegramClientOptions(): ApiClientOptions | undefined {
  if (!process.env.TELEGRAM_PROXY?.trim()) return undefined;
  return { fetch: proxyFetch };
}

export async function checkTelegramConnection(token: string) {
  const url = `https://api.telegram.org/bot${token}/getMe`;
  const res = await proxyFetch(url);
  return res.json() as Promise<{ ok: boolean; result?: { username?: string }; description?: string }>;
}
