import { api } from './api.js';
import { state, toast, fieldErrors, busy, showError } from './ui.js';
import { renderAvatar } from './navigation.js';

const announce = () => window.dispatchEvent(new Event('cahier:preferences'));

/** Shrink the chosen photo to a 256px square before saving it. */
async function resize(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export async function init(root) {
  const profileForm = root.querySelector('#profile-form');
  const forms = [root.querySelector('#appearance-form'), root.querySelector('#notification-form')];
  const preview = root.querySelector('#photo-preview');
  const container = root.firstElementChild;
  container.inert = true;

  try {
    [state.profile, state.settings] = await Promise.all([api.profile(), api.settings()]);
  } catch (error) {
    container.inert = false;
    return showError(container, error, () => window.dispatchEvent(new HashChangeEvent('hashchange')));
  }
  announce();

  container.inert = false;
  let photo = state.profile.profile_image;
  const showPhoto = () => renderAvatar(preview, { full_name: profileForm.elements.full_name.value, profile_image: photo });
  profileForm.elements.full_name.value = state.profile.full_name;
  profileForm.elements.email.value = state.profile.email;
  showPhoto();

  for (const form of forms) {
    for (const field of form.querySelectorAll('[name]')) {
      if (field.type === 'checkbox') field.checked = state.settings[field.name];
      else field.value = state.settings[field.name];
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const values = {};
      for (const field of form.querySelectorAll('[name]')) {
        values[field.name] = field.type === 'checkbox' ? field.checked : field.value;
      }
      busy(form.querySelector('[type=submit]'), async () => {
        state.settings = await api.saveSettings(values);
        announce();
        toast('Settings saved.');
      });
    });
  }

  root.querySelector('#photo-input').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      photo = await resize(file);
      showPhoto();
      toast('Photo ready. Select "Save profile" to keep it.');
    } catch {
      toast('That file could not be read as an image.', 'error');
    }
  });
  root.querySelector('#photo-remove').addEventListener('click', () => {
    photo = null;
    root.querySelector('#photo-input').value = '';
    showPhoto();
    toast('Photo removed. Select "Save profile" to keep the change.');
  });

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = profileForm.querySelector('[type=submit]');
    button.disabled = true;
    fieldErrors(profileForm);
    try {
      state.profile = await api.saveProfile({
        full_name: profileForm.elements.full_name.value,
        email: profileForm.elements.email.value,
        profile_image: photo,
      });
      announce();
      toast('Profile saved.');
    } catch (error) {
      fieldErrors(profileForm, error.details);
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });
}
