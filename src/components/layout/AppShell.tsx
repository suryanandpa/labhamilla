import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { COMMON_COPY, FOOTER_COPY } from '@/content/copy';
import { useOnlineStatus } from '@/utils/useOnlineStatus';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';
import { TopHeader } from './TopHeader';

export function AppFooter() {
  return (
    <footer className="mt-4 flex flex-col gap-2.5 border-t-2 border-line-strong py-6 text-xs leading-relaxed text-ink-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <BrandLogo className="h-7 w-7" />
            {COMMON_COPY.brandName}
          </span>
          <span>{FOOTER_COPY.license}</span>
          <span>{FOOTER_COPY.note}</span>
        </p>
        <Link
          to="/about"
          className="inline-flex min-h-11 w-fit shrink-0 items-center font-display text-[13px] font-semibold text-accent-text underline decoration-2 underline-offset-4 hover:text-accent-deep"
        >
          {FOOTER_COPY.about}
        </Link>
      </div>
      <p className="max-w-[86ch] text-ink-3">{FOOTER_COPY.disclaimer}</p>
    </footer>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const online = useOnlineStatus();

  return (
    <div className="app-canvas">
      <a
        href="#main-content"
        className="sr-only-focusable fixed left-4 top-3 z-50 rounded-btn border-[2.5px] border-rim bg-accent px-4 py-2 font-display text-sm font-semibold text-[color:var(--accent-on)] shadow-[0_4px_0_var(--shadow-ink)]"
      >
        {COMMON_COPY.skipToContent}
      </a>
      <TopHeader online={online} />
      <div className="page-container flex w-full flex-1 flex-col">
        <OfflineBanner show={!online} />
        <div className="flex w-full flex-1 flex-col pb-24 pt-5 sm:pt-6 md:pb-6">
          <main id="main-content" tabIndex={-1} className="flex-1 pb-10 outline-none">
            {children}
          </main>
          <AppFooter />
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
