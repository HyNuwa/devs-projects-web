import { cn } from './utils';

export type PageTitleProps = Omit<React.ComponentProps<'h1'>, 'children'> & {
  /** Heading level; pages use h1, sections h2. */
  as?: 'h1' | 'h2';
  /** The navy part of the title. */
  lead: React.ReactNode;
  /** The blue second tone, after the lead. */
  accent?: React.ReactNode;
  /** Puts the accent on its own line, as the concept's hero titles do. */
  breakBeforeAccent?: boolean;
};

/**
 * The concept's two-tone title: navy lead, blue accent and an orange closing dot.
 * The dot is decoration (2.8:1 on cream), so it is hidden from assistive technology.
 */
export function PageTitle({
  accent,
  as: Heading = 'h1',
  breakBeforeAccent = false,
  className,
  lead,
  ...props
}: PageTitleProps) {
  return (
    <Heading
      className={cn(
        'font-sans text-4xl font-extrabold leading-[0.95] tracking-[-0.05em] text-foreground sm:text-5xl',
        className,
      )}
      data-slot="page-title"
      {...props}
    >
      {lead}
      {accent ? (
        <>
          {/* The space keeps «lead accent» as two words for assistive technology. */}{' '}
          {breakBeforeAccent ? <br /> : null}
          <span className="text-link">{accent}</span>
        </>
      ) : null}
      <span aria-hidden="true" className="text-orange" data-slot="page-title-dot">
        .
      </span>
    </Heading>
  );
}
