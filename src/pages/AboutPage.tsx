import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Flame, Image, Scale } from 'lucide-react';
import { APP_CONFIG } from '@/app/config';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { ABOUT_COPY, COMMON_COPY } from '@/content/copy';

function externalLinkProps() {
  return { target: '_blank', rel: 'noopener noreferrer' } as const;
}

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="comic-card-soft p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 font-display text-xl font-bold text-ink sm:text-2xl">
        {icon}
        {title}
      </h2>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Prose({ text }: { text: string }) {
  return <p className="text-[15px] font-semibold leading-[1.7] text-ink-2">{text}</p>;
}

/** About: one friendly reading column of chunky cards: pun, dual license, clean-room, Lab Buddy voice, logo slot, attribution, errors. */
export default function AboutPage() {
  const repoUrl = APP_CONFIG.githubRepoUrl.replace(/\/+$/, '');
  const attributionUrl = repoUrl + '/blob/main/ATTRIBUTION.md';

  return (
    <article className="flex w-full max-w-[72ch] min-w-0 flex-col gap-5 py-1 sm:py-2">
      <Link
        to="/"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-btn px-1 font-display text-sm font-semibold text-ink-2 transition-colors hover:text-accent-text"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        {COMMON_COPY.backHome}
      </Link>

      <header className="flex flex-col gap-3">
        <h1 className="font-display text-[clamp(2.1rem,5vw,3rem)] font-bold leading-[1.02] text-ink">
          {ABOUT_COPY.title}
        </h1>
        <p className="text-[17px] font-semibold leading-[1.65] text-ink-2">{ABOUT_COPY.lead}</p>
      </header>

      <Section title={ABOUT_COPY.name.title}>
        {ABOUT_COPY.name.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
      </Section>

      <Section title={ABOUT_COPY.license.title}>
        <Prose text={ABOUT_COPY.license.intro} />
        <dl className="flex flex-col gap-3">
          <div className="rounded-card border-[2.5px] border-rim bg-card p-4">
            <dt className="flex flex-wrap items-center gap-2.5">
              <Badge tone="accent" mono>
                {ABOUT_COPY.license.code.badge}
              </Badge>
              <span className="font-display text-base font-bold text-ink">
                {ABOUT_COPY.license.code.title}
              </span>
            </dt>
            <dd className="mt-2 text-sm font-semibold leading-relaxed text-ink-2">
              {ABOUT_COPY.license.code.text}
            </dd>
          </div>
          <div className="rounded-card border-[2.5px] border-rim bg-card p-4">
            <dt className="flex flex-wrap items-center gap-2.5">
              <Badge tone="ok" mono>
                {ABOUT_COPY.license.content.badge}
              </Badge>
              <span className="font-display text-base font-bold text-ink">
                {ABOUT_COPY.license.content.title}
              </span>
            </dt>
            <dd className="mt-2 text-sm font-semibold leading-relaxed text-ink-2">
              {ABOUT_COPY.license.content.text}
            </dd>
          </div>
        </dl>
      </Section>

      <Section
        title={ABOUT_COPY.firewall.title}
        icon={<Scale className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />}
      >
        {ABOUT_COPY.firewall.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
      </Section>

      <Section
        title={ABOUT_COPY.roast.title}
        icon={<Flame className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />}
      >
        {ABOUT_COPY.roast.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
      </Section>

      <Section
        title={ABOUT_COPY.logo.title}
        icon={<Image className="h-5 w-5 shrink-0 text-accent-text" aria-hidden="true" />}
      >
        {ABOUT_COPY.logo.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
      </Section>

      <Section title={ABOUT_COPY.attribution.title}>
        {ABOUT_COPY.attribution.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
        {APP_CONFIG.githubRepoIsPlaceholder ? (
          <p className="flex items-start gap-2.5 rounded-btn border-2 border-rim bg-mango px-3 py-2.5 text-xs font-semibold leading-relaxed text-[#1A1412]">
            <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full border-2 border-[#1A1412] bg-white" />
            <span className="break-all">
              Placeholder repository link in this build:{' '}
              <code className="mono-num">{APP_CONFIG.githubRepoUrl}</code>
            </span>
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <a
            href={attributionUrl}
            {...externalLinkProps()}
            className={buttonClasses({ variant: 'secondary', size: 'sm' })}
          >
            <code className="mono-num text-xs">ATTRIBUTION.md</code>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">
              {' '}
              ({ABOUT_COPY.attribution.attributionLink}, {COMMON_COPY.opensInNewTab})
            </span>
          </a>
          <a
            href={repoUrl}
            {...externalLinkProps()}
            className={buttonClasses({ variant: 'outline', size: 'sm' })}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            {ABOUT_COPY.attribution.repoLink}
            <span className="sr-only"> ({COMMON_COPY.opensInNewTab})</span>
          </a>
        </div>
      </Section>

      <Section title={ABOUT_COPY.errors.title}>
        {ABOUT_COPY.errors.paragraphs.map((paragraph) => (
          <Prose key={paragraph} text={paragraph} />
        ))}
      </Section>
    </article>
  );
}
