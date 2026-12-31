import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChartLine,
  ClipboardList,
  ListChecks,
  Plus,
  Sigma,
  Table2,
  Trash2,
} from 'lucide-react';
import { computeColumnStats, type RangeStatus } from '@/apparatus/shared/observationModel';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { WORKSPACE_COPY } from '@/content/copy';
import type {
  LabDefinition,
  ObservationColumnSchema,
  ObservationRecord,
  ReadingValue,
} from '@/types';
import { cn } from '@/utils/cn';

const SAMPLE_ROWS = [1, 2, 3] as const;
const COPY = WORKSPACE_COPY.observations;

function formatTypeLabel(inputType: ObservationColumnSchema['inputType']): string {
  switch (inputType) {
    case 'integer':
      return COPY.typeInteger;
    case 'text':
      return COPY.typeText;
    case 'decimal':
    case 'number':
      return COPY.typeDecimal;
  }
}

export interface ObservationsPanelProps {
  lab: LabDefinition;
  /** True when a live apparatus module is attached to this lab. */
  isLive?: boolean;
  /** Live readings pushed from the bench (empty for Coming Soon Bench labs). */
  sessionReadings?: readonly ObservationRecord[];
  /** Optional range status flags keyed by readingId -> columnKey. */
  rangeFlagsById?: Readonly<Record<string, Readonly<Record<string, RangeStatus>>>>;
  onAddReading?: (values: Record<string, ReadingValue>) => void;
  onDeleteReading?: (readingId: string) => void;
  onClearReadings?: () => void;
  onJumpToBench?: () => void;
}

/**
 * Observations & Graph tab: keeps the exact blank preview table for Coming Soon Bench labs,
 * and switches to live rows (add / delete / clear, range flags, per-column count & mean)
 * whenever an apparatus is live or readings exist.
 */
export function ObservationsPanel({
  lab,
  isLive = false,
  sessionReadings = [],
  rangeFlagsById,
  onAddReading,
  onDeleteReading,
  onClearReadings,
  onJumpToBench,
}: ObservationsPanelProps) {
  const schema = lab.observationSchema;
  const graph = lab.graphSchema;
  const hasLiveRows = sessionReadings.length > 0;
  const showLiveTable = isLive || hasLiveRows;
  const tableMinWidth = Math.max(600, 170 + schema.length * 160 + (hasLiveRows && onDeleteReading ? 64 : 0));

  const [confirmClear, setConfirmClear] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});

  const numericColumns = schema.filter((col) => col.inputType !== 'text');
  const columnStats = numericColumns.map((col) => ({
    column: col,
    stats: computeColumnStats(sessionReadings, col.key),
  }));

  const handleDraftSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!onAddReading || schema.length === 0) return;
    const values: Record<string, ReadingValue> = {};
    let hasAny = false;
    for (const col of schema) {
      const raw = (draft[col.key] ?? '').trim();
      if (raw.length > 0) hasAny = true;
      values[col.key] = raw;
    }
    if (!hasAny) return;
    onAddReading(values);
    setDraft({});
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-7">
      <div className="flex min-w-0 flex-col gap-4">
        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="obs-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="obs-heading" className="font-display text-xl font-bold text-ink">
                {COPY.heading}
              </h2>
              <p className="mt-1.5 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
                {COPY.note}
              </p>
            </div>

            {schema.length > 0 ? (
              showLiveTable ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={hasLiveRows ? 'ok' : 'accent'} mono>
                    {sessionReadings.length}{' '}
                    {sessionReadings.length === 1 ? 'reading' : 'readings'}
                  </Badge>
                  {hasLiveRows && onClearReadings ? (
                    confirmClear ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            onClearReadings();
                            setConfirmClear(false);
                          }}
                        >
                          Confirm clear
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmClear(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmClear(true)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Clear rows
                      </Button>
                    )
                  ) : null}
                </div>
              ) : (
                <Badge tone="warn" className="max-w-full whitespace-normal text-left">
                  <ClipboardList className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{COPY.sampleBadge}</span>
                </Badge>
              )
            ) : null}
          </div>

          {schema.length === 0 ? (
            <EmptyState icon={Table2} title={COPY.emptyTitle} text={COPY.emptyText} />
          ) : isLive && !hasLiveRows ? (
            <div className="comic-card flex flex-col items-start gap-3 p-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-rim bg-accent-soft text-accent-text">
                  <Table2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-ink">
                    {COPY.emptyTitle}
                  </h3>
                  <p className="mt-1 max-w-[58ch] text-sm font-semibold leading-relaxed text-ink-2">
                    Head to the Lab Bench to record live readings. Each row lands here
                    automatically with count and mean calculations.
                  </p>
                </div>
              </div>
              {onJumpToBench ? (
                <Button variant="primary" size="sm" onClick={onJumpToBench}>
                  Go to Lab Bench
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="comic-card scrollbar-thin overflow-x-auto">
              <table
                className="w-full border-collapse text-left text-sm"
                style={{ minWidth: tableMinWidth + 'px' }}
              >
                <caption className="sr-only">{COPY.heading}</caption>
                <thead className="bg-subtle">
                  <tr>
                    <th
                      scope="col"
                      className="w-14 border-b-[2.5px] border-rim px-3.5 py-3 align-bottom"
                    >
                      <span className="micro-label">{COPY.serial}</span>
                    </th>
                    {schema.map((column) => (
                      <th
                        key={column.key}
                        scope="col"
                        className="border-b-[2.5px] border-rim px-3.5 py-3 align-top"
                      >
                        <span className="block font-display text-sm font-semibold leading-snug text-ink">
                          {column.label}
                        </span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                          <span
                            className={cn(
                              'mono-num rounded-full border-2 px-2 py-0.5 text-[11px] font-semibold leading-4',
                              column.unit
                                ? 'border-rim bg-accent-soft text-accent-text'
                                : 'border-line-strong bg-card text-ink-2',
                            )}
                          >
                            {column.unit ? column.unit : COPY.noUnit}
                          </span>
                          <span className="text-[11px] font-semibold leading-4 text-ink-2">
                            {formatTypeLabel(column.inputType)}
                          </span>
                          {typeof column.sigFigs === 'number' ? (
                            <span className="mono-num rounded-full border-2 border-line-strong bg-card px-2 py-0.5 text-[11px] font-semibold leading-4 text-ink-2">
                              {COPY.sigFigs(column.sigFigs)}
                            </span>
                          ) : null}
                          {typeof column.decimals === 'number' ? (
                            <span className="mono-num rounded-full border-2 border-line-strong bg-card px-2 py-0.5 text-[11px] font-semibold leading-4 text-ink-2">
                              {COPY.decimals(column.decimals)}
                            </span>
                          ) : null}
                        </span>
                      </th>
                    ))}
                    {hasLiveRows && onDeleteReading ? (
                      <th
                        scope="col"
                        className="w-16 border-b-[2.5px] border-rim px-2 py-3 align-bottom text-center"
                      >
                        <span className="sr-only">Actions</span>
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {hasLiveRows
                    ? sessionReadings.map((reading, index) => {
                        const rowFlags = rangeFlagsById?.[reading.id];
                        return (
                          <tr
                            key={reading.id}
                            className="border-b-2 border-line last:border-b-0"
                          >
                            <th
                              scope="row"
                              className="mono-num px-3.5 py-3 text-left text-xs font-semibold text-ink-3"
                            >
                              {index + 1}
                            </th>
                            {schema.map((column) => {
                              const raw = reading.values[column.key];
                              const display = raw === undefined || raw === '' ? '—' : String(raw);
                              const status = rowFlags?.[column.key] ?? 'ok';
                              return (
                                <td key={column.key} className="px-3.5 py-3 align-middle">
                                  <span className="mono-num text-sm font-bold text-ink">
                                    {display}
                                  </span>
                                  {status !== 'ok' ? (
                                    <Badge tone="bad" className="ms-2">
                                      {status === 'low'
                                        ? 'Low'
                                        : status === 'high'
                                          ? 'High'
                                          : 'Check'}
                                    </Badge>
                                  ) : null}
                                </td>
                              );
                            })}
                            {onDeleteReading ? (
                              <td className="px-2 py-2 text-center align-middle">
                                <button
                                  type="button"
                                  aria-label={'Delete reading ' + (index + 1)}
                                  title={'Delete reading ' + (index + 1)}
                                  onClick={() => onDeleteReading(reading.id)}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-btn border-2 border-transparent text-ink-2 transition-colors hover:border-rim hover:bg-subtle hover:text-alert-text"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </td>
                            ) : null}
                          </tr>
                        );
                      })
                    : SAMPLE_ROWS.map((row) => (
                        <tr key={row} className="border-b-2 border-line last:border-b-0">
                          <th
                            scope="row"
                            className="mono-num px-3.5 py-3 text-left text-xs font-semibold text-ink-3"
                          >
                            {row}
                          </th>
                          {schema.map((column) => (
                            <td key={column.key} className="px-3.5 py-3 align-middle">
                              <span
                                aria-hidden="true"
                                className="block h-7 rounded-[8px] border-2 border-dashed border-line-strong bg-canvas"
                              />
                              <span className="sr-only">{COPY.sampleBadge}</span>
                            </td>
                          ))}
                        </tr>
                      ))}
                </tbody>
                {hasLiveRows && columnStats.some((entry) => entry.stats.count > 0) ? (
                  <tfoot className="bg-subtle">
                    <tr className="border-t-[2.5px] border-rim">
                      <th
                        scope="row"
                        className="px-3.5 py-2.5 text-left font-display text-xs font-bold text-ink"
                      >
                        Mean
                      </th>
                      {schema.map((column) => {
                        const match = columnStats.find((entry) => entry.column.key === column.key);
                        const stats = match?.stats;
                        return (
                          <td key={column.key} className="px-3.5 py-2.5">
                            {stats && stats.count > 0 && stats.mean !== null ? (
                              <span className="flex flex-col">
                                <span className="mono-num text-sm font-bold text-ink">
                                  {stats.mean}
                                  {column.unit ? ' ' + column.unit : ''}
                                </span>
                                <span className="mono-num text-[11px] font-semibold text-ink-3">
                                  n = {stats.count}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-ink-3">—</span>
                            )}
                          </td>
                        );
                      })}
                      {onDeleteReading ? <td /> : null}
                    </tr>
                  </tfoot>
                ) : null}
              </table>
            </div>
          )}

          {showLiveTable && onAddReading && schema.length > 0 ? (
            <form
              onSubmit={handleDraftSubmit}
              className="comic-card-soft flex flex-col gap-3 p-3.5"
              aria-label="Add observation reading"
            >
              <p className="font-display text-sm font-bold text-ink">Add reading row</p>
              <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {schema.map((column) => (
                  <label key={column.key} className="flex min-w-0 flex-col gap-1">
                    <span className="text-xs font-semibold text-ink-2">
                      {column.label}
                      {column.unit ? ' (' + column.unit + ')' : ''}
                    </span>
                    <input
                      type="text"
                      name={column.key}
                      autoComplete="off"
                      inputMode={column.inputType === 'text' ? 'text' : 'decimal'}
                      value={draft[column.key] ?? ''}
                      onChange={(event) =>
                        setDraft((previous) => ({
                          ...previous,
                          [column.key]: event.target.value,
                        }))
                      }
                      placeholder={column.unit ? 'e.g. 2.45 ' + column.unit + '…' : 'Enter value…'}
                      className="mono-num min-h-11 rounded-btn border-2 border-rim bg-card px-3 text-sm font-semibold text-ink placeholder:text-ink-3"
                    />
                  </label>
                ))}
              </div>
              <div>
                <Button type="submit" variant="primary" size="sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add row
                </Button>
              </div>
            </form>
          ) : null}
        </section>

        <section
          className="comic-card-soft flex flex-wrap items-start justify-between gap-3 p-3.5"
          aria-labelledby="obs-checker-heading"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <ListChecks className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />
            <div className="min-w-0">
              <h3 id="obs-checker-heading" className="font-display text-sm font-semibold text-ink">
                {COPY.checkerTitle}
              </h3>
              <p className="mt-1 max-w-[68ch] text-xs font-semibold leading-relaxed text-ink-2">
                {showLiveTable ? COPY.checkerTextReady : COPY.checkerText}
              </p>
            </div>
          </div>
          <Badge tone={showLiveTable ? 'ok' : 'mango'} className="shrink-0">
            {showLiveTable ? 'Ready' : COPY.checkerBadge}
          </Badge>
        </section>
      </div>

      <section className="flex min-w-0 flex-col gap-3" aria-labelledby="obs-graph-heading">
        <div>
          <h2 id="obs-graph-heading" className="font-display text-xl font-bold text-ink">
            {COPY.graphTitle}
          </h2>
          <p className="mt-1.5 max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
            {COPY.graphNote}
          </p>
        </div>

        {graph ? (
          <div className="flex flex-col gap-4">
            <div className="comic-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[2.5px] border-rim bg-subtle px-4 py-3">
                <p className="font-display text-sm font-semibold text-ink">{graph.title}</p>
                <Badge tone="subject">
                  <Sigma className="h-3.5 w-3.5" aria-hidden="true" />
                  {WORKSPACE_COPY.curves[graph.curveType]}
                </Badge>
              </div>

              <dl className="grid grid-cols-2 divide-x-2 divide-line border-b-2 border-line">
                <div className="min-w-0 px-4 py-3">
                  <dt className="micro-label">{COPY.graphX}</dt>
                  <dd className="mt-1 break-words text-sm font-bold leading-snug text-ink">
                    {graph.xLabel}
                  </dd>
                </div>
                <div className="min-w-0 px-4 py-3">
                  <dt className="micro-label">{COPY.graphY}</dt>
                  <dd className="mt-1 break-words text-sm font-bold leading-snug text-ink">
                    {graph.yLabel}
                  </dd>
                </div>
              </dl>

              {/* Warm dotted plot slot: chunky axes, no fabricated data */}
              <div className="px-4 pb-4 pt-4">
                <div className="bench-grid relative rounded-btn border-2 border-rim px-2 pb-2 pt-3">
                  <svg
                    viewBox="0 0 320 132"
                    preserveAspectRatio="none"
                    className="h-36 w-full"
                    aria-hidden="true"
                  >
                    <line
                      x1="2"
                      y1="3"
                      x2="2"
                      y2="129"
                      stroke="var(--border-ink)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <line
                      x1="2"
                      y1="129"
                      x2="317"
                      y2="129"
                      stroke="var(--border-ink)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                  <span className="micro-label absolute left-4 top-2.5 max-w-[60%] truncate">
                    {graph.yLabel}
                  </span>
                  <span className="micro-label absolute bottom-3 right-3 max-w-[70%] truncate">
                    {graph.xLabel}
                  </span>
                </div>
              </div>
            </div>

            {graph.analysisHint ? (
              <div className="rounded-card border-[2.5px] border-rim bg-mango px-3.5 py-3 text-[#1A1412] shadow-[0_4px_0_var(--shadow-ink)]">
                <p className="font-display text-xs font-bold uppercase tracking-wider">
                  {COPY.graphHint}
                </p>
                <p className="mt-1 max-w-[68ch] text-sm font-semibold leading-relaxed">
                  {graph.analysisHint}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyState icon={ChartLine} title={COPY.graphEmptyTitle} text={COPY.graphEmptyText} />
        )}
      </section>
    </div>
  );
}
