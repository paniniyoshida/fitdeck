function getApiBase() {
  const { protocol, hostname, port } = window.location;
  // API работает на Fastify (:3000). Статика на :8080 не принимает POST.
  if (port === '3000' || port === '') {
    return '/api';
  }
  return `${protocol}//${hostname}:3000/api`;
}

const API = getApiBase();

function getToken() {
  return localStorage.getItem('fitcoach_token');
}

function setToken(token) {
  localStorage.setItem('fitcoach_token', token);
}

function clearToken() {
  localStorage.removeItem('fitcoach_token');
}

async function api(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || 'Ошибка запроса');
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  register: (body) => api('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => api('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => api('/auth/me'),
  activateSubscription: () => api('/auth/subscription/activate', { method: 'POST', body: '{}' }),
};

export const groupsApi = {
  list: () => api('/groups'),
  create: (body) => api('/groups', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id) => api(`/groups/${id}`, { method: 'DELETE' }),
};

export const workoutsApi = {
  list: () => api('/workouts'),
  create: (body) => api('/workouts', { method: 'POST', body: JSON.stringify(body) }),
  remove: (id) => api(`/workouts/${id}`, { method: 'DELETE' }),
};

export const telegramApi = {
  createLinkCode: () => api('/telegram/link-code', { method: 'POST', body: '{}' }),
  status: () => api('/telegram/status'),
};

export { getToken, setToken, clearToken };
