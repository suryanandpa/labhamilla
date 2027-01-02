import { useEffect } from 'react';
import { HashRouter, matchPath, useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from './ErrorBoundary';
import { AppRoutes } from './router';

// Keep in sync with AppRoutes; HashRouter never updates window.location.pathname.
const ANALYTICS_ROUTES = [
  ['/', '/'],
  ['/subject/:subjectId', '/subject/[subjectId]'],
  ['/lab/:labId', '/lab/[labId]'],
  ['/about', '/about'],
] as const;

/** Resets scroll position on route changes (hash routing keeps the same document). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Reports hash-routed page views to Vercel Web Analytics using [param] route patterns. */
export function RouteAnalytics() {
  const { pathname } = useLocation();
  // Vercel only serves /_vercel/insights on *.vercel.app; custom domains can be added here if configured later.
  if (
    typeof window === 'undefined' ||
    !window.location.hostname.endsWith('.vercel.app') ||
    !navigator.onLine
  ) {
    return null;
  }
  const route =
    ANALYTICS_ROUTES.find(([pattern]) => matchPath({ path: pattern, end: true }, pathname))?.[1] ??
    '/404';
  return <Analytics route={route} path={pathname} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ScrollToTop />
        <RouteAnalytics />
        <AppShell>
          <AppRoutes />
        </AppShell>
      </HashRouter>
    </ErrorBoundary>
  );
}
