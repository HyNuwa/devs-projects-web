import { cn } from '@/components/ui/shadcn/utils';
import { Check } from 'lucide-react';

/**
 * The visible face of a visually hidden radio. It rings on keyboard focus when
 * the radio right before it has the `peer` class.
 */
export function ChoiceLabel({
  checked,
  children,
  className,
  soft = false,
}: {
  checked?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Experience forms use the concept's pale selected card; existing callers keep their style. */
  soft?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-11 items-center justify-center rounded-md border-[1.5px] px-3 py-2 text-center font-sans text-sm font-bold transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2',
        checked && soft
          ? 'border-foreground bg-secondary text-foreground'
          : checked
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-foreground bg-card text-foreground hover:bg-secondary',
        className,
      )}
    >
      {checked && soft ? (
        <Check aria-hidden="true" className="mr-1 size-4 shrink-0 text-primary" />
      ) : null}
      {children}
    </span>
  );
}
