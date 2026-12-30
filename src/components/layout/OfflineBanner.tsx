import { WifiOff } from 'lucide-react';
import { OFFLINE_COPY } from '@/content/copy';

export function OfflineBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div
      role="status"
      className="anim-pop-in mt-4 flex items-start gap-3 rounded-card border-[2.5px] border-rim bg-mango px-4 py-3 text-sm text-[#1A1412] shadow-[0_4px_0_var(--shadow-ink)]"
    >
      <WifiOff className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 font-semibold leading-relaxed">
        <span className="font-display font-bold">{OFFLINE_COPY.title}.</span> {OFFLINE_COPY.message}
      </p>
    </div>
  );
}
