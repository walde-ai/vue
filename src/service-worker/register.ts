export async function registerServiceWorker(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    console.warn('Service workers are not supported in this environment. Walde caching will be disabled.');
    return;
  }

  try {
    await navigator.serviceWorker.register('/walde-sw.js');
  } catch (registrationError) {
    console.warn('Failed to register Walde service worker:', registrationError);
  }
}
