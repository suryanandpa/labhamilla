import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { WORKSPACE_COPY } from '@/content/copy';
import type { LabDefinition, ObservationRecord, SubjectCatalog } from '@/types';
import { RecordSheet } from './RecordSheet';

const COPY = WORKSPACE_COPY.record;

/**
 * Record Sheet tab: on-screen practical record + a body-level print portal.
 * body.has-print-sheet tells print.css to swap #root for the clean portal sheet.
 */
export function RecordPanel({
  lab,
  catalog,
  sessionReadings = [],
}: {
  lab: LabDefinition;
  catalog: SubjectCatalog;
  sessionReadings?: readonly ObservationRecord[];
}) {
  useEffect(() => {
    document.body.classList.add('has-print-sheet');
    return () => {
      document.body.classList.remove('has-print-sheet');
    };
  }, []);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <section
        className="flex flex-wrap items-start justify-between gap-4"
        aria-labelledby="record-heading"
      >
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="record-heading" className="font-display text-xl font-bold text-ink">
            {COPY.heading}
          </h2>
          <p className="mt-1.5 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
            {COPY.note}
          </p>
          <p
            id="record-print-hint"
            className="mt-2 max-w-[68ch] text-xs font-semibold leading-relaxed text-ink-3"
          >
            {COPY.printHint}
          </p>
        </div>
        <Button
          onClick={() => window.print()}
          aria-describedby="record-print-hint"
          className="shrink-0"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          {COPY.printButton}
        </Button>
      </section>

      {/* Warm-neutral frame around the black-on-white A4 sheet preview */}
      <div className="scrollbar-thin min-w-0 overflow-x-auto rounded-card border-[2.5px] border-rim bg-subtle p-2 shadow-[0_4px_0_var(--shadow-ink)] sm:p-4">
        <RecordSheet lab={lab} catalog={catalog} sessionReadings={sessionReadings} variant="screen" />
      </div>

      {createPortal(
        <div className="print-only" aria-hidden="true">
          <RecordSheet lab={lab} catalog={catalog} sessionReadings={sessionReadings} variant="print" />
        </div>,
        document.body,
      )}
    </div>
  );
}
