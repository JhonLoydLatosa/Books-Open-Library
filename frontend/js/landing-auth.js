import { api } from './api.js';

const link = document.getElementById('explore-library');
api.me().then(() => {
  if (link) link.href = '/app.html#/dashboard';
}).catch(() => {});
