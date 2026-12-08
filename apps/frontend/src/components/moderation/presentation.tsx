import { cn } from '@/components/ui/shadcn/utils';

/** Matches the shared Input surface without changing the form's native semantics. */
export const moderationTextarea =
  'min-h-24 w-full rounded-md border-[1.5px] border-input bg-card p-3 font-sans text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 aria-[invalid=true]:border-danger';

const avatarTones = [
  'bg-pastel-blue',
  'bg-pastel-pink',
  'bg-pastel-lime',
  'bg-pastel-orange',
  'bg-pastel-mint',
];

/** Account endpoints supply usernames, not avatar URLs; never guess a profile image. */
export function ModerationAvatar({
  username,
  className,
}: {
  username: string;
  className?: string;
}) {
  const initials = username
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2);
  const tone = Array.from(username).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return (
    <span
      aria-hidden="true"
      data-testid="moderation-avatar"
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] border-foreground text-sm font-extrabold uppercase text-foreground',
        avatarTones[tone % avatarTones.length],
        className,
      )}
    >
      {initials}
    </span>
  );
}
