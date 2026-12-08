import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BookOpen,
  CalendarDays,
  Check,
  Heart,
  MessageSquare,
  Scale,
  ShieldCheck,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { HelpShell, HelpIndex, HelpSection, helpLink } from '@/components/help/HelpShell';

export const metadata: Metadata = {
  title: 'Normas de la comunidad - DevsProject',
  description: 'Qué se puede compartir en DevsProject y qué pasa cuando algo no cumple.',
};

const principles = [
  ['Compartí lo que te hubiera servido.', 'Materiales claros, completos y de la materia correcta.'],
  [
    'Criticá la cursada, no a las personas.',
    'Contá qué pasó y qué harías distinto, sin insultos ni acusaciones.',
  ],
  ['Cuidá los datos de todos.', 'Ni tuyos ni ajenos: nombres, DNI, legajos, teléfonos.'],
  ['Ayudá a aprender, no a zafar.', 'Explicar sí; hacer trabajos o exámenes por otra persona, no.'],
] as const;

const steps = [
  [
    'Alguien lo reporta',
    'Spam o repetido, insultos o acoso, datos personales, no relacionado con la materia, posiblemente engañoso u otro motivo.',
  ],
  [
    'Moderación lo revisa',
    'Decide si sigue visible o se retira. Con tres reportes de cuentas distintas en 48 horas, o uno por datos personales, se oculta mientras tanto. Solo cuentan los reportes de cuentas con el email verificado y más de 7 días de antigüedad.',
  ],
  [
    'Si se retira, ves la razón',
    'Te llega la razón y la fecha en Mis envíos, donde podés apelar. Los puntos de ese aporte se descuentan, y se devuelven si se restaura.',
  ],
] as const;

const sanctions = [
  ['Advertencia', 'Un aviso, en general junto con el primer retiro. No limita la cuenta.'],
  [
    'Silenciamiento',
    '7 días sin publicar, editar, reportar ni marcar «Me sirvió». Podés leer, descargar y guardar.',
  ],
  [
    'Suspensión',
    '7 días, 30 días o permanente, sin poder ingresar. La confirma un admin. El spam y las cuentas falsas pueden suspenderse de entrada.',
  ],
] as const;

const sections = [
  { id: 'principios', label: 'Lo principal', icon: Heart },
  { id: 'materiales', label: 'Materiales', icon: BookOpen },
  { id: 'experiencias', label: 'Reseñas y experiencias', icon: MessageSquare },
  { id: 'eventos', label: 'Eventos', icon: CalendarDays },
  { id: 'clasificados', label: 'Clasificados', icon: Tag },
  { id: 'convivencia', label: 'Convivencia', icon: Users },
  { id: 'moderacion', label: 'Si algo no cumple', icon: ShieldCheck },
  { id: 'sanciones', label: 'Sanciones', icon: ShieldCheck },
  { id: 'apelaciones', label: 'Apelaciones', icon: Scale },
] as const;

function DoList({ items, title }: { items: string[]; title: 'Sí' | 'No' }) {
  const Icon = title === 'Sí' ? Check : X;
  return (
    <div
      className={
        title === 'Sí'
          ? 'rounded-xl border border-success-ink/40 bg-pastel-green p-4'
          : 'rounded-xl border border-danger/30 bg-pastel-pink/30 p-4'
      }
    >
      <h3
        className={
          title === 'Sí'
            ? 'flex items-center gap-2 text-sm font-extrabold text-success-ink'
            : 'flex items-center gap-2 text-sm font-extrabold text-danger'
        }
      >
        <Icon aria-hidden="true" className="size-4" />
        {title}
      </h3>
      <ul className="mt-3 grid gap-3 text-sm leading-relaxed">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function Section({ children, title }: { children: React.ReactNode; title: string }) {
  const section = sections.find((entry) => entry.label === title)!;
  return (
    <HelpSection id={section.id} title={title} icon={section.icon}>
      {children}
    </HelpSection>
  );
}

/** Community rules in force (canvas «Normas», adapted to what exists today). */
export default function NormasPage() {
  return (
    <HelpShell
      title="Normas de la comunidad"
      lead="Entre estudiantes,"
      accent="con cuidado"
      art="gatoChecklist"
      description="DevsProject funciona porque cada persona comparte algo que le sirvió a otra. Si dudás, preguntate si lo que publicás ayuda a quien viene detrás."
    >
      <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
        <HelpIndex sections={sections} />
        <div className="min-w-0">
          <section
            id="principios"
            aria-labelledby="principios-heading"
            className="mb-8 scroll-mt-6 rounded-2xl border-[1.5px] border-foreground bg-pastel-lime p-5 shadow-pop-lg sm:p-6"
          >
            <h2 id="principios-heading" className="text-sm font-extrabold uppercase tracking-wider">
              Lo principal, en cuatro frases
            </h2>
            <ol className="mt-5 grid gap-5 sm:grid-cols-2">
              {principles.map(([title, detail], index) => (
                <li className="flex gap-3" key={title}>
                  <span className="w-8 shrink-0 text-3xl font-extrabold text-link">
                    {index + 1}
                  </span>
                  <p>
                    <strong className="mb-1 block">{title}</strong> {detail}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <Section title="Materiales">
            <div className="grid gap-3 sm:grid-cols-2">
              <DoList
                items={[
                  'Parciales, finales y recuperatorios, resueltos o no.',
                  'Apuntes, resúmenes y guías que hiciste vos.',
                  'Trabajos prácticos ya corregidos y devueltos.',
                ]}
                title="Sí"
              />
              <DoList
                items={[
                  'Nombres, DNI, legajos o firmas a la vista: tapalos antes de subir.',
                  'Libros o apuntes de otras personas completos, sin su permiso.',
                  'Enunciados de un examen que todavía se está tomando.',
                ]}
                title="No"
              />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Se publica al instante. Que esté publicado no significa que esté bien resuelto. Si
              alguien lo reporta, moderación lo revisa.
            </p>
          </Section>

          <Section title="Reseñas y experiencias">
            <div className="grid gap-3 sm:grid-cols-2">
              <DoList
                items={[
                  'Contar cómo fue la cursada o el final: ritmo, parciales, qué te sirvió.',
                  'Mencionar a quien da la materia para dar contexto.',
                  'Criticar cómo se dictó una materia, con argumentos.',
                ]}
                title="Sí"
              />
              <DoList
                items={[
                  'Insultos, burlas o acusaciones contra docentes o compañeros.',
                  'Nombres de compañeros o datos personales.',
                  'Inventar o exagerar para perjudicar a alguien.',
                ]}
                title="No"
              />
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Se publica al instante. Podés publicar como anónimo: se muestra «Anónimo» y no aparece
              en tu perfil. Moderación puede saber quién la escribió solo dejando registrado el
              motivo.
            </p>
          </Section>

          <Section title="Eventos">
            <div className="grid gap-3 sm:grid-cols-2">
              <DoList
                items={[
                  'Eventos reales y relacionados con la vida universitaria: charlas, talleres, competencias, tutorías o actividades del centro de estudiantes.',
                  'El link de inscripción o de pago de quien organiza, si hace falta.',
                ]}
                title="Sí"
              />
              <DoList
                items={[
                  'Publicidad de un negocio.',
                  'Repetir un evento que ya publicaste, con el mismo título y la misma primera fecha.',
                ]}
                title="No"
              />
            </div>
            <p className="leading-relaxed">
              DevsProject no toma inscripciones ni cobra nada: la inscripción y el pago, si los hay,
              se hacen en el link de quien organiza.
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Se publica al instante, salvo que necesite revisión previa: por ejemplo, si quien lo
              publica tiene 2 o más eventos retirados o si usa un link acortado (como bit.ly o
              tinyurl.com). Podés publicar hasta 5 eventos cada 24 horas; las ediciones no cuentan.
            </p>
          </Section>

          <Section title="Clasificados">
            <p className="leading-relaxed">
              Publicá avisos reales para vender o buscar cosas relacionadas con la vida
              universitaria, u ofrecer o buscar tutorías. Describí el estado y el precio con
              claridad. No publiques publicidad comercial, avisos repetidos ni datos personales en
              el texto o las fotos.
            </p>
            <p className="leading-relaxed">
              Usá el campo de contacto: solo se muestra a quien inicia sesión y elige Contactar.
              Acordá un encuentro en un lugar público y seguro. DevsProject no cobra ni gestiona
              pagos, reservas o entregas. Reportá los avisos sospechosos.
            </p>
            <p className="text-sm text-muted-foreground">
              Podés publicar hasta cinco avisos cada 24 horas; las ediciones no cuentan. Los avisos
              vencen a los 30 días y podés renovarlos en Mis envíos. Los enlaces acortados pueden
              requerir revisión previa. Publicar avisos no suma puntos.
            </p>
          </Section>

          <Section title="Convivencia">
            <p className="leading-relaxed">
              No se aceptan insultos, acoso, discriminación, spam ni contenido repetido. Tampoco se
              permite usar varias cuentas para sumar «Me sirvió» o puntos.
            </p>
          </Section>

          <Section title="Si algo no cumple">
            <ol className="grid gap-3 sm:grid-cols-3">
              {steps.map(([title, detail]) => (
                <li className="rounded-xl border-[1.5px] border-border bg-card p-4" key={title}>
                  <h3 className="font-extrabold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
                </li>
              ))}
            </ol>
            <p>
              <Link className={helpLink} href="/profile/me#mis-envios">
                Ver mis envíos
              </Link>
            </p>
          </Section>

          <Section title="Sanciones">
            <p className="leading-relaxed">
              Si alguien incumple las normas varias veces, moderación puede sancionar su cuenta. El
              sistema sugiere el paso según los retiros de los últimos 90 días, pero una sanción
              nunca se aplica sola: siempre la decide una persona y lleva su razón.
            </p>
            <ol className="grid gap-3 sm:grid-cols-3">
              {sanctions.map(([title, detail]) => (
                <li className="rounded-xl border-[1.5px] border-border bg-card p-4" key={title}>
                  <h3 className="font-extrabold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{detail}</p>
                </li>
              ))}
            </ol>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Mientras dura una sanción la ves arriba de cada página, con la razón y hasta cuándo.
              Un retiro que se restaura o se anula por apelación deja de contar.
            </p>
          </Section>

          <Section title="Apelaciones">
            <p className="leading-relaxed">
              Podés apelar un retiro o una sanción una vez, dentro de los 14 días, desde Mis envíos
              (o desde la pantalla de ingreso, si tu cuenta está suspendida). La revisa otra persona
              de moderación, nunca quien decidió, y su respuesta es final: siempre lleva una razón.
              Si la acepta, el contenido vuelve con sus puntos o la sanción se levanta.
            </p>
          </Section>
        </div>
      </div>
    </HelpShell>
  );
}
