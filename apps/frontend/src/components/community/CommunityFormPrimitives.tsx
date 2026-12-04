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
        'inline-flex min-h-11 items-center justify-center rounded-md border-[1.5px] px-3 py-2 text-center font-sans text-sm font-bold transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2',
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-foreground bg-card text-foreground hover:bg-secondary',
        className,
      )}
    >
      {children}
    </span>
  );
}
