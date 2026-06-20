import { authApi, groupsApi, workoutsApi, telegramApi, getToken, clearToken } from './api.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

let currentTrainer = null;
let deckInitialized = false;

export async function initTrainerSession() {
  const token = getToken();
  const subtabs = $('#trainerSubtabs');
  const guestActions = $('#guestActions');
  const trainerActions = $('#trainerActions');

  if (!token) {
    subtabs?.classList.add('hidden');
    guestActions?.classList.remove('hidden');
    trainerActions?.classList.add('hidden');
    switchView('landing');
    return null;
  }

  try {
    const { trainer } = await authApi.me();
    currentTrainer = trainer;
    subtabs?.classList.remove('hidden');
    guestActions?.classList.add('hidden');
    trainerActions?.classList.remove('hidden');
    renderUser(trainer);
    bindSubtabs();
    bindLogout();

    if (location.hash === '#training-deck') {
      switchView('deck');
    } else {
      switchView('landing');
    }

    return trainer;
  } catch {
    clearToken();
    subtabs?.classList.add('hidden');
    guestActions?.classList.remove('hidden');
    trainerActions?.classList.add('hidden');
    switchView('landing');
    return null;
  }
}

export function switchView(view) {
  const landing = $('#landingView');
  const deck = $('#deckView');

  $$('.subtabs__btn').forEach((btn) => {
    btn.classList.toggle('subtabs__btn--active', btn.dataset.view === view);
  });

  landing?.classList.toggle('hidden', view === 'deck');
  deck?.classList.toggle('hidden', view !== 'deck');

  if (view === 'deck' && getToken()) {
    history.replaceState(null, '', '#training-deck');
    initDeck();
  } else if (view === 'landing') {
    history.replaceState(null, '', location.pathname);
  }
}

function bindSubtabs() {
  $$('.subtabs__btn').forEach((btn) => {
    btn.onclick = () => switchView(btn.dataset.view);
  });
}

function bindLogout() {
  const btn = $('#logoutBtn');
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', () => {
    clearToken();
    currentTrainer = null;
    deckInitialized = false;
    location.href = '/index.html';
  });
}

function renderUser(trainer) {
  const nameEl = $('#trainerName');
  if (nameEl) nameEl.textContent = `${trainer.firstName} ${trainer.lastName ?? ''}`.trim();

  const badge = $('#deckBadge');
  if (badge) {
    badge.textContent = trainer.hasActiveSubscription ? 'Training Deck' : 'Купить Training Deck';
    badge.classList.toggle('badge--inactive', !trainer.hasActiveSubscription);
    badge.classList.toggle('badge--active-deck', trainer.hasActiveSubscription);
    badge.onclick = trainer.hasActiveSubscription
      ? () => switchView('deck')
      : () => { switchView('deck'); initDeck(); };
  }
}

async function initDeck() {
  if (!currentTrainer) {
    const t = await initTrainerSession();
    if (!t) return;
  }

  if (!currentTrainer.hasActiveSubscription) {
    showPaywall();
    bindPaywall();
    return;
  }

  hidePaywall();
  if (!deckInitialized) {
    bindDeckForms();
    deckInitialized = true;
  }
  await Promise.all([loadGroups(), loadWorkouts()]);
  await fillGroupSelect();
  resetExercises();
  bindTelegramPanel();
}

function showPaywall() {
  $('#deckPaywall')?.classList.remove('hidden');
  $('#deckDashboard')?.classList.add('hidden');
}

function hidePaywall() {
  $('#deckPaywall')?.classList.add('hidden');
  $('#deckDashboard')?.classList.remove('hidden');
}

function bindPaywall() {
  const btn = $('#buyDeckBtn');
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', async () => {
    const { trainer } = await authApi.activateSubscription();
    currentTrainer = trainer;
    renderUser(trainer);
    hidePaywall();
    if (!deckInitialized) {
      bindDeckForms();
      deckInitialized = true;
    }
    await Promise.all([loadGroups(), loadWorkouts()]);
    await fillGroupSelect();
    resetExercises();
    bindTelegramPanel();
  });
}

async function loadGroups() {
  const { groups } = await groupsApi.list();
  const list = $('#groupsList');
  if (!list) return;

  if (!groups.length) {
    list.innerHTML = '<p class="dash-empty">Пока нет групп. Создайте первую.</p>';
    return;
  }

  list.innerHTML = groups.map((g) => `
    <article class="dash-card">
      <div>
        <h3>${escapeHtml(g.name)}</h3>
        <p>${escapeHtml(g.schedule || 'Расписание не задано')}</p>
        <span class="dash-meta">Клиентов: ${g._count.members ?? 0} · Тренировок: ${g._count.workouts}</span>
        <span class="dash-meta dash-meta--code">Код Telegram: ${escapeHtml(g.inviteCode || '—')}</span>
      </div>
      <button class="dash-delete" data-group="${g.id}" type="button">×</button>
    </article>
  `).join('');

  list.querySelectorAll('[data-group]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await groupsApi.remove(btn.dataset.group);
      await loadGroups();
      await loadWorkouts();
      await fillGroupSelect();
    });
  });
}

async function loadWorkouts() {
  const { workouts } = await workoutsApi.list();
  const list = $('#workoutsList');
  if (!list) return;

  if (!workouts.length) {
    list.innerHTML = '<p class="dash-empty">Пока нет тренировок.</p>';
    return;
  }

  list.innerHTML = workouts.map((w) => `
    <article class="dash-card">
      <div>
        <h3>${escapeHtml(w.title)}</h3>
        <p>${w.group ? escapeHtml(w.group.name) : 'Без группы'} · ${w.exercises.length} упр.</p>
      </div>
      <button class="dash-delete" data-workout="${w.id}" type="button">×</button>
    </article>
  `).join('');

  list.querySelectorAll('[data-workout]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await workoutsApi.remove(btn.dataset.workout);
      await loadWorkouts();
    });
  });
}

async function fillGroupSelect() {
  const select = $('#workoutGroup');
  if (!select) return;
  const { groups } = await groupsApi.list();
  select.innerHTML = '<option value="">Без группы</option>' +
    groups.map((g) => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');
}

function bindDeckForms() {
  $('#groupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await groupsApi.create({
      name: fd.get('name'),
      schedule: fd.get('schedule') || undefined,
      maxMembers: fd.get('maxMembers') ? Number(fd.get('maxMembers')) : undefined,
    });
    e.target.reset();
    await loadGroups();
    await fillGroupSelect();
  });

  $('#workoutForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const exercises = $$('.exercise-row').map((row, i) => ({
      name: row.querySelector('[name="exName"]').value,
      sets: Number(row.querySelector('[name="exSets"]').value),
      reps: row.querySelector('[name="exReps"]').value,
      restSec: Number(row.querySelector('[name="exRest"]').value) || undefined,
      sortOrder: i,
    }));

    await workoutsApi.create({
      title: fd.get('title'),
      groupId: fd.get('groupId') || null,
      exercises,
    });
    e.target.reset();
    resetExercises();
    await loadWorkouts();
  });

  $('#addExercise')?.addEventListener('click', addExerciseRow);
}

function resetExercises() {
  const box = $('#exercisesBox');
  if (!box) return;
  box.innerHTML = '';
  addExerciseRow();
}

function addExerciseRow() {
  const box = $('#exercisesBox');
  const row = document.createElement('div');
  row.className = 'exercise-row form-row';
  row.innerHTML = `
    <div class="form-group"><input name="exName" placeholder="Упражнение" required></div>
    <div class="form-group"><input name="exSets" type="number" placeholder="Подходы" min="1" required></div>
    <div class="form-group"><input name="exReps" placeholder="Повторения" required></div>
    <div class="form-group"><input name="exRest" type="number" placeholder="Отдых, сек" min="0"></div>
  `;
  box?.appendChild(row);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function bindTelegramPanel() {
  const btn = $('#tgLinkBtn');
  const box = $('#tgLinkBox');
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = '1';

  try {
    const { linked, account } = await telegramApi.status();
    if (linked && box) {
      box.innerHTML = `<p class="dash-tg-ok">✅ Telegram привязан${account?.username ? ` (@${escapeHtml(account.username)})` : ''}</p>`;
      btn.classList.add('hidden');
      return;
    }
  } catch { /* ignore */ }

  btn.addEventListener('click', async () => {
    try {
      const { code, botHint } = await telegramApi.createLinkCode();
      if (box) {
        box.innerHTML = `
          <p class="dash-tg-code">Код: <strong>${code}</strong></p>
          <p class="dash-tg-hint">${escapeHtml(botHint)}</p>
          <p class="dash-tg-hint">Код действует 15 минут</p>
        `;
      }
    } catch (err) {
      alert(err.data?.error || 'Не удалось получить код');
    }
  });
}
