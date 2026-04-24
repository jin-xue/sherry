import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import Lanyard from './Lanyard.jsx';

const rootEl = document.getElementById('about-lanyard-root');
if (rootEl) {
  createRoot(rootEl).render(
    <Suspense fallback={<div className="about-lanyard-loading">Loading</div>}>
      <Lanyard />
    </Suspense>
  );
}
