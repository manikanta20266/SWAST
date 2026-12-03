import { SYNTHETIC_BANNER } from '@/lib/constants';

export function DemoBanner() {
  return (
    <div className="border-b border-warning/30 bg-warning-soft">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-[#7a2a20] sm:text-xs">
        <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 rounded-full bg-warning" />
        <span>{SYNTHETIC_BANNER}</span>
        <span className="hidden font-medium normal-case tracking-normal text-[#7a2a20]/80 md:inline">
          All colleges, centres, responses and users on this site are invented for the demo.
        </span>
      </div>
    </div>
  );
}
