import { Bot, InlineKeyboard } from 'grammy';
import { telegramClientOptions } from '../lib/telegram-fetch.js';
import {
  createGroup,
  createWorkout,
  listTrainerGroups,
  listTrainerWorkouts,
} from '../services/groups.js';
import {
  getTelegramAccount,
  joinGroupAsClient,
  linkTrainerByCode,
  unlinkTelegram,
} from '../services/telegram.js';

function trainerKeyboard() {
  return new InlineKeyboard()
    .text('📋 Группы', 't:groups').row()
    .text('🏋 Тренировки', 't:workouts').row()
    .text('➕ Новая группа', 't:newgroup').row()
    .text('ℹ️ Помощь', 't:help');
}

function clientKeyboard() {
  return new InlineKeyboard()
    .text('👥 Мои группы', 'c:groups').row()
    .text('🏋 Тренировки', 'c:workouts').row()
    .text('ℹ️ Помощь', 'c:help');
}

function guestKeyboard() {
  return new InlineKeyboard()
    .text('👨‍🏫 Я тренер', 'role:trainer').row()
    .text('🙋 Я клиент', 'role:client');
}

export function createBot(token: string) {
  const client = telegramClientOptions();
  const bot = new Bot(token, client ? { client } : undefined);

  bot.command('start', async (ctx) => {
    const telegramId = String(ctx.from?.id ?? '');
    const account = await getTelegramAccount(telegramId);

    if (account?.role === 'TRAINER') {
      await ctx.reply(
        `Привет, ${account.trainer?.firstName ?? 'тренер'}! Вы в режиме тренера.`,
        { reply_markup: trainerKeyboard() },
      );
      return;
    }

    if (account?.role === 'CLIENT') {
      await ctx.reply(`Привет, ${account.firstName ?? 'клиент'}!`, {
        reply_markup: clientKeyboard(),
      });
      return;
    }

    await ctx.reply(
      'Добро пожаловать в FitCoach Bot!\n\nВыберите роль:',
      { reply_markup: guestKeyboard() },
    );
  });

  bot.callbackQuery('role:trainer', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      '🔗 Привязка тренера:\n\n1. Войдите на сайт → Training Deck\n2. Нажмите «Код для Telegram»\n3. Отправьте боту:\n/link 123456',
    );
  });

  bot.callbackQuery('role:client', async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply('🔗 Вступление в группу:\n\nПолучите код от тренера и отправьте:\n/join КОДГРУППЫ');
  });

  bot.command('link', async (ctx) => {
    const code = ctx.match?.trim();
    if (!code) {
      await ctx.reply('Использование: /link 123456');
      return;
    }

    try {
      const account = await linkTrainerByCode({
        code,
        telegramId: String(ctx.from!.id),
        chatId: String(ctx.chat.id),
        username: ctx.from?.username,
        firstName: ctx.from?.first_name,
      });

      await ctx.reply(
        `✅ Аккаунт привязан!\nТренер: ${account.trainer?.firstName ?? '—'}\nTraining Deck: ${account.trainer?.hasActiveSubscription ? 'активен' : 'не куплен'}`,
        { reply_markup: trainerKeyboard() },
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'INVALID_CODE') await ctx.reply('❌ Код неверный или истёк. Получите новый на сайте.');
      else if (msg === 'ALREADY_LINKED') await ctx.reply('❌ Этот Telegram уже привязан.');
      else await ctx.reply('❌ Не удалось привязать аккаунт.');
    }
  });

  bot.command('join', async (ctx) => {
    const code = ctx.match?.trim().toUpperCase();
    if (!code) {
      await ctx.reply('Использование: /join ABCD1234');
      return;
    }

    try {
      const { group, alreadyMember } = await joinGroupAsClient({
        inviteCode: code,
        telegramId: String(ctx.from!.id),
        chatId: String(ctx.chat.id),
        username: ctx.from?.username,
        firstName: ctx.from?.first_name,
      });

      await ctx.reply(
        alreadyMember
          ? `Вы уже в группе «${group.name}».`
          : `✅ Вы вступили в группу «${group.name}»!\nРасписание: ${group.schedule ?? 'уточняется'}`,
        { reply_markup: clientKeyboard() },
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'GROUP_NOT_FOUND') await ctx.reply('❌ Группа не найдена. Проверьте код.');
      else if (msg === 'GROUP_FULL') await ctx.reply('❌ Группа заполнена.');
      else if (msg === 'TRAINER_CANNOT_JOIN') await ctx.reply('❌ Аккаунт тренера не может вступать как клиент.');
      else await ctx.reply('❌ Не удалось вступить в группу.');
    }
  });

  bot.command('groups', async (ctx) => {
    const account = await getTelegramAccount(String(ctx.from!.id));
    if (account?.role !== 'TRAINER' || !account.trainerId) {
      await ctx.reply('Сначала привяжите аккаунт: /link КОД');
      return;
    }
    if (!account.trainer?.hasActiveSubscription) {
      await ctx.reply('Нужен Training Deck. Купите на сайте в Training Deck.');
      return;
    }

    const groups = await listTrainerGroups(account.trainerId);
    if (!groups.length) {
      await ctx.reply('Групп пока нет. Создайте: /newgroup Название');
      return;
    }

    const text = groups.map((g, i) =>
      `${i + 1}. ${g.name}\n   📅 ${g.schedule ?? '—'}\n   👥 ${g._count.members} · 🏋 ${g._count.workouts}\n   🔑 код для клиентов: ${g.inviteCode}`,
    ).join('\n\n');

    await ctx.reply(text);
  });

  bot.command('newgroup', async (ctx) => {
    const account = await getTelegramAccount(String(ctx.from!.id));
    if (account?.role !== 'TRAINER' || !account.trainerId) {
      await ctx.reply('Сначала /link КОД');
      return;
    }
    if (!account.trainer?.hasActiveSubscription) {
      await ctx.reply('Нужен Training Deck на сайте.');
      return;
    }

    const raw = ctx.match?.trim();
    if (!raw) {
      await ctx.reply('Использование: /newgroup Утренняя сила | Пн, Ср 08:00');
      return;
    }

    const [name, schedule] = raw.split('|').map((s) => s.trim());
    const group = await createGroup({
      name: name || raw,
      schedule: schedule || undefined,
      trainerId: account.trainerId,
    });

    await ctx.reply(
      `✅ Группа «${group.name}» создана!\nКод для клиентов: ${group.inviteCode}\nКлиент вступает: /join ${group.inviteCode}`,
    );
  });

  bot.command('workouts', async (ctx) => {
    const telegramId = String(ctx.from!.id);
    const account = await getTelegramAccount(telegramId);

    if (account?.role === 'TRAINER' && account.trainerId) {
      if (!account.trainer?.hasActiveSubscription) {
        await ctx.reply('Нужен Training Deck.');
        return;
      }
      const workouts = await listTrainerWorkouts(account.trainerId);
      if (!workouts.length) {
        await ctx.reply('Тренировок нет.\n/newworkout Название | Группа(опц.)');
        return;
      }
      const text = workouts.map((w, i) => {
        const ex = w.exercises.map((e) => `   • ${e.name}: ${e.sets}×${e.reps}`).join('\n');
        return `${i + 1}. ${w.title}${w.group ? ` (${w.group.name})` : ''}\n${ex}`;
      }).join('\n\n');
      await ctx.reply(text);
      return;
    }

    if (account?.role === 'CLIENT' && account.client) {
      const groups = account.client.groupMembers.map((m) => m.group);
      if (!groups.length) {
        await ctx.reply('Вы не в группах. /join КОД');
        return;
      }
      const lines: string[] = [];
      for (const g of groups) {
        lines.push(`📌 ${g.name}`);
        for (const w of g.workouts) {
          lines.push(`  🏋 ${w.title}`);
          for (const e of w.exercises) {
            lines.push(`     • ${e.name}: ${e.sets}×${e.reps}`);
          }
        }
      }
      await ctx.reply(lines.join('\n') || 'Тренировок пока нет.');
      return;
    }

    await ctx.reply('Сначала привяжите аккаунт (/link или /join).');
  });

  bot.command('newworkout', async (ctx) => {
    const account = await getTelegramAccount(String(ctx.from!.id));
    if (account?.role !== 'TRAINER' || !account.trainerId) {
      await ctx.reply('Сначала /link КОД');
      return;
    }
    if (!account.trainer?.hasActiveSubscription) {
      await ctx.reply('Нужен Training Deck.');
      return;
    }

    const raw = ctx.match?.trim();
    if (!raw) {
      await ctx.reply(
        'Формат:\n/newworkout Силовая | Утренняя сила\nПрисед 4x12 90\nЖим 3x10 120\n\nПоследние строки — упражнения (название подходыxповторы отдых)',
      );
      return;
    }

    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
    const [header, ...exerciseLines] = lines;
    const [title, groupName] = header.split('|').map((s) => s.trim());

    let groupId: string | null = null;
    if (groupName) {
      const group = await listTrainerGroups(account.trainerId).then((gs) =>
        gs.find((g) => g.name.toLowerCase() === groupName.toLowerCase()),
      );
      if (group) groupId = group.id;
    }

    const exercises = exerciseLines.map((line, i) => {
      const m = line.match(/^(.+?)\s+(\d+)x(\S+)(?:\s+(\d+))?/i);
      if (!m) throw new Error('BAD_EXERCISE');
      return {
        name: m[1].trim(),
        sets: Number(m[2]),
        reps: m[3],
        restSec: m[4] ? Number(m[4]) : undefined,
        sortOrder: i,
      };
    });

    if (!exercises.length) {
      await ctx.reply('Добавьте упражнения строками: Присед 4x12 90');
      return;
    }

    try {
      const workout = await createWorkout(account.trainerId, {
        title: title || 'Тренировка',
        groupId,
        exercises,
      });
      await ctx.reply(`✅ Тренировка «${workout.title}» сохранена (${workout.exercises.length} упр.)`);
    } catch {
      await ctx.reply('❌ Ошибка формата. Пример: Присед 4x12 90');
    }
  });

  bot.command('unlink', async (ctx) => {
    await unlinkTelegram(String(ctx.from!.id));
    await ctx.reply('Telegram отвязан. /start — начать заново.');
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(
      '👨‍🏫 Тренер:\n/link КОД — привязка\n/groups — группы\n/newgroup Название\n/workouts — список\n/newworkout — создать\n\n🙋 Клиент:\n/join КОД — в группу\n/workouts — мои тренировки\n\n/unlink — отвязать',
    );
  });

  bot.callbackQuery(/^t:/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const action = ctx.callbackQuery.data.slice(2);
    if (action === 'groups') await ctx.reply('Используйте /groups');
    if (action === 'workouts') await ctx.reply('Используйте /workouts');
    if (action === 'newgroup') await ctx.reply('Используйте /newgroup Название | Расписание');
    if (action === 'help') await ctx.reply('Команды: /groups /newgroup /workouts /newworkout /unlink');
  });

  bot.callbackQuery(/^c:/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const action = ctx.callbackQuery.data.slice(2);
    if (action === 'groups') await ctx.reply('Используйте /join КОД для вступления');
    if (action === 'workouts') await ctx.reply('Используйте /workouts');
    if (action === 'help') await ctx.reply('Команды: /join /workouts /unlink');
  });

  return bot;
}

export async function startBot(token: string, log: (msg: string) => void) {
  const bot = createBot(token);
  bot.catch((err) => log(`Telegram bot error: ${err.message}`));

  try {
    const me = await bot.api.getMe();
    log(`Telegram: связь OK, бот @${me.username}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    log(`Telegram: НЕТ СВЯЗИ с api.telegram.org — бот не будет отвечать (${msg})`);
    if (!process.env.TELEGRAM_PROXY?.trim()) {
      log('Telegram: включите VPN или укажите TELEGRAM_PROXY=http://127.0.0.1:7890 в .env');
    }
    throw err;
  }

  await bot.start({
    onStart: (info) => log(`Telegram bot @${info.username} запущен (polling)`),
  });
  return bot;
}
