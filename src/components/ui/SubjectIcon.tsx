import { Atom, Dna, FlaskConical, Leaf, type LucideIcon } from 'lucide-react';
import type { SubjectId } from '@/types';
import { cn } from '@/utils/cn';

const SUBJECT_ICONS: Record<SubjectId, LucideIcon> = {
  physics: Atom,
  chemistry: FlaskConical,
  botany: Leaf,
  zoology: Dna,
};

export function SubjectIcon({
  subject,
  className,
}: {
  subject: SubjectId;
  className?: string;
}) {
  const Icon = SUBJECT_ICONS[subject];
  return <Icon className={cn('h-[18px] w-[18px]', className)} aria-hidden="true" />;
}
