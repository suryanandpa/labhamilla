import { useEffect, useState } from 'react';
import {
  CircleAlert,
  ExternalLink,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Video,
  WifiOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonClasses } from '@/components/ui/Button';
import { COMMON_COPY, WORKSPACE_COPY } from '@/content/copy';
import type { LabDefinition } from '@/types';
import { useOnlineStatus } from '@/utils/useOnlineStatus';

type LoadState = 'idle' | 'loading' | 'loaded' | 'error';

const LOAD_DELAY_MS = 600;
const COPY = WORKSPACE_COPY.video;

function externalLinkProps() {
  return { target: '_blank', rel: 'noopener noreferrer' } as const;
}

/**
 * Real Video tab. Curated recordings only, never AI-generated footage.
 * A privacy-enhanced youtube-nocookie.com iframe is mounted only after an explicit
 * click while online; nothing is embedded on page load.
 */
export function VideoPanel({ lab }: { lab: LabDefinition }) {
  const online = useOnlineStatus();
  const [loadState, setLoadState] = useState<LoadState>('idle');

  const video = lab.videoSlot;
  const youtubeId = video?.youtubeId?.trim() ?? '';
  const hasVideo = youtubeId.length > 0;
  const videoTitle = video?.title ? video.title : lab.title;

  // Brief loading state so the click has visible feedback before mounting the iframe.
  // If the connection drops mid-load, fall back to idle so a fresh click is required later.
  useEffect(() => {
    if (loadState !== 'loading') return;
    if (!online) {
      const reset = window.setTimeout(() => setLoadState('idle'), 0);
      return () => window.clearTimeout(reset);
    }
    const timer = window.setTimeout(() => setLoadState('loaded'), LOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [loadState, online]);

  const watchUrl = hasVideo
    ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(youtubeId)
    : '';
  const embedUrl = hasVideo
    ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(youtubeId)
    : '';

  const videoMeta = (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {video?.channel ? (
        <Badge tone="neutral">
          {COPY.channel}: {video.channel}
        </Badge>
      ) : null}
      {video?.verifiedDate ? <Badge tone="ok">{COPY.verifiedOn(video.verifiedDate)}</Badge> : null}
    </div>
  );

  return (
    <section className="comic-card overflow-hidden" aria-labelledby="video-heading">
      <div className="border-b-[2.5px] border-rim bg-subtle px-4 py-4 sm:px-5">
        <h2 id="video-heading" className="flex items-center gap-2 font-display text-xl font-bold text-ink">
          <Video className="h-[20px] w-[20px] shrink-0 text-accent-text" aria-hidden="true" />
          {COPY.heading}
        </h2>
        <div className="mt-3 flex items-start gap-3 rounded-btn border-2 border-rim bg-card px-3.5 py-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-palm-text" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-ink">{COPY.policyTitle}</p>
            <p className="mt-1 max-w-[80ch] text-xs font-semibold leading-relaxed text-ink-2">
              {COPY.policyText}
            </p>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 sm:px-5 sm:py-5">
        {online && loadState === 'loaded' && hasVideo ? (
          <div>
            <div className="aspect-video w-full overflow-hidden rounded-btn border-[2.5px] border-rim bg-black">
              <iframe
                src={embedUrl}
                title={COPY.iframeTitle(videoTitle)}
                className="h-full w-full"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                onError={() => setLoadState('error')}
              />
            </div>
            <div className="mt-3.5 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink sm:text-[15px]">{videoTitle}</p>
                {videoMeta}
                <p className="mt-2 text-[11px] font-semibold text-ink-3">{COPY.privacyNote}</p>
              </div>
              <a
                href={watchUrl}
                {...externalLinkProps()}
                className={buttonClasses({ variant: 'secondary', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {COPY.openOnYouTube}
                <span className="sr-only"> ({COMMON_COPY.opensInNewTab})</span>
              </a>
            </div>
          </div>
        ) : !online ? (
          <div className="flex flex-col items-start gap-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] border-rim bg-mango text-[#1A1412]">
              <WifiOff className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-ink">{COPY.offlineTitle}</h3>
            <p className="max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
              {COPY.offlineText}
            </p>
          </div>
        ) : !hasVideo ? (
          <div className="flex flex-col items-start gap-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] border-rim bg-accent text-[color:var(--accent-on)]">
              <MonitorPlay className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-ink">{COPY.unconfiguredTitle}</h3>
            <p className="max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
              {COPY.unconfiguredText}
            </p>
          </div>
        ) : loadState === 'error' ? (
          <div role="alert" className="flex flex-col items-start gap-2">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[2.5px] border-rim bg-alert-fill text-white">
              <CircleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-base font-bold text-ink">{COPY.loadErrorTitle}</h3>
            <p className="max-w-[68ch] text-sm font-semibold leading-relaxed text-ink-2">
              {COPY.loadErrorText}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setLoadState('loading')}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {COPY.loadButton}
              </Button>
              <a
                href={watchUrl}
                {...externalLinkProps()}
                className={buttonClasses({ variant: 'outline', size: 'sm' })}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                {COPY.openOnYouTube}
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[2.5px] border-rim bg-accent text-[color:var(--accent-on)]">
                <MonitorPlay className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-snug text-ink sm:text-[15px]">{videoTitle}</p>
                {videoMeta}
                <p className="mt-2 text-xs font-semibold text-ink-3">{COPY.privacyNote}</p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Button
                variant="primary"
                onClick={() => setLoadState('loading')}
                disabled={loadState === 'loading'}
                aria-busy={loadState === 'loading'}
              >
                {loadState === 'loading' ? (
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                )}
                {loadState === 'loading' ? COPY.loading : COPY.loadButton}
              </Button>
              <a
                href={watchUrl}
                {...externalLinkProps()}
                className={buttonClasses({ variant: 'outline', size: 'md' })}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {COPY.openOnYouTube}
                <span className="sr-only"> ({COMMON_COPY.opensInNewTab})</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
