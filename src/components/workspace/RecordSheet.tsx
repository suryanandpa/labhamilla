import { SECTION_LABELS, WORKSPACE_COPY } from '@/content/copy';
import type { LabDefinition, ObservationRecord, SubjectCatalog } from '@/types';

const SAMPLE_ROWS = [1, 2, 3] as const;
const NBSP = '\u00A0';
const RECORD = WORKSPACE_COPY.record;
const OBS = WORKSPACE_COPY.observations;

function styleTokens(variant: 'screen' | 'print') {
  if (variant === 'print') {
    return {
      root: 'print-sheet',
      header: 'print-header',
      brand: 'print-brand',
      title: 'print-title',
      meta: 'print-meta',
      submeta: 'mt-1 text-[9pt] leading-snug',
      student: 'print-student',
      field: 'print-field',
      fieldLabel: 'print-field-label',
      section: 'print-section',
      sectionTitle: 'print-section-title',
      list: 'print-list',
      formulas: 'print-formulas',
      diagram: 'print-diagram-box',
      table: 'print-table',
      unit: 'print-unit',
      signature: 'print-signature',
      signLine: 'print-sign-line',
      pageNote: 'print-page-note',
      para: '',
      note: 'mb-1 text-[9pt] italic',
    };
  }
  /* Fixed archival-paper palette: the sheet stays white in both app themes, warm greys only. */
  return {
    root: 'rounded-[10px] border-2 border-[#D9CBB8] bg-white p-5 text-[#171412] sm:p-8',
    header:
      'flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b-[3px] border-[#1A1412] pb-3',
    brand: 'font-display text-[11px] font-bold tracking-[0.03em] text-[#5E4D42]',
    title:
      'mt-1.5 font-display text-xl font-bold leading-snug tracking-[-0.01em] text-[#171412] sm:text-2xl',
    meta: 'mono-num rounded-full border-2 border-[#1A1412] bg-[#FFF4E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#1A1412]',
    submeta: 'mt-1 text-xs font-semibold text-[#5E4D42]',
    student: 'mt-5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4',
    field: 'border-b-2 border-[#B8A591] pb-1',
    fieldLabel: 'block text-[10px] font-bold text-[#5E4D42]',
    section: 'mt-5',
    sectionTitle:
      'border-b-2 border-[#D9CBB8] pb-1 font-display text-sm font-bold tracking-[0.01em] text-[#1A1412]',
    list: 'mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed',
    formulas:
      'mono-num mt-2 whitespace-pre-wrap rounded-[6px] border-2 border-[#D9CBB8] bg-[#FAF7F2] px-3 py-2 text-xs leading-relaxed text-[#2B2622]',
    diagram:
      'mt-2 flex min-h-32 items-center justify-center rounded-[8px] border-2 border-dashed border-[#B8A591] bg-[#FAF7F2] p-4 text-center text-sm font-semibold italic text-[#5E4D42]',
    table: 'mt-2 w-full border-collapse text-left text-sm',
    unit: 'mono-num text-[11px] font-semibold text-[#5E4D42]',
    signature: 'mt-8 flex flex-wrap items-end justify-between gap-6',
    signLine:
      'min-w-40 flex-1 border-t-2 border-[#8C7A68] pt-1.5 text-center text-xs font-semibold text-[#5E4D42] sm:max-w-60',
    pageNote: 'mt-6 border-t-2 border-[#E4D9CC] pt-2 text-center text-[11px] font-semibold text-[#5E4D42]',
    para: 'mt-1.5 text-sm leading-relaxed text-[#2B2622]',
    note: 'mt-1.5 text-xs font-semibold italic leading-relaxed text-[#5E4D42]',
  };
}

/**
 * Kerala practical record sheet. Rendered twice: as a black-on-white on-screen
 * preview and inside a body-level print portal styled by src/styles/print.css.
 */
export function RecordSheet({
  lab,
  catalog,
  sessionReadings = [],
  variant,
}: {
  lab: LabDefinition;
  catalog: SubjectCatalog;
  sessionReadings?: readonly ObservationRecord[];
  variant: 'screen' | 'print';
}) {
  const s = styleTokens(variant);
  const blueprint = lab.recordBlueprint;
  const schema = lab.observationSchema;

  const sectionLong = SECTION_LABELS[lab.section].long;
  const marksText =
    lab.marks !== null
      ? lab.marks + ' ' + WORKSPACE_COPY.header.marksLabel
      : WORKSPACE_COPY.header.poolLabel;

  const cellBorder = variant === 'print' ? '' : 'border-2 border-[#D9CBB8] px-2 py-2 align-top';
  const headCell = variant === 'print' ? '' : 'bg-[#FFF4E6] font-bold';
  const blankCell = variant === 'print' ? '' : 'h-8';

  const studentFields = [
    { key: 'name', label: RECORD.name, value: NBSP },
    { key: 'classDivision', label: RECORD.classDivision, value: NBSP },
    { key: 'rollNo', label: RECORD.rollNo, value: NBSP },
    { key: 'date', label: RECORD.date, value: NBSP },
  ];

  return (
    <article className={s.root}>
      <header className={s.header}>
        <div className="min-w-0">
          <p className={s.brand}>{RECORD.sheetBrand}</p>
          <h2 className={s.title}>{lab.title}</h2>
          <p className={s.submeta}>
            {catalog.name}, {sectionLong}, {marksText}
          </p>
        </div>
        <p className={s.meta}>{lab.id}</p>
      </header>

      <div className={s.student}>
        {studentFields.map((field) => (
          <div key={field.key} className={s.field}>
            <span className={s.fieldLabel}>{field.label}</span>
            <span className="block text-sm">{field.value}</span>
          </div>
        ))}
      </div>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.aim}</h3>
        <p className={s.para}>{blueprint.aim}</p>
      </section>

      {blueprint.apparatus.length > 0 ? (
        <section className={s.section}>
          <h3 className={s.sectionTitle}>{RECORD.apparatus}</h3>
          <ul className={s.list}>
            {blueprint.apparatus.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.principle}</h3>
        <p className={s.para}>{blueprint.principle}</p>
        {blueprint.formulas.length > 0 ? (
          <div className={variant === 'print' ? 'print-formulas' : s.formulas}>
            {blueprint.formulas.map((formula, index) => (
              <div key={index}>{formula}</div>
            ))}
          </div>
        ) : null}
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.diagram}</h3>
        <div
          className={s.diagram}
          role={variant === 'screen' ? 'img' : undefined}
          aria-label={variant === 'screen' ? RECORD.diagram : undefined}
        >
          {blueprint.diagramNote}
        </div>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.tabular}</h3>
        {blueprint.tabularNote ? <p className={s.note}>{blueprint.tabularNote}</p> : null}
        <table className={s.table}>
          <thead>
            <tr>
              <th scope="col" className={cellBorder + ' ' + headCell + ' w-10'}>
                {OBS.serial}
              </th>
              {schema.length > 0 ? (
                schema.map((column) => (
                  <th key={column.key} scope="col" className={cellBorder + ' ' + headCell}>
                    <span className="block">{column.label}</span>
                    <span className={variant === 'print' ? 'print-unit' : s.unit}>
                      {column.unit ? column.unit : OBS.noUnit}
                    </span>
                  </th>
                ))
              ) : (
                <th scope="col" className={cellBorder + ' ' + headCell}>
                  {RECORD.tabularEmpty}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sessionReadings.length > 0
              ? sessionReadings.map((reading, rowIndex) => (
                  <tr key={reading.id}>
                    <td className={cellBorder + ' mono-num text-[#5E4D42]'}>{rowIndex + 1}</td>
                    {(schema.length > 0 ? schema : [null]).map((column, index) => {
                      const raw = column ? reading.values[column.key] : undefined;
                      const valueText =
                        raw === undefined || raw === '' ? (variant === 'print' ? NBSP : '') : String(raw);
                      return (
                        <td
                          key={column ? column.key : 'live-' + index}
                          className={cellBorder + ' mono-num'}
                        >
                          {valueText}
                        </td>
                      );
                    })}
                  </tr>
                ))
              : SAMPLE_ROWS.map((row) => (
                  <tr key={row}>
                    <td className={cellBorder + ' mono-num text-[#5E4D42]'}>{row}</td>
                    {(schema.length > 0 ? schema : [null]).map((column, index) => (
                      <td
                        key={column ? column.key : 'blank-' + index}
                        className={cellBorder + ' ' + blankCell}
                      >
                        {variant === 'print' ? NBSP : null}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.calculation}</h3>
        <p className={s.para}>{blueprint.calculation}</p>
      </section>

      <section className={s.section}>
        <h3 className={s.sectionTitle}>{RECORD.result}</h3>
        <p className={s.para}>{blueprint.result}</p>
      </section>

      <div className={s.signature}>
        <span className={s.signLine}>{RECORD.signature}</span>
        <span className={s.signLine}>{RECORD.date}</span>
      </div>

      <p className={s.pageNote}>{RECORD.pageNote}</p>
    </article>
  );
}
