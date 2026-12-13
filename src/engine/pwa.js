// Registro del service worker y aviso de nueva versión.
import { registerSW } from 'virtual:pwa-register';

export function setupPWA() {
  if (!('serviceWorker' in navigator)) return;
  const toast = document.getElementById('update-toast');
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      toast.classList.remove('hidden');
    },
    onRegisteredSW(url, reg) {
      // busca versiones nuevas cada 30 min mientras se juega
      if (reg) setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    },
  });
  document.getElementById('btn-update').addEventListener('click', () => updateSW(true));
}
