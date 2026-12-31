import {registerInstall} from './install';
import { createRoot } from 'react-dom/client';
import '@fontsource/mali/thai-500.css';
import '@fontsource/mali/latin-500.css';
import '@fontsource/mali/thai-700.css';
import '@fontsource/mali/latin-700.css';
import '@fontsource/sarabun/thai-400.css';
import '@fontsource/sarabun/latin-400.css';
import '@fontsource/sarabun/thai-600.css';
import '@fontsource/sarabun/latin-600.css';
import App from './App';
import { StoreProvider } from './store';
import '@fontsource/prompt/thai-500.css';
import '@fontsource/prompt/latin-500.css';
import '@fontsource/prompt/thai-600.css';
import '@fontsource/prompt/latin-600.css';
import '@fontsource/prompt/thai-700.css';
import '@fontsource/prompt/latin-700.css';
import './styles.css';
import './modern.css';
import './look3d.css';
import './xmas.css';
import './reading.css';
import './lodge.css';
import './study-room.css';
import './stacks.css';
import './trail.css';
import './course-stages.css';
import './practice-notes.css';
import './denali-ui.css';
import './camp.css';
import './camp-library.css';
import './camp-course.css';
import './camp-tools.css';
import './access.css';

document.documentElement.dataset.look = '3d';

// GitHub Pages cannot send frame-blocking headers, so a page that finds itself inside another site's frame refuses to run
// (stops clickjacking: another site overlaying invisible buttons on this one).
const framed = (() => { try { return window.top !== window.self; } catch { return true; } })();
if (framed) document.getElementById('root')!.textContent = 'Early Bird เปิดได้จากเว็บของตัวเองเท่านั้น';
else {
  registerInstall();
  createRoot(document.getElementById('root')!).render(<StoreProvider><App /></StoreProvider>);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
    .then((r) => document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }))
    .catch(() => {}));
}
