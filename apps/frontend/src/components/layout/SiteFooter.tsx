import Link from 'next/link';

import { primaryDestinations, uploadDestination } from './navigation';

// White focus ring: the shared blue ring would vanish on the blue band.
const focusRing =
  'outline-none focus-visible:ring-[3px] focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary';
const linkClassName = `inline-flex min-h-11 min-w-11 items-center rounded-sm underline-offset-4 hover:underline ${focusRing}`;

/**
 * The concept's blue wave footer. It keeps the content the app shell requires:
 * brand, community description, destinations, Subir material, help links and the year.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto font-sans">
      <svg
        aria-hidden="true"
        className="block h-8 w-full text-primary sm:h-[46px]"
        data-slot="footer-wave"
        focusable="false"
        preserveAspectRatio="none"
        viewBox="0 0 1440 46"
      >
        <path
          d="M0,46 L0,22 C 220,-2 430,36 720,20 C 1000,6 1240,38 1440,10 L1440,46 Z"
          fill="currentColor"
        />
      </svg>
      <div className="bg-primary text-primary-foreground" data-slot="footer-body">
        <div className="page-container grid gap-6 pb-8 pt-2 lg:grid-cols-[minmax(12rem,1fr)_minmax(0,auto)] lg:items-center lg:gap-x-10">
          <div className="min-w-0">
            <Link
              className={`gap-2.5 text-xl font-extrabold tracking-[-0.035em] ${linkClassName} hover:no-underline`}
              href="/"
            >
              <svg
                aria-hidden="true"
                className="size-6"
                fill="none"
                focusable="false"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.9"
                viewBox="0 0 24 24"
              >
                <path d="M3 5.5A1.5 1.5 0 0 1 4.5 4H9a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H3z" />
                <path d="M21 5.5A1.5 1.5 0 0 0 19.5 4H15a3 3 0 0 0-3 3v12a2.5 2.5 0 0 1 2.5-2.5H21z" />
              </svg>
              DevsProject
            </Link>
            <p className="mt-1 max-w-md text-sm font-medium leading-relaxed">
              Parciales, apuntes y experiencias de la comunidad estudiantil. Entre todos, llegamos
              más lejos.
            </p>
          </div>
          <nav aria-label="Explorar DevsProject">
            <ul className="grid grid-cols-2 gap-x-8 text-sm font-semibold sm:flex sm:flex-wrap sm:gap-x-6">
              {primaryDestinations.map(({ href, id, label }) => (
                <li key={id}>
                  <Link className={linkClassName} href={href}>
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <Link className={`${linkClassName} font-extrabold`} href={uploadDestination.href}>
                  Subir material
                </Link>
              </li>
              <li>
                <Link className={linkClassName} href="/normas">
                  Normas
                </Link>
              </li>
              <li>
                <Link className={linkClassName} href="/ayuda/preguntas-frecuentes">
                  Preguntas frecuentes
                </Link>
              </li>
              <li>
                <Link className={linkClassName} href="/ayuda/terminos">
                  Términos y privacidad
                </Link>
              </li>
            </ul>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-primary-foreground/30 pt-5 lg:col-span-2">
            <p className="text-sm font-medium">© {new Date().getFullYear()} DevsProject</p>
            {/* Decorative handwritten note from the concept; Caveat never carries information. */}
            <p
              aria-hidden="true"
              className="-rotate-3 font-hand text-[1.3rem] font-bold leading-none text-background"
            >
              compartir también es hacer facultad
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
