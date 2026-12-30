import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { LabBuddy } from '@/components/mascot/LabBuddy';
import { Button } from '@/components/ui/Button';
import { LabWorkspace } from '@/components/workspace/LabWorkspace';
import { LAB_PAGE_COPY } from '@/content/copy';
import { getLabSummary } from '@/data/syllabusIndex';
import { loadLabWithCatalog, type LabWithCatalog } from '@/data/syllabusLoader';
import NotFoundPage from './NotFoundPage';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; entry: LabWithCatalog }
  | { status: 'error' };

/**
 * Loads only the subject catalog that owns this lab (dynamic import chunk) and mounts the
 * Universal Lab Workspace. The compact index answers "does this lab exist?" synchronously.
 */
function LabLoader({ labId }: { labId: string }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    loadLabWithCatalog(labId)
      .then((entry) => {
        if (cancelled) return;
        setState(entry ? { status: 'ready', entry } : { status: 'error' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [labId, attempt]);

  if (state.status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="comic-card-soft flex items-center gap-4 p-5 sm:p-6"
      >
        <LabBuddy mood="idle" size={76} />
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-ink">{LAB_PAGE_COPY.loading}</p>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-ink-2">
            {LAB_PAGE_COPY.loadingHint}
          </p>
        </div>
        <RefreshCw className="ms-auto hidden h-5 w-5 shrink-0 animate-spin text-accent-text sm:block" aria-hidden="true" />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div
        role="alert"
        className="comic-card mx-auto flex max-w-[60ch] flex-col items-center gap-3 px-5 py-8 text-center sm:px-8"
      >
        <LabBuddy mood="wrong" size={104} animate={false} />
        <TriangleAlert className="h-5 w-5 text-alert-text" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-ink">{LAB_PAGE_COPY.errorTitle}</h1>
        <p className="max-w-[52ch] text-sm font-semibold leading-relaxed text-ink-2">
          {LAB_PAGE_COPY.errorText}
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            setState({ status: 'loading' });
            setAttempt((value) => value + 1);
          }}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {LAB_PAGE_COPY.retry}
        </Button>
      </div>
    );
  }

  // Keyed by lab ID inside LabLoader (which itself is keyed by lab ID) so workspace state resets per lab.
  return <LabWorkspace key={state.entry.lab.id} lab={state.entry.lab} catalog={state.entry.catalog} />;
}

export default function LabPage() {
  const { labId } = useParams();
  const summary = getLabSummary(labId);
  if (!summary) return <NotFoundPage variant="lab" />;
  return <LabLoader key={summary.id} labId={summary.id} />;
}
