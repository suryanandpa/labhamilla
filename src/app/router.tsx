import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { COMMON_COPY } from '@/content/copy';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';

// Subject, Lab and About screens are split into lazy chunks (TASK-001 Section F).
const SubjectPage = lazy(() => import('@/pages/SubjectPage'));
const LabPage = lazy(() => import('@/pages/LabPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-2 py-20 text-center"
    >
      <LabBuddy mood="idle" size={88} />
      <p className="font-display text-sm font-semibold text-ink-2">{COMMON_COPY.loading}</p>
    </div>
  );
}

/** Hash-routed page table rendered inside the app shell. */
export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/subject/:subjectId" element={<SubjectPage />} />
        <Route path="/lab/:labId" element={<LabPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
