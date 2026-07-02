export function clearFieldErrors(form) {
  form.querySelectorAll('.form-error').forEach((el) => el.remove());
  form.querySelectorAll('.form-input.error, .form-select.error').forEach((el) => el.classList.remove('error'));
}

export function showFieldError(input, message) {
  input.classList.add('error');
  const err = document.createElement('div');
  err.className = 'form-error';
  err.textContent = message;
  input.parentElement.appendChild(err);
}

export function showFormError(form, message) {
  let alert = form.querySelector('.alert-danger');
  if (!alert) {
    alert = document.createElement('div');
    alert.className = 'alert alert-danger';
    form.prepend(alert);
  }
  alert.textContent = message;
}

export function clearFormError(form) {
  form.querySelector('.alert-danger')?.remove();
}
