'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound, Link2Off } from 'lucide-react';
import { useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { authHrefForReturnPath } from '@/lib/auth-return-path';
import { AccountIllustration, PasswordInput, PasswordRequirements } from './AuthPresentation';
import styles from './AuthPresentation.module.css';

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Mínimo 8 caracteres')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9])/,
        'Debe contener mayúscula, minúscula, número y carácter especial',
      ),
    confirmPassword: z.string().min(8, 'Confirma tu contraseña'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmPassword'],
  });

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const loginHref = authHrefForReturnPath('/auth/login', redirect);
  const { addToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [expiredMessage, setExpiredMessage] = useState<string | null>(null);

  const token = searchParams.get('token');

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const password = useWatch({ control, name: 'password', defaultValue: '' });

  if (!token || expiredMessage) {
    return (
      <div className={styles.accountPage}>
        <div className={styles.form}>
          <AccountIllustration invalid>
            <Link2Off aria-hidden="true" />
          </AccountIllustration>
          <h1 className={styles.title}>Enlace inválido</h1>
          <div className={styles.error} role="alert">
            {expiredMessage ||
              'El enlace de restablecimiento de contraseña es inválido o ha expirado. Solicita uno nuevo para continuar.'}
          </div>
          <a
            href={authHrefForReturnPath('/auth/forgot-password', redirect)}
            className={styles.submitLink}
          >
            Pedir uno nuevo
          </a>
          <p className={styles.switch}>
            ¿Ya tenés cuenta?{' '}
            <a href={loginHref} className={styles.link}>
              Iniciar sesión
            </a>
          </p>
        </div>
      </div>
    );
  }

  const onSubmit = async (data: ResetPasswordFormData) => {
    setServerError(null);
    try {
      await api.post('/auth/reset-password', {
        token,
        password: data.password,
      });
      addToast('Contraseña actualizada correctamente', 'success');
      router.push(loginHref);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      addToast(message || 'Error al restablecer la contraseña', 'error');
      if (
        err &&
        typeof err === 'object' &&
        'response' in err &&
        (err as { response?: { status?: number } }).response?.status === 400 &&
        (message === 'Token de recuperación inválido' ||
          message === 'Token de recuperación expirado')
      ) {
        setExpiredMessage(
          message || 'El enlace de restablecimiento de contraseña es inválido o ha expirado.',
        );
      }
    }
  };

  return (
    <div className={styles.accountPage}>
      <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        <AccountIllustration>
          <KeyRound aria-hidden="true" />
        </AccountIllustration>
        <h1 className={styles.title}>Elegí una contraseña nueva</h1>
        <p className={styles.subtitle}>Después de guardarla, volvé a iniciar sesión.</p>

        {serverError && <div className={styles.error}>{serverError}</div>}

        <div className={styles.field}>
          <label htmlFor="password" className={styles.label}>
            Nueva contraseña
          </label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            className={styles.input}
            placeholder="••••••••"
            aria-invalid={!!errors.password}
            aria-describedby="password-requirements password-error"
            {...register('password')}
          />
          <PasswordRequirements password={password} />
          <span
            id="password-error"
            className={styles.fieldError}
            role={errors.password ? 'alert' : undefined}
          >
            {errors.password?.message}
          </span>
        </div>

        <div className={styles.field}>
          <label htmlFor="confirmPassword" className={styles.label}>
            Confirmar contraseña
          </label>
          <PasswordInput
            id="confirmPassword"
            confirmation
            autoComplete="new-password"
            className={styles.input}
            placeholder="••••••••"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <span id="confirm-error" className={styles.fieldError} role="alert">
              {errors.confirmPassword.message}
            </span>
          )}
        </div>

        <button type="submit" className={styles.submit} disabled={isSubmitting}>
          {isSubmitting ? 'Restableciendo...' : 'Restablecer contraseña'}
        </button>

        <p className={styles.switch}>
          ¿Ya tenés cuenta?{' '}
          <a href={loginHref} className={styles.link}>
            Iniciar sesión
          </a>
        </p>
      </form>
    </div>
  );
}
