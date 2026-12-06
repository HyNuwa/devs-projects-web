'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Info, KeyRound, Mail } from 'lucide-react';
import { useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { authHrefForReturnPath, safeReturnPath } from '@/lib/auth-return-path';
import { AccountIllustration } from './AuthPresentation';
import styles from './AuthPresentation.module.css';

const forgotPasswordSchema = z.object({
  email: z.string().email('Email inválido'),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const loginHref = authHrefForReturnPath('/auth/login', redirect);
  const { addToast } = useToast();
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    try {
      await api.post('/auth/forgot-password', {
        email: data.email,
        ...(redirect ? { redirect: safeReturnPath(redirect) } : {}),
      });
      setSubmitted(true);
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      addToast(message || 'Error al enviar el correo de recuperación', 'error');
    }
  };

  if (submitted) {
    return (
      <div className={styles.accountPage}>
        <div className={styles.form}>
          <AccountIllustration>
            <Mail aria-hidden="true" />
          </AccountIllustration>
          <h1 className={styles.title}>Revisá tu email</h1>
          <div className={styles.success} role="status">
            Si el email existe, recibirás instrucciones para restablecer tu contraseña.
          </div>
          <a href={loginHref} className={styles.submitLink}>
            Volver a iniciar sesión
          </a>
          <p className={styles.info}>
            <Info aria-hidden="true" size={20} />
            ¿No llega? Revisá spam o promociones. Mientras tanto podés seguir mirando materiales.
          </p>
          <Link href="/universidades" className={styles.link}>
            Explorar materias
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.accountPage}>
      <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
        <AccountIllustration>
          <KeyRound aria-hidden="true" />
        </AccountIllustration>
        <h1 className={styles.title}>¿Olvidaste tu contraseña?</h1>
        <p className={styles.subtitle}>
          Ingresá tu email y te enviaremos instrucciones para restablecer tu contraseña.
        </p>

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

        <button type="submit" className={styles.submit} disabled={isSubmitting}>
          {isSubmitting ? 'Enviando...' : 'Enviar instrucciones'}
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
