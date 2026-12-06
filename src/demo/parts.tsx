import type { DonorStatus } from '../domain';
import { formatDate } from '../web/ui';

export function statusText(s: DonorStatus): string {
  switch (s.kind) {
    case 'eligible': return 'Ready to donate';
    case 'never_donated': return 'Never donated, can be asked';
    case 'cooling_down': return `Cooling down until ${formatDate(s.eligibleFrom)}`;
    case 'unavailable': return `Unavailable until ${formatDate(s.until)}`;
  }
}

/** Words always carry the state; colour only supports them. */
export function StatusChip({ status }: { status: DonorStatus }) {
  const tone =
    status.kind === 'eligible' || status.kind === 'never_donated'
      ? 'bg-eligible-bg text-eligible'
      : status.kind === 'cooling_down'
        ? 'bg-cooling-bg text-cooling'
        : 'bg-unavailable-bg text-unavailable';
  return <span className={`inline-flex min-h-8 items-center rounded-full px-3 text-sm font-semibold ${tone}`}>{statusText(status)}</span>;
}

export const panel = 'rounded-[20px] border-2 border-charcoal/20 bg-paper-deep p-4 sm:p-6';
