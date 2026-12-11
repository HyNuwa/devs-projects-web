'use client';

import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ArrowUp,
  Check,
  Circle,
  Eye,
  EyeOff,
  LockKeyhole,
  PencilLine,
  ShieldCheck,
} from 'lucide-react';

import { Illustration } from '@/components/home/home-ui';
import { SectionEyebrow } from '@/components/home/home-ui';
import styles from './AuthPresentation.module.css';

export function AuthHero({ registration = false }: { registration?: boolean }) {
  return (
    <aside className={styles.hero}>
      <div className={styles.heroIntro}>
        <SectionEyebrow className="mb-4 text-sm">
          {registration ? 'PASO 1 DE 3' : 'COMUNIDAD ESTUDIANTIL'}
        </SectionEyebrow>
        <h1 className={styles.heroTitle}>
          {registration ? (
            <>
              Sumate a la
              <br />
              <span>comunidad</span>
            </>
          ) : (
            <>
              Hola de
              <br />
              <span>nuevo</span>
            </>
          )}
          <span aria-hidden="true" className={styles.dot}>
            .
          </span>
        </h1>
        <p className={styles.heroCopy}>
          {registration
            ? 'Un lugar para compartir apuntes, parciales y experiencias entre estudiantes.'
            : 'Los materiales y las experiencias de la comunidad te están esperando.'}
        </p>
        <ul className={styles.benefits} aria-label="Con tu cuenta">
          {registration ? (
            <>
              <li>
                <LockKeyhole aria-hidden="true" />
                <span>Guardá materiales para volver a encontrarlos.</span>
              </li>
              <li>
                <PencilLine aria-hidden="true" />
                <span>Podés publicar reseñas como anónimo.</span>
              </li>
              <li>
                <ShieldCheck aria-hidden="true" />
                <span>No mostramos tu email en tu perfil público.</span>
              </li>
            </>
          ) : (
            <>
              <li>
                <LockKeyhole aria-hidden="true" />
                <span>Guardá los materiales que te sirven.</span>
              </li>
              <li>
                <PencilLine aria-hidden="true" />
                <span>Contá cómo te fue en una cursada o en un final.</span>
              </li>
              <li>
                <ArrowUp aria-hidden="true" />
                <span>Subí lo que a vos te hubiera servido.</span>
              </li>
            </>
          )}
        </ul>
      </div>
      <Illustration
        className={styles.heroArt}
        name={registration ? 'gatoBocadillo' : 'heroMochila'}
        sizes="(min-width: 1024px) 330px, 140px"
        preload
      />
    </aside>
  );
}

export function RegistrationSteps() {
  return (
    <ol className={styles.steps} aria-label="Pasos para participar">
      <li aria-current="step">
        <span>1</span>Tu cuenta
      </li>
      <li>
        <span>2</span>Verificá tu email
      </li>
      <li>
        <span>3</span>Participá
      </li>
    </ol>
  );
}

export function PasswordInput({
  confirmation = false,
  ...props
}: ComponentProps<'input'> & { confirmation?: boolean }) {
  const [visible, setVisible] = useState(false);
  const subject = confirmation ? 'confirmación' : 'contraseña';
  return (
    <div className={styles.password}>
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        aria-controls={props.id}
        aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${subject}`}
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <EyeOff aria-hidden="true" size={16} /> : <Eye aria-hidden="true" size={16} />}
        <span>{visible ? 'Ocultar' : 'Mostrar'}</span>
      </button>
    </div>
  );
}

export function PasswordRequirements({ password }: { password: string }) {
  const rules = [
    ['8 caracteres o más', password.length >= 8],
    ['Una mayúscula', /[A-Z]/.test(password)],
    ['Una minúscula', /[a-z]/.test(password)],
    ['Un número', /\d/.test(password)],
    ['Un símbolo', /[^a-zA-Z0-9]/.test(password)],
  ] as const;
  return (
    <ul
      id="password-requirements"
      className={styles.requirements}
      aria-label="Requisitos de la contraseña"
    >
      {rules.map(([label, met]) => (
        <li key={label} data-met={met}>
          {met ? <Check aria-hidden="true" size={16} /> : <Circle aria-hidden="true" size={16} />}
          <span className="sr-only">{met ? 'Cumplido: ' : 'Pendiente: '}</span>
          {label}
        </li>
      ))}
    </ul>
  );
}

export function AccountIllustration({
  children,
  invalid = false,
}: {
  children: ReactNode;
  invalid?: boolean;
}) {
  return (
    <div className={styles.accountArt}>
      <Illustration
        name={invalid ? 'gatoMapa' : 'gatoChecklist'}
        sizes="160px"
        className={styles.accountCat}
      />
      <span className={styles.accountIcon} aria-hidden="true">
        {children}
      </span>
    </div>
  );
}
