try {
  document.documentElement.dataset.theme = localStorage.getItem('bao-theme') || 'dark'
} catch {}
