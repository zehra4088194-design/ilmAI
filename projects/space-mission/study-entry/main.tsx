import { createRoot } from 'react-dom/client';
import { ApsisSim } from '../src/components/apsis-sim';
import './styles.css';

// Reuse the simulation directly, not the original preview platform auth or database.
createRoot(document.getElementById('root')!).render(<ApsisSim />);
