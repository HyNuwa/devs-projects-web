import { ChevronDown } from 'lucide-react';

import { cn } from './utils';

/** Native selection semantics with the same field surface and focus treatment as Input. */
export function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative min-w-0">
      <select
        data-slot="select"
        className={cn(
          'min-h-11 w-full appearance-none rounded-md border-[1.5px] border-input bg-card py-2 pr-11 pl-3.5 font-sans text-sm font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive',
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-foreground"
      />
    </div>
  );
}
