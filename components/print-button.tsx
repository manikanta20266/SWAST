'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Reusable print trigger. Printing is only invoked from the click handler, so
 * this component stays inert during server rendering.
 */
export function PrintButton({
  label = 'Print this plan',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className={className}
      onClick={() => {
        if (typeof window !== 'undefined') window.print();
      }}
    >
      <Printer aria-hidden="true" className="h-4 w-4" />
      {label}
    </Button>
  );
}
