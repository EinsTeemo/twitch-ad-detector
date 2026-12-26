(() => {
  const define = (prop, value) =>
    Object.defineProperty(Document.prototype, prop, { get: () => value, configurable: true });

  define('hidden', false);
  define('visibilityState', 'visible');
  define('webkitHidden', false);
  define('webkitVisibilityState', 'visible');

  const block = e => e.stopImmediatePropagation();
  window.addEventListener('visibilitychange', block, true);
  document.addEventListener('visibilitychange', block, true);
  document.addEventListener('webkitvisibilitychange', block, true);
  window.addEventListener('blur', block, true);
})();
