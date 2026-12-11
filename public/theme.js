const root = document.documentElement;
const themeButton = document.querySelector('#themeToggle');
const savedTheme = localStorage.getItem('peopleos-theme');

function applyTheme(theme) {
  root.dataset.theme = theme;
  if (!themeButton) return;
  themeButton.textContent = theme === 'dark' ? '☀' : '☾';
  themeButton.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  themeButton.title = `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`;
}

applyTheme(savedTheme || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeButton?.addEventListener('click', () => {
  const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('peopleos-theme', nextTheme);
  applyTheme(nextTheme);
});
