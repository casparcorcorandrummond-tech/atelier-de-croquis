import { createRoot } from 'react-dom/client';
import '@fontsource-variable/source-serif-4'; import '@fontsource-variable/public-sans';
import './ui/style.css';
import { App } from './ui/App';
createRoot(document.getElementById('root')!).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register(new URL('sw.js', new URL(import.meta.env.BASE_URL, location.href)).href).catch(() => {}));
