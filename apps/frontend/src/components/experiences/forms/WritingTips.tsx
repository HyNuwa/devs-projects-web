import { Check } from 'lucide-react';

/** Practical advice beside the live preview; the existing owned cat is decorative. */
export function WritingTips({ kind }: { kind: 'review' | 'exam' }) {
  const tips =
    kind === 'review'
      ? [
          'contá qué te sirvió y qué no.',
          'describí cómo son los parciales.',
          'dejá un consejo concreto para quien viene.',
        ]
      : [
          'contá qué temas tomaron y en qué formato.',
          'explicá cómo te preparaste.',
          'dejá un consejo para la próxima mesa.',
        ];

  return (
    <section className="relative mt-5 overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-card p-5">
      <h3 className="text-lg font-extrabold tracking-tight text-foreground">
        {kind === 'review' ? 'Una buena reseña…' : 'Una buena experiencia…'}
      </h3>
      <ul className="mt-3 grid gap-3 pr-20 text-sm leading-relaxed text-secondary-foreground">
        {tips.map((tip) => (
          <li className="flex items-start gap-2" key={tip}>
            <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-success-ink" />
            {tip}
          </li>
        ))}
      </ul>
      {/* eslint-disable-next-line @next/next/no-img-element -- existing owned concept illustration */}
      <img
        alt=""
        className="pointer-events-none absolute -bottom-1 -right-3 w-28"
        height={160}
        src="/assets/gato-escribe.png"
        width={160}
      />
    </section>
  );
}
