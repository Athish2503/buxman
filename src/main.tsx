import { createRoot } from 'react-dom/client'
import { defineCustomElements } from '@ionic/pwa-elements/loader';
import App from './App.tsx'
import './index.css'

// Sync native Android WindowInsets into CSS custom properties so headers & toasts
// dynamically clear the status bar / notch / navigation bar on every device.
function syncNativeSafeAreaInsets() {
  try {
    const bridge = (window as any).NativeBridge;
    if (bridge && typeof bridge.getSafeAreaInsets === 'function') {
      const raw = bridge.getSafeAreaInsets();
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const root = document.documentElement;
      if (parsed && typeof parsed.top === 'number') {
        root.style.setProperty('--native-safe-area-top', `${parsed.top}px`);
      }
      if (parsed && typeof parsed.bottom === 'number') {
        root.style.setProperty('--native-safe-area-bottom', `${parsed.bottom}px`);
      }
      if (parsed && typeof parsed.left === 'number') {
        root.style.setProperty('--native-safe-area-left', `${parsed.left}px`);
      }
      if (parsed && typeof parsed.right === 'number') {
        root.style.setProperty('--native-safe-area-right', `${parsed.right}px`);
      }
    }
  } catch {
    // Ignore when running in standard browser
  }
}

syncNativeSafeAreaInsets();
window.addEventListener('resize', syncNativeSafeAreaInsets);
window.addEventListener('orientationchange', syncNativeSafeAreaInsets);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncNativeSafeAreaInsets();
});

// Initialize Capacitor PWA elements
defineCustomElements(window);

createRoot(document.getElementById("root")!).render(<App />);
