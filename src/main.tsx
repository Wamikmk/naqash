import { render } from 'preact';
import { App } from './app/App';
import './styles.css';

render(<App />, document.getElementById('app')!);

// M10: offline play. The service worker is written at build time (vite.config.ts), so only
// register it in a real build; dev and tests never see it.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // No offline copy this time; the game still works online.
    });
  });
}
