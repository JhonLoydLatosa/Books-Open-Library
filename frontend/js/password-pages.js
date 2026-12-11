import { api } from './api.js';
import { fieldErrors } from './ui.js';

const forgot = document.getElementById('forgot-form');
if (forgot) forgot.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = forgot.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api.forgotPassword(new FormData(forgot).get('email'));
    document.getElementById('account-message').textContent = 'If that email is registered, a reset link has been sent.';
  } catch (error) {
    fieldErrors(forgot, error.details);
    document.getElementById('account-message').textContent = error.message;
  } finally { button.disabled = false; }
});

document.querySelectorAll('[data-toggle-password]').forEach((button) => button.addEventListener('click', () => {
  const input = button.parentElement.querySelector('input');
  input.type = input.type === 'password' ? 'text' : 'password';
  button.textContent = input.type === 'password' ? 'Show' : 'Hide';
}));

const reset = document.getElementById('reset-form');
if (reset) reset.addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = new URL(location.href).searchParams.get('token');
  const password = new FormData(reset).get('password');
  const button = reset.querySelector('[type=submit]');
  button.disabled = true;
  try {
    await api.resetPassword(token, password);
    document.getElementById('account-message').textContent = 'Password reset successfully. Redirecting to login…';
    setTimeout(() => location.assign('/login.html'), 1200);
  } catch (error) {
    fieldErrors(reset, error.details);
    document.getElementById('account-message').textContent = error.message;
    button.disabled = false;
  }
});
