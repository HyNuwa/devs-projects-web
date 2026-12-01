import {
  BookOpen,
  CalendarDays,
  Tag,
  House,
  MessagesSquare,
  Upload,
  type LucideIcon,
} from 'lucide-react';

export type DestinationId =
  'inicio' | 'materias' | 'experiencias' | 'eventos' | 'clasificados' | 'subir';

export type Destination = {
  id: DestinationId;
  label: string;
  href: string;
  icon: LucideIcon;
  /**
   * Route patterns that make this destination current. `*` matches one segment,
   * `**` matches any remaining segments. When several destinations match, the most
   * specific pattern wins, so `/materias/<codigo>/resenar` belongs to Experiencias.
   */
  match: readonly string[];
};

// Menu order. Never list a destination without a working page.
export const primaryDestinations: readonly Destination[] = [
  { id: 'inicio', label: 'Inicio', href: '/', icon: House, match: ['/'] },
  {
    id: 'materias',
    label: 'Materias',
    href: '/universidades',
    icon: BookOpen,
    // The browsing steps, each materia and each material (openspec frontend/app-shell).
    match: ['/universidades', '/universidades/**', '/materias/*', '/materiales/*'],
  },
  {
    id: 'experiencias',
    label: 'Experiencias',
    href: '/experiencias',
    icon: MessagesSquare,
    match: [
      '/experiencias',
      '/experiencias/**',
      '/resenas',
      '/resenas/**',
      '/finales',
      '/finales/**',
      '/materias/*/resenar',
      '/materias/*/final',
    ],
  },
  // The listing, the calendar, each ficha and the author's publish and edit pages.
  {
    id: 'eventos',
    label: 'Eventos',
    href: '/eventos',
    icon: CalendarDays,
    match: ['/eventos', '/eventos/**'],
  },
  {
    id: 'clasificados',
    label: 'Clasificados',
    href: '/clasificados',
    icon: Tag,
    match: ['/clasificados', '/clasificados/**'],
  },
];

export const uploadDestination: Destination = {
  id: 'subir',
  label: 'Subir',
  href: '/materiales/nuevo',
  icon: Upload,
  match: ['/materiales/nuevo'],
};

const allDestinations = [...primaryDestinations, uploadDestination];

function segmentsOf(path: string) {
  return path.split('/').filter(Boolean);
}

/** Specificity of `pattern` against `path`, or -1 when it does not match. */
function matchScore(pattern: string, path: string[]) {
  const parts = segmentsOf(pattern);
  let score = 0;

  for (const [index, part] of parts.entries()) {
    if (part === '**') return index < path.length ? score : -1;
    if (index >= path.length) return -1;
    if (part === '*') score += 1;
    else if (part === path[index]) score += 2;
    else return -1;
  }

  return parts.length === path.length ? score : -1;
}

export function currentDestination(pathname: string): DestinationId | null {
  const path = segmentsOf(pathname);
  let best: { id: DestinationId; score: number } | null = null;

  for (const destination of allDestinations) {
    for (const pattern of destination.match) {
      const score = matchScore(pattern, path);
      if (score >= 0 && (best === null || score > best.score)) {
        best = { id: destination.id, score };
      }
    }
  }

  return best?.id ?? null;
}
