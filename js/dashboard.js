import { authApi, groupsApi, workoutsApi, getToken, setToken, clearToken } from './api.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

async function init() {
  if (!getToken()) {
    window.location.href = '/index.html#register';
    return;
  }

  try {
    const { trainer } = await authApi.me();
    renderUser(trainer);

    if (!trainer.hasActiveSubscription) {
      showPaywall();
      return;
    }

    hidePaywall();
    await Promise.all([loadGroups(), loadWorkouts()]);
    bindForms();
  } catch {
    clearToken();
    window.location.href = '/index.html#register';
  }
}

function renderUser(trainer) {
  const el = $('#trainerName');
  if (el) el.textContent = `${trainer.firstName} ${trainer.lastName ?? ''}`.trim();
  const badge = $('#subBadge');
  if (badge) {
    badge.textContent = trainer.hasActiveSubscription ? 'Pro активен' : 'Тариф не подключён';
    badge.classList.toggle('badge--inactive', !trainer.hasActiveSubscription);
  }
}

function showPaywall() {
  $('#paywall')?.classList.remove('hidden');
  $('#dashboard')?.classList.add('hidden');
}

function hidePaywall() {
  $('#paywall')?.classList.add('hidden');
  $('#dashboard')?.classList.remove('hidden');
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
        <span class="dash-meta">Тренировок: ${g._count.workouts}</span>
      </div>
      <button class="dash-delete" data-group="${g.id}" type="button">×</button>
    </article>
  `).join('');

  list.querySelectorAll('[data-group]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await groupsApi.remove(btn.dataset.group);
      await loadGroups();
      await loadWorkouts();
      fillGroupSelect();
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

function bindForms() {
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
  $('#activateBtn')?.addEventListener('click', async () => {
    const { trainer } = await authApi.activateSubscription();
    renderUser(trainer);
    hidePaywall();
    await Promise.all([loadGroups(), loadWorkouts()]);
    bindForms();
    await fillGroupSelect();
  });

  $('#logoutBtn')?.addEventListener('click', () => {
    clearToken();
    window.location.href = '/index.html';
  });

  fillGroupSelect();
  resetExercises();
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
  box.appendChild(row);
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

document.addEventListener('DOMContentLoaded', init);
