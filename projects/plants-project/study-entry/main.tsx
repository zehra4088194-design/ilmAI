import { createRoot } from 'react-dom/client';
import { LifeZoomApp } from '../src/features/life-zoom';
import './styles.css';

const query = new URLSearchParams(window.location.search);
createRoot(document.getElementById('root')!).render(
  <LifeZoomApp initialLevel={query.get('level') ?? (query.has('node') ? null : 'L02')} initialNode={query.get('node')} />,
);
