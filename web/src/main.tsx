import { createRoot } from 'react-dom/client';
import './base.css';
import './charts.css';
import { App } from './app.tsx';
import { startApp } from './lib/install.ts';
createRoot(document.getElementById('root')!).render(<App />);
startApp();
