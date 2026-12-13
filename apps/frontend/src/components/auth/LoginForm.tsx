'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { LockKeyhole } from 'lucide-react';
import { type SuspensionNotice, suspensionNoticeOf } from '@/lib/account-restriction';
import { authHrefForReturnPath, safeReturnPath } from '@/lib/auth-return-path';
import { SuspendedAccount } from './SuspendedAccount';
import { useAuthStore } from '@/stores/authStore';
import { AuthHero, PasswordInput } from './AuthPresentation';
import styles from './AuthPresentation.module.css';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuthStore((state) => state.login);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const redirect = searchParams.get('redirect');
  const [checkingSession, setCheckingSession] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [suspension, setSuspension] = useState<{
    notice: SuspensionNotice;
    credentials: { email: string; password: string };
  } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // The /admin proxy guard cannot see the refresh cookie, so an expired session lands
  // here. Check it on this page, which renews it, and send it back without credentials.
  // Sign-in waits for the check so a renewal cannot overwrite the cookies it sets.
  const finishSessionCheck = useEffectEvent(() => {
    if (useAuthStore.getState().user) router.replace(safeReturnPath(redirect));
    else setCheckingSession(false);
  });

  useEffect(() => {
    let active = true;
    void checkAuth().then(() => {
      if (active) finishSessionCheck();
    });
    return () => {
      active = false;
    };
  }, [checkAuth]);

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    try {
      await login(data);
      router.push(safeReturnPath(redirect));
    } catch (err: unknown) {
      const notice = suspensionNoticeOf(err);
      if (notice) {
        setSuspension({ notice, credentials: data });
        return;
      }
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      setServerError(message || 'Error al iniciar sesión');
    }
  };

  if (suspension) {
    return (
      <div className={styles.accountPage}>
        <SuspendedAccount credentials={suspension.credentials} notice={suspension.notice} />
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <AuthHero />
      <div>
        <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
          <div>
            <h2 className={styles.title}>Iniciar sesión</h2>
            <p className={styles.subtitle}>Con el email y la contraseña de tu cuenta.</p>
          </div>

          {searchParams.get('suspendida') === '1' ? (
            <p className={styles.error} role="status">
              Tu cuenta fue suspendida. Ingresá para ver el motivo y apelar.
            </p>
          ) : null}

          {serverError && (
            <div className={styles.error} role="alert">
              {serverError}
            </div>
          )}
          {searchParams.get('expired') === '1' ? (
            <p className={styles.info} role="status">
              Tu sesión venció. Iniciá sesión de nuevo para continuar.
            </p>
          ) : null}

          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={styles.input}
              placeholder="ana@ejemplo.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <span id="email-error" className={styles.fieldError} role="alert">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="password" className={styles.label}>
                Contraseña
              </label>
              <a
                href={authHrefForReturnPath('/auth/forgot-password', searchParams.get('redirect'))}
                className={styles.link}
              >
                ¿La olvidaste?
              </a>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              className={styles.input}
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password')}
            />
            {errors.password && (
              <span id="password-error" className={styles.fieldError} role="alert">
                {errors.password.message}
              </span>
            )}
          </div>

          <button
            type="submit"
            className={styles.submit}
            disabled={isSubmitting || checkingSession}
          >
            {isSubmitting ? 'Iniciando sesión...' : 'Iniciar sesión'}
          </button>

          <p className={styles.switch}>
            ¿Primera vez?{' '}
            <a
              href={authHrefForReturnPath('/auth/register', searchParams.get('redirect'))}
              className={styles.link}
            >
              Registrarse
            </a>
          </p>
        </form>
        <p className={styles.footnote}>
          <LockKeyhole aria-hidden="true" size={16} />
          Mirar materiales es libre. La cuenta sirve para subir, guardar y compartir experiencias.
        </p>
      </div>
    </div>
  );
}
