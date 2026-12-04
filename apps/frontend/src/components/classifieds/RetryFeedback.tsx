import { Button } from '@/components/ui/shadcn';

export function RetryFeedback({
  message,
  label,
  retry,
}: {
  message: string;
  label: string;
  retry?: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3">
      <p className="text-sm font-bold text-destructive-ink" role="alert">
        {message}
      </p>
      <Button onClick={retry} size="sm" type="button" variant="outline">
        {label}
      </Button>
    </div>
  );
}
