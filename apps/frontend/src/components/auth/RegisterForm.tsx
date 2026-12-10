'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { authHrefForReturnPath } from '@/lib/auth-return-path';
import { onboardingHref } from '@/lib/onboarding-client';
import { useAuthStore } from '@/stores/authStore';
import {
  AuthHero,
  PasswordInput,
  PasswordRequirements,
  RegistrationSteps,
} from './AuthPresentation';
import styles from './AuthPresentation.module.css';

const registerSchema = z
  .object({
    username: z.string().min(3, 'Mínimo 3 caracteres').max(30, 'Máximo 30 caracteres'),
    email: z.string().email('Email inválido'),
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

type RegisterFormData = z.infer<typeof registerSchema>;

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const register = useAuthStore((state) => state.register);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register: registerField,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const password = useWatch({ control, name: 'password', defaultValue: '' });

  const onSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    try {
      await register({
        username: data.username,
        email: data.email,
        password: data.password,
      });
      router.push(onboardingHref(searchParams.get('redirect')));
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      setServerError(message || 'Error al registrarse');
    }
  };

  return (
    <div className={`${styles.pageContainer} ${styles.registration}`}>
      <AuthHero registration />
      <div>
        <RegistrationSteps />
        <form onSubmit={handleSubmit(onSubmit)} className={styles.form}>
          <div>
            <h2 className={styles.title}>Creá tu cuenta</h2>
            <p className={styles.subtitle}>Es gratis. Empezá con tus datos de acceso.</p>
          </div>

          {serverError && (
            <div className={styles.error} role="alert">
              {serverError}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="username" className={styles.label}>
              Nombre de usuario
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              className={styles.input}
              placeholder="ana.rojas"
              aria-invalid={!!errors.username}
              aria-describedby="username-help username-error"
              {...registerField('username')}
            />
            <p id="username-help" className={styles.subtitle}>
              De 3 a 30 caracteres. Es el nombre de tu perfil público.
            </p>
            <span
              id="username-error"
              className={styles.fieldError}
              role={errors.username ? 'alert' : undefined}
            >
              {errors.username?.message}
            </span>
          </div>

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
              {...registerField('email')}
            />
            {errors.email && (
              <span id="email-error" className={styles.fieldError} role="alert">
                {errors.email.message}
              </span>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>
              Contraseña
            </label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              className={styles.input}
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              aria-describedby="password-requirements password-error"
              {...registerField('password')}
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
              {...registerField('confirmPassword')}
            />
            {errors.confirmPassword && (
              <span id="confirm-error" className={styles.fieldError} role="alert">
                {errors.confirmPassword.message}
              </span>
            )}
          </div>

          <p className={styles.switch}>
            Conocé las{' '}
            <Link href="/normas" className={styles.link}>
              normas de la comunidad
            </Link>
            .
          </p>
          <button type="submit" className={styles.submit} disabled={isSubmitting}>
            {isSubmitting ? 'Creando cuenta...' : 'Crear cuenta'}
          </button>

          <p className={styles.switch}>
            ¿Ya tenés cuenta?{' '}
            <a
              href={authHrefForReturnPath('/auth/login', searchParams.get('redirect'))}
              className={styles.link}
            >
              Iniciar sesión
            </a>
          </p>
        </form>
      </div>
    </div>
  );
}
