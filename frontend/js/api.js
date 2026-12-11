const BASE = '/api';

export class RequestError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new RequestError('Cannot reach the cahier. server. Is it running?', 0);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new RequestError(payload?.error?.message || 'The request failed.', response.status, payload?.error?.details);
  }
  return payload.data;
}

const query = (params = {}) => {
  const entries = Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null);
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (account) => request('/auth/register', { method: 'POST', body: account }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, password) => request('/auth/reset-password', { method: 'POST', body: { token, password } }),
  searchHistory: () => request('/search-history'),
  clearSearchHistory: () => request('/search-history', { method: 'DELETE' }),
  books: (params) => request(`/books${query(params)}`),
  book: (id) => request(`/books/${id}`),
  createBook: (book) => request('/books', { method: 'POST', body: book }),
  updateBook: (id, changes) => request(`/books/${id}`, { method: 'PUT', body: changes }),
  deleteBook: (id) => request(`/books/${id}`, { method: 'DELETE' }),
  search: (params, signal) => request(`/openlibrary/search${query(params)}`, { signal }),
  work: (id) => request(`/openlibrary/book/${id}`),
  edition: (id) => request(`/openlibrary/edition/${id}`),
  favorites: (params) => request(`/favorites${query(params)}`),
  setFavorite: (id, on) => request(`/favorites/${id}`, { method: on ? 'POST' : 'DELETE' }),
  categories: () => request('/categories'),
  categoryBooks: (id, params) => request(`/categories/${id}/books${query(params)}`),
  stats: () => request('/dashboard/stats'),
  activity: (limit) => request(`/dashboard/recent-activity${query({ limit })}`),
  logReading: () => request('/dashboard/reading-log', { method: 'POST' }),
  profile: () => request('/users/profile'),
  saveProfile: (profile) => request('/users/profile', { method: 'PUT', body: profile }),
  settings: () => request('/settings'),
  saveSettings: (settings) => request('/settings', { method: 'PUT', body: settings }),
};

