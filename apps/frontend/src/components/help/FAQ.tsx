'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronDown,
  MessageSquare,
  Search,
  ShieldCheck,
  Tag,
  UserRound,
} from 'lucide-react';

import { focusRing, Illustration } from '@/components/home/home-ui';
import { HelpShell, RelatedHelp, helpLink } from './HelpShell';

const groups = [
  {
    title: 'Cuenta',
    icon: UserRound,
    questions: [
      {
        question: '¿Necesito cuenta para ver materiales?',
        answer:
          'No. Buscar, mirar y descargar materiales es libre. La cuenta sirve para subir materiales, guardar contenido, marcar «Me sirvió» y publicar. Ingresás con tu cuenta y contraseña, sin inicio de sesión con redes sociales.',
      },
      {
        question: '¿Puedo cambiar mi carrera?',
        answer:
          'Sí. En Mi espacio → Configuración podés administrar tus carreras. La ubicación del encabezado sirve para elegir dónde estás buscando; no cambia tus carreras guardadas.',
      },
    ],
  },
  {
    title: 'Materiales',
    icon: BookOpen,
    questions: [
      {
        question: '¿Cuándo se ve lo que subo?',
        answer:
          'Se publica al pasar las comprobaciones automáticas, salvo que necesite revisión previa por riesgo. Que un material esté publicado no garantiza su corrección académica: contrastalo con la bibliografía y lo que se trabaja en tu cursada. Moderación interviene ante reportes.',
      },
      {
        question: '¿Qué pasa si subo algo con datos de otra persona?',
        answer:
          'Tapá nombres, DNI, legajos, firmas y otros datos personales antes de subirlo. Un reporte por datos personales puede ocultar el contenido mientras moderación lo revisa. Las normas explican qué se puede compartir.',
      },
    ],
  },
  {
    title: 'Reseñas y experiencias',
    icon: MessageSquare,
    questions: [
      {
        question: '¿Quién ve que una reseña anónima es mía?',
        answer:
          'La comunidad ve «Anónimo» y la publicación no aparece en tu perfil público ni suma puntos. Moderación solo puede consultar la autoría dejando registrado un motivo. Elegís el anonimato al publicar y no podés cambiarlo al editar.',
      },
      {
        question: '¿Puedo escribir varias reseñas de la misma materia?',
        answer:
          'Sí. Cada cursada se guarda como una reseña independiente, incluso en el mismo ciclo lectivo. Solo la primera reseña con nombre de cada materia y ciclo suma puntos. Las experiencias de final se cuentan por materia, mesa y año.',
      },
    ],
  },
  {
    title: 'Moderación',
    icon: ShieldCheck,
    questions: [
      {
        question: 'Me retiraron algo, ¿qué hago?',
        answer:
          'En Mis envíos podés consultar la razón y apelar una vez dentro de los 14 días. La apelación la revisa otra persona de moderación y su respuesta es final. Si suspendieron tu cuenta, también podés apelar desde la pantalla de ingreso.',
      },
      {
        question: '¿Sé quién me reportó?',
        answer:
          'No. La identidad de quien reporta no se muestra a quien publicó el contenido. Lo que recibís es la decisión de moderación y su razón, no los datos de otras personas.',
      },
    ],
  },
  {
    title: 'Clasificados y eventos',
    icon: Tag,
    questions: [
      {
        question: '¿DevsProject cobra algo?',
        answer:
          'DevsProject no cobra ni gestiona pagos, reservas o entregas. En clasificados, el acuerdo es entre las personas. Si un evento requiere inscripción o pago, se hace en el enlace de quien lo organiza.',
      },
      {
        question: '¿Cómo contacto a quien publicó un clasificado?',
        answer:
          'Iniciá sesión y elegí «Contactar» en el aviso para ver el canal que indicó quien publica. El contacto no se muestra antes de que lo pidas. Acordá los encuentros en lugares públicos y seguros.',
      },
      {
        question: '¿Se ve quién marcó «Me interesa» en un evento?',
        answer:
          'No se muestran las identidades de quienes marcaron «Me interesa», ni a quien organiza ni a moderación. Solo se muestra la cantidad. Guardar un evento es privado y no cambia ese número.',
      },
    ],
  },
] as const;

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
    .trim();
}

export function FAQ() {
  const [query, setQuery] = useState('');
  const term = normalize(query);
  const filtered = groups
    .map((group) => ({
      ...group,
      questions: group.questions.filter(({ question, answer }) =>
        normalize(`${question} ${answer}`).includes(term),
      ),
    }))
    .filter((group) => group.questions.length > 0);
  const count = filtered.reduce((total, group) => total + group.questions.length, 0);

  return (
    <HelpShell
      title="Preguntas frecuentes"
      lead="Preguntas"
      accent="frecuentes"
      art="gatoIdea"
      description="Lo que más nos preguntan sobre cuentas, materiales, reseñas y moderación."
    >
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <form
            role="search"
            onSubmit={(event) => event.preventDefault()}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-4 size-5"
              />
              <input
                aria-label="Buscá tu pregunta"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscá tu pregunta"
                className={`min-h-14 w-full min-w-0 rounded-xl border-[1.5px] border-foreground bg-card pl-12 pr-3 text-base placeholder:text-muted-foreground ${focusRing}`}
              />
            </div>
            <button
              type="submit"
              className={`min-h-11 rounded-lg border-[1.5px] border-foreground bg-primary px-4 text-sm font-bold text-primary-foreground ${focusRing}`}
            >
              Buscar
            </button>
          </form>
          <p role="status" className="sr-only">
            {count} {count === 1 ? 'pregunta encontrada' : 'preguntas encontradas'}
          </p>
          {count === 0 ? (
            <section className="rounded-2xl border-[1.5px] border-foreground bg-card p-6">
              <h2 className="text-xl font-extrabold text-balance">No encontramos esa pregunta</h2>
              <p className="mt-3 text-secondary-foreground">
                Probá con otra palabra o volvé a todas las preguntas.
              </p>
              <button
                onClick={() => setQuery('')}
                type="button"
                className={`${helpLink} mt-4 px-2`}
              >
                Ver todas las preguntas
              </button>
            </section>
          ) : (
            filtered.map(({ title, icon: Icon, questions }) => (
              <section
                key={title}
                aria-label={title}
                className="min-w-0 rounded-2xl border-[1.5px] border-foreground bg-card px-5 pb-2 pt-4 sm:px-6"
              >
                <h2 className="mb-3 flex items-center gap-3 text-xl font-extrabold text-balance">
                  <span className="grid size-10 place-items-center rounded-xl border-[1.5px] border-foreground bg-secondary">
                    <Icon aria-hidden="true" className="size-5 text-link" />
                  </span>
                  {title}
                </h2>
                {questions.map(({ question, answer }, index) => (
                  <details
                    key={question}
                    open={term ? true : title === 'Cuenta' && index === 0}
                    className="group border-t border-line py-2"
                  >
                    <summary
                      className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-2 font-extrabold [&::-webkit-details-marker]:hidden ${focusRing}`}
                    >
                      {question}
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 group-open:rotate-180"
                      />
                    </summary>
                    <p className="pb-3 pt-1 text-base leading-relaxed text-secondary-foreground">
                      {answer}
                    </p>
                  </details>
                ))}
              </section>
            ))
          )}
        </div>
        <aside className="grid gap-4">
          <RelatedHelp includeTerms />
          <div className="grid grid-cols-[minmax(0,1fr)_100px] items-end gap-3 overflow-hidden rounded-2xl border-[1.5px] border-foreground bg-pastel-pink p-5">
            <div>
              <h2 className="text-xl font-extrabold text-balance">Antes de compartir</h2>
              <p className="mt-3 text-sm leading-relaxed">
                Cuidemos lo que construimos entre estudiantes.
              </p>
              <Link href="/normas" className={`${helpLink} mt-3`}>
                Leé las normas
              </Link>
            </div>
            <Illustration name="gatoBocadillo" className="h-auto w-full" sizes="100px" />
          </div>
        </aside>
      </div>
    </HelpShell>
  );
}
