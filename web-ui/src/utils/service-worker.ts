/** Registers the offline service worker in production builds only (dev servers must never be cached). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is an enhancement: a failed registration must never break the app.
    });
  });
}
