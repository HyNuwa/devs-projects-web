import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BookOpen,
  FileText,
  Globe,
  LockKeyhole,
  ShieldCheck,
  Store,
  TriangleAlert,
  Upload,
  UserRound,
} from 'lucide-react';

import { HelpIndex, HelpShell, RelatedHelp, helpLink } from '@/components/help/HelpShell';

const title = 'Términos y privacidad';
const description =
  'Qué podés esperar de DevsProject y qué hacemos con tus datos, sin letra chica.';

export const metadata: Metadata = { title: `${title} - DevsProject`, description };

const groups = [
  {
    id: 'terminos',
    label: 'Términos de uso',
    icon: FileText,
    topics: [
      {
        id: 'que-es',
        label: 'Qué es DevsProject',
        icon: BookOpen,
        paragraphs: [
          'Un espacio para que estudiantes compartan materiales, experiencias, eventos y avisos. No es parte de la universidad ni habla en su nombre.',
        ],
      },
      {
        id: 'tu-contenido',
        label: 'Lo que publicás',
        icon: Upload,
        paragraphs: [
          'Lo que subís sigue siendo tuyo. Al publicarlo, nos permitís mostrarlo y guardarlo en DevsProject mientras esté publicado.',
          'Publicá solo lo que tenés derecho a compartir: tus apuntes, exámenes ya tomados y material de otras personas solo con su permiso.',
        ],
      },
      {
        id: 'moderacion-t',
        label: 'Moderación',
        icon: ShieldCheck,
        paragraphs: [
          'Lo que se publica puede reportarse y retirarse si no cumple las Normas de la comunidad.',
          'En Mis envíos podés consultar la razón y apelar una vez dentro de los 14 días.',
        ],
      },
      {
        id: 'clasificados-t',
        label: 'Clasificados y eventos',
        icon: Store,
        paragraphs: [
          'DevsProject no vende, no cobra ni intermedia pagos, y no garantiza lo que acuerdes con otra persona. Las inscripciones a eventos las maneja quien organiza.',
        ],
      },
    ],
  },
  {
    id: 'privacidad',
    label: 'Privacidad',
    icon: LockKeyhole,
    topics: [
      {
        id: 'datos',
        label: 'Qué datos guardamos',
        icon: UserRound,
        paragraphs: [
          'Tu email, tu usuario, tu carrera y lo que publicás o guardás. También la actividad necesaria para que el sitio funcione, como tus sesiones abiertas.',
        ],
      },
      {
        id: 'publico',
        label: 'Qué es público',
        icon: Globe,
        paragraphs: [
          'Tu usuario, tu nombre visible, tu perfil y lo que publicás con tu nombre. Tu email y tu mochila nunca son públicos. Lo que publicás como anónimo no aparece en tu perfil público.',
        ],
      },
      {
        id: 'moderacion-p',
        label: 'Qué ve moderación',
        icon: ShieldCheck,
        paragraphs: [
          'Moderación ve lo necesario para revisar un caso. Para saber quién escribió algo anónimo tiene que dar un motivo, y ese acceso queda registrado.',
        ],
      },
    ],
  },
];

const index = groups.flatMap(({ id, label, icon, topics }) => [{ id, label, icon }, ...topics]);

export default function TermsPage() {
  return (
    <HelpShell title={title} lead="Términos y" accent="privacidad" description={description}>
      <aside
        aria-label="Aviso sobre el borrador"
        className="flex items-start gap-3 rounded-xl border border-line bg-accent/30 px-4 py-3 text-sm leading-relaxed text-accent-foreground"
      >
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <p>
          <strong>Borrador en lenguaje simple.</strong> Antes de publicarse tiene que revisarlo
          alguien con conocimientos legales (por ejemplo, sobre la Ley 25.326 de protección de datos
          personales).
        </p>
      </aside>
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
        <HelpIndex sections={index} />
        <div className="grid min-w-0 gap-8">
          {groups.map(({ id, label, topics }) => (
            <section
              key={id}
              id={id}
              aria-labelledby={`${id}-heading`}
              className="min-w-0 scroll-mt-6"
            >
              <h2
                id={`${id}-heading`}
                className="mb-3 text-sm font-extrabold uppercase tracking-widest text-link"
              >
                {label}
              </h2>
              {topics.map(({ id, label, paragraphs }) => (
                <section
                  key={id}
                  id={id}
                  aria-labelledby={`${id}-heading`}
                  className="grid scroll-mt-6 gap-2.5 border-t border-line py-5"
                >
                  <h3 id={`${id}-heading`} className="text-xl font-extrabold sm:text-2xl">
                    {label}
                  </h3>
                  {paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="max-w-[70ch] leading-relaxed text-secondary-foreground"
                    >
                      {paragraph}
                    </p>
                  ))}
                  {id === 'moderacion-t' && (
                    <Link href="/normas" className={`${helpLink} justify-self-start`}>
                      Normas de la comunidad
                    </Link>
                  )}
                </section>
              ))}
            </section>
          ))}
          <div className="lg:hidden">
            <RelatedHelp />
          </div>
        </div>
      </div>
    </HelpShell>
  );
}
