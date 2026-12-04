'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { type SuspensionNotice, suspensionNoticeOf } from '@/lib/account-restriction';
import { authHrefForReturnPath, safeReturnPath } from '@/lib/auth-return-path';
import { SuspendedAccount } from './SuspendedAccount';
import { useAuthStore } from '@/stores/authStore';
import styles from './LoginForm.module.css';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuthStore((state) => state.login);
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

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    try {
      await login(data);
      router.push(safeReturnPath(searchParams.get('redirect')));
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
      <div className={styles.pageContainer}>
        <SuspendedAccount credentials={suspension.credentials} notice={suspension.notice} />
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        <h1 className={styles.title}>Iniciar Sesión</h1>

        {searchParams.get('suspendida') === '1' ? (
          <p className={styles.error} role="status">
            Tu cuenta fue suspendida. Ingresá para ver el motivo y apelar.
          </p>
        ) : null}

        {serverError && <div className={styles.error}>{serverError}</div>}

        <div className={styles.field}>
          <label htmlFor="email" className={styles.label}>
            Email
          </label>
          <input
            id="email"
            type="email"
            className={styles.input}
            placeholder="tu@email.com"
            {...register('email')}
          />
          {errors.email && <span className={styles.fieldError}>{errors.email.message}</span>}
        </div>

        <div className={styles.field}>
          <label htmlFor="password" className={styles.label}>
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            className={styles.input}
            placeholder="••••••••"
            {...register('password')}
          />
          {errors.password && <span className={styles.fieldError}>{errors.password.message}</span>}
        </div>

        <p className={styles.switch}>
          ¿Olvidaste tu contraseña?{' '}
          <a
            href={authHrefForReturnPath('/auth/forgot-password', searchParams.get('redirect'))}
            className={styles.link}
          >
            Recuperar
          </a>
        </p>

        <button type="submit" className={styles.submit} disabled={isSubmitting}>
          {isSubmitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}
        </button>

        <p className={styles.switch}>
          ¿No tienes cuenta?{' '}
          <a
            href={authHrefForReturnPath('/auth/register', searchParams.get('redirect'))}
            className={styles.link}
          >
            Registrarse
          </a>
        </p>
      </form>
    </div>
  );
}
