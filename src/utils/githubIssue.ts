import { APP_CONFIG } from '@/app/config';

export interface ExamErrorReport {
  labId: string;
  labTitle: string;
  subject: string;
  mode: string;
  /** Optional detail supplied by the student, e.g. the wrong value they observed. */
  detail?: string;
}

const MAX_DETAIL_LENGTH = 1200;

/** Builds a pre-filled "Spot an Exam Error" GitHub Issue URL from one central repo slug (DEC-018). */
export function buildExamErrorIssueUrl(report: ExamErrorReport): string {
  const base = APP_CONFIG.githubRepoUrl.replace(/\/+$/, '') + '/issues/new';
  const title = ('[Exam Error] ' + report.labId + ': ' + report.labTitle).slice(0, 140);

  const lines = [
    '### Exam / syllabus error report',
    '',
    '**What looks wrong?**',
    '<!-- Describe the question, answer, rubric mark or wording that seems incorrect. -->',
    '',
    '### Lab context (auto-filled by Labhamilla)',
    '- **Lab ID:** ' + report.labId,
    '- **Subject:** ' + report.subject,
    '- **Workspace mode:** ' + report.mode,
    '- **App version:** ' + APP_CONFIG.version,
    '',
    '### SCERT / DHSE reference (if known)',
    "<!-- e.g. Practical Record Book page, question number, or teacher's note -->",
  ];

  const detail = report.detail?.trim();
  if (detail) {
    lines.push('', '### Additional detail', detail.slice(0, MAX_DETAIL_LENGTH));
  }

  const params = [
    'title=' + encodeURIComponent(title),
    'body=' + encodeURIComponent(lines.join('\n')),
    'labels=' + encodeURIComponent('exam-error'),
  ];
  return base + '?' + params.join('&');
}
