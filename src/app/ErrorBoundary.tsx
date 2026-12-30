import { Component, type ReactNode } from 'react';
import { House, RotateCcw, TriangleAlert } from 'lucide-react';
import { useRoast } from '@/app/AppProviders';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { Button, buttonClasses } from '@/components/ui/Button';
import { COMMON_COPY, ERROR_COPY } from '@/content/copy';

function ErrorFallback({ detail }: { detail: string }) {
  const { roast } = useRoast();
  return (
    <div className="app-canvas">
      <main className="page-container flex min-h-dvh flex-col items-center justify-center gap-4 py-12 text-center">
        <LabBuddy mood="shocked" size={104} animate={false} />
        <div className="max-w-lg space-y-2">
          <h1 className="font-display text-[1.9rem] font-bold leading-tight text-ink">
            {ERROR_COPY.title}
          </h1>
          <p className="text-[15px] leading-relaxed text-ink-2">{ERROR_COPY.message}</p>
          <p className="text-sm font-semibold leading-relaxed text-ink">{roast.errorScreen}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button onClick={() => window.location.reload()}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {COMMON_COPY.reloadApp}
          </Button>
          <a href="#/" className={buttonClasses({ variant: 'secondary' })}>
            <House className="h-4 w-4" aria-hidden="true" />
            {ERROR_COPY.home}
          </a>
        </div>
        {detail ? (
          <details className="comic-card w-full max-w-lg px-4 py-3 text-left">
            <summary className="inline-flex cursor-pointer items-center gap-2 font-display text-sm font-semibold text-ink">
              <TriangleAlert className="h-4 w-4 text-alert-text" aria-hidden="true" />
              {ERROR_COPY.detail}
            </summary>
            <p className="mono-num mt-2 break-words text-xs text-ink-2">{detail}</p>
          </details>
        ) : null}
      </main>
    </div>
  );
}

interface ErrorBoundaryState {
  message: string | null;
}

/** Catches unexpected render errors and offers recovery actions. */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { message: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { message: error instanceof Error ? error.message : 'Unexpected error' };
  }

  render() {
    if (this.state.message !== null) {
      return <ErrorFallback detail={this.state.message} />;
    }
    return this.props.children;
  }
}
