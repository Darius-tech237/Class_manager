let container = null;

export function showToast(message, type = 'info', duration = 4000) {
  if (!container) container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

export function toastSuccess(msg) { showToast(msg, 'success'); }
export function toastError(msg) { showToast(msg, 'error'); }
export function toastInfo(msg) { showToast(msg, 'info'); }
