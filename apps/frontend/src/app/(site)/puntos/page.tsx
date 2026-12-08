import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {
  BookOpen,
  CalendarDays,
  Check,
  Flag,
  Heart,
  MessageSquare,
  Pencil,
  Plus,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { HelpShell, HelpIndex, HelpSection } from '@/components/help/HelpShell';
import { gemPath } from '@/lib/badge-labels';

export const metadata: Metadata = {
  title: 'Cómo funcionan los puntos - DevsProject',
  description: 'Qué suma puntos en DevsProject, qué no y qué desbloquea cada nivel.',
};

const earns = [
  ['Material publicado', '+10', 'Uno por material.'],
  ['Reseña de cursada con nombre', '+5', 'Suma la primera de cada materia y ciclo lectivo.'],
  ['Experiencia de final con nombre', '+5', 'Suma la primera de cada materia, mesa y año.'],
  [
    '«Me sirvió» en tu material',
    '+1',
    'Hasta 25 por material y 20 por día. Una misma persona te suma como mucho 5 por mes.',
  ],
  [
    'Primera huella',
    '+5',
    'Tu material es el primero de su tipo en la materia y llega a 3 «Me sirvió». No cuenta el tipo «Otro».',
  ],
  [
    'Reporte confirmado',
    '+2',
    'Moderación retiró algo que reportaste. Hasta 10 puntos por semana.',
  ],
  [
    'Corrección aceptada',
    '+2',
    'Aceptaron tu corrección del tipo, la materia, el ciclo o el profesor de un material. Hasta 10 puntos por semana.',
  ],
  [
    'Evento publicado',
    '+5',
    'Hasta 4 eventos por mes calendario de Jujuy. Suma cuando se publica; los clasificados no suman.',
  ],
  [
    'Evento con 20 personas interesadas',
    '+5',
    'Un bono por evento al llegar a 20 personas que marcaron «Me interesa». Solo se muestra la cantidad, nunca quiénes.',
  ],
] as const;

const levels = [
  ['Primeros pasos', 0],
  ['Bigotes curiosos', 30],
  ['De pasillo en pasillo', 100],
  ['Mochila cargada', 250],
  ['Siete vidas', 500],
  ['Apuntes de oro', 900],
  ['Biblioteca viva', 1500],
  ['Faro de la carrera', 2300],
  ['Memoria de la facultad', 3300],
  ['Leyenda de la facultad', 4500],
] as const;

const thousands = new Intl.NumberFormat('es-AR');

const unlocks = [
  '4 avatares de gato básicos',
  '4 gatos más y 1 aporte fijado',
  'Color de acento, hasta 3 aportes fijados y sugerir correcciones con los requisitos de confianza',
  'Fondos: cuadriculado, hoja de apuntes o pixel',
  'Marco de avatar y 3 banners ilustrados',
  'Título visible elegido entre tus insignias',
  '3 avatares de gato de edición especial',
  'Tema de perfil exclusivo',
  'Gato animado en el perfil',
  'Marco legendario',
] as const;

const sections = [
  { id: 'suma', label: 'Qué suma', icon: Plus },
  { id: 'no', label: 'Qué no suma', icon: X },
  { id: 'me-sirvio', label: 'Qué «Me sirvió» cuentan', icon: Heart },
  { id: 'retiro', label: 'Si se retira o se borra', icon: Flag },
  { id: 'confianza', label: 'Privilegios de confianza', icon: ShieldCheck },
  { id: 'niveles', label: 'Niveles', icon: Star },
  { id: 'insignias', label: 'Insignias', icon: Check },
] as const;
const earningIcons = [
  BookOpen,
  MessageSquare,
  Pencil,
  Heart,
  Star,
  Flag,
  Check,
  CalendarDays,
  Heart,
];

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  const section = sections.find((entry) => entry.label === title)!;
  return (
    <HelpSection id={section.id} title={title} icon={section.icon}>
      {children}
    </HelpSection>
  );
}

/** How points work (canvas «Ayuda · Cómo funcionan los puntos», README_PUNTOS_E_INSIGNIAS). */
export default function PuntosPage() {
  return (
    <HelpShell
      title="Cómo funcionan los puntos"
      lead="Cómo funcionan los"
      accent="puntos"
      art="gatoTrofeo"
      description="Los puntos reconocen a quien ayuda a otros estudiantes. Te contamos qué suma, qué no y qué desbloquea cada nivel."
    >
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
        <HelpIndex sections={sections} />
        <div className="min-w-0">
          <div className="mb-8 grid gap-5 rounded-2xl border-[1.5px] border-foreground bg-pastel-lime p-6 shadow-pop-lg sm:grid-cols-3">
            <p className="text-sm leading-relaxed">
              <strong className="mb-2 block">Suma lo que sirve</strong>Lo que más cuenta es que a
              otros les sirva lo que compartiste.
            </p>
            <p className="text-sm leading-relaxed">
              <strong className="mb-2 block">No se gastan</strong>Los puntos reconocen tus aportes.
              No se compran ni se gastan.
            </p>
            <p className="text-sm leading-relaxed">
              <strong className="mb-2 block">No te ponen primero</strong>Tu nivel no cambia el orden
              en que aparecen tus aportes.
            </p>
          </div>
          <Section title="Qué suma">
            <ul aria-label="Qué suma" className="grid gap-5">
              {earns.map(([action, points, limit], index) => {
                const Icon = earningIcons[index];
                return (
                  <li
                    className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-3"
                    key={action}
                  >
                    <span className="grid size-11 place-items-center rounded-xl bg-secondary">
                      <Icon aria-hidden="true" className="size-5 text-link" />
                    </span>
                    <div>
                      <h3 className="font-extrabold">{action}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-secondary-foreground">
                        {limit}
                      </p>
                    </div>
                    <span className="text-xl font-extrabold tabular-nums text-success-ink">
                      {points}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p>
              <strong>Las publicaciones anónimas no suman puntos.</strong> Si sumaran, tu nivel
              cambiaría justo cuando aparece la reseña y eso permitiría adivinar quién la escribió.
              El anonimato se elige al publicar y no cambia al editar.
            </p>
          </Section>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border-[1.5px] border-foreground bg-card p-5">
              <Section title="Qué no suma">
                <p>
                  Publicar como anónimo, publicar clasificados, lo que está en revisión previa
                  (hasta que se publica), marcar «Me sirvió» en aportes ajenos, entrar todos los
                  días y moderar.
                </p>
              </Section>
            </div>

            <div className="rounded-xl border-[1.5px] border-foreground bg-card p-5">
              <Section title="Qué «Me sirvió» cuentan">
                <ul className="grid list-disc gap-1.5 pl-5">
                  <li>Lo marca una cuenta con email verificado y sin sanciones.</li>
                  <li>No es tu propio «Me sirvió».</li>
                  <li>El material sigue publicado.</li>
                </ul>
              </Section>
            </div>
          </div>

          <Section title="Si se retira o se borra">
            <p>
              Si moderación retira un aporte tuyo, o lo borrás vos, se descuentan los puntos que te
              dio, incluidos sus «Me sirvió». Si después se restaura (por ejemplo, porque ganaste
              una apelación), los recuperás. En pantalla nunca bajás de 0 puntos. Mientras una
              cuenta está silenciada o suspendida, no suma, y lo que no sumó no se recupera después.
            </p>
          </Section>

          <Section title="Privilegios de confianza">
            <p>
              Algunos permisos llegan con tu nivel y tu buen criterio. Todos requieren{' '}
              <strong>90 días sin sanciones</strong>: cuentan los silenciamientos, las suspensiones
              y los retiros por normas, y no las advertencias ni lo que se anuló en una apelación.
            </p>
            <ul className="grid list-disc gap-1.5 pl-5">
              <li>
                <strong>Sugerir correcciones</strong> (desde el Nv. 3): proponé el tipo, la materia,
                el ciclo o el profesor correcto de un material ajeno. Primero decide quien lo subió;
                si no responde en 7 días, moderación. Con 10 correcciones aceptadas ganás la
                insignia Lupa.
              </li>
              <li>
                <strong>Reportes prioritarios</strong>: con al menos 5 reportes confirmados y un 70
                % de acierto en los últimos 90 días, tus reportes se revisan antes.
              </li>
            </ul>
            <p className="text-muted-foreground">
              Su estado está en{' '}
              <Link className="font-bold text-link" href="/mi-espacio/progreso">
                Tu progreso
              </Link>
              .
            </p>
          </Section>

          <Section title="Niveles">
            <p className="text-muted-foreground">
              El nivel máximo alcanzado desbloquea formas de personalizar tu perfil: si después
              bajás de nivel, conservás esas opciones. Mirá qué te falta en{' '}
              <Link className="font-bold text-link" href="/mi-espacio/progreso">
                Tu progreso
              </Link>{' '}
              y elegí lo desbloqueado en{' '}
              <Link className="font-bold text-link" href="/mi-espacio/configuracion#perfil-publico">
                tu perfil
              </Link>
              .
            </p>
            <ol aria-label="Niveles" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {levels.map(([name, threshold], index) => (
                <li
                  className="grid content-start gap-2 rounded-xl border-[1.5px] border-foreground bg-card p-4"
                  key={name}
                >
                  <span className="text-xl font-extrabold">Nv. {index + 1}</span>
                  <h3 className="text-sm font-extrabold text-balance">{name}</h3>
                  <span className="text-sm font-bold tabular-nums text-muted-foreground">
                    {thousands.format(threshold)} pts
                  </span>
                  <p className="text-sm leading-relaxed text-secondary-foreground">
                    {unlocks[index]}
                  </p>
                </li>
              ))}
            </ol>
          </Section>
          <section
            id="insignias"
            aria-labelledby="insignias-heading"
            className="mt-4 flex scroll-mt-6 flex-wrap items-center gap-5 rounded-2xl border-[1.5px] border-foreground bg-card p-5"
          >
            <div aria-hidden="true" className="flex gap-2">
              {['primera-huella', 'salvavidas', 'lupa', 'anfitrion'].map((slug) => (
                <Image key={slug} src={gemPath(slug, 'svg')} alt="" width={48} height={48} />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <h2 id="insignias-heading" className="text-xl font-extrabold text-balance">
                Insignias
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-secondary-foreground">
                Reconocen logros concretos. Consultá las disponibles y tu avance en{' '}
                <Link
                  className="font-bold text-link underline-offset-4 hover:underline"
                  href="/mi-espacio/progreso"
                >
                  Tu progreso
                </Link>
                .
              </p>
            </div>
          </section>
        </div>
      </div>
    </HelpShell>
  );
}
