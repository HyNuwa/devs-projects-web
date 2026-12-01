import { cn } from '@/components/ui/shadcn/utils';

/**
 * The visible face of a visually hidden radio. It rings on keyboard focus when
 * the radio right before it has the `peer` class.
 */
export function ChoiceLabel({
  checked,
  children,
  className,
}: {
  checked?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-10 items-center justify-center border px-3 py-2 text-center font-sans text-sm font-bold transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring',
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background text-foreground hover:bg-secondary',
        className,
      )}
    >
      {children}
    </span>
  );
}
