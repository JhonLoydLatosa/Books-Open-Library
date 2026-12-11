import { api } from './api.js';
import { fieldErrors } from './ui.js';

function setMessage(message, isError = false) {
  const notice = document.getElementById('account-message');
  notice.textContent = message;
  notice.style.borderColor = isError ? '#d7a7a7' : '#ead9a8';
  notice.style.background = isError ? '#fff1f1' : '#fff8e6';
  notice.style.color = isError ? '#843e3e' : '#695628';
}

function completeLogin(user) {
  window.location.assign('/app.html#/dashboard');
}

document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'Hide' : 'Show';
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
});

api.me().then(() => { if (loginForm || signupForm) window.location.assign('/app.html#/dashboard'); }).catch(() => {});

const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(loginForm));
    const button = loginForm.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const user = await api.login(data);
      completeLogin(user);
    } catch (error) {
      fieldErrors(loginForm, error.details);
      setMessage(error.message, true);
      button.disabled = false;
    }
  });
}

const signupForm = document.getElementById('signup-form');
if (signupForm) {
  signupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(signupForm));
    const button = signupForm.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const user = await api.register(data);
      completeLogin(user);
    } catch (error) {
      fieldErrors(signupForm, error.details);
      setMessage(error.message, true);
      button.disabled = false;
    }
  });
}
