import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

/**
 * What a mail failure may log: its kind and SMTP codes. `message` and
 * `response` can quote the recipient, so they are left out
 * (openspec security/authentication).
 */
export function mailError(err: unknown) {
  const { name, code, responseCode } = (err ?? {}) as {
    name?: unknown;
    code?: unknown;
    responseCode?: unknown;
  };
  return { name, code, responseCode };
}

/** Text written by people (carrera names, reasons) goes into the HTML escaped. */
export function escapeHtml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private configService: ConfigService) {
    const isProduction =
      this.configService.get<string>('app.nodeEnv', 'development') ===
      'production';

    if (isProduction) {
      this.transporter = nodemailer.createTransport({
        host: this.configService.get<string>('mail.smtpHost'),
        port: this.configService.get<number>('mail.smtpPort', 587),
        secure: false,
        auth: {
          user: this.configService.get<string>('mail.smtpUser'),
          pass: this.configService.get<string>('mail.smtpPass'),
        },
      });
    }
  }

  private get frontendUrl(): string {
    return this.configService.get<string>(
      'app.frontendUrl',
      'http://localhost:3000',
    );
  }

  private async send(to: string, subject: string, html: string) {
    const isProduction =
      this.configService.get<string>('app.nodeEnv', 'development') ===
      'production';

    const from = this.configService.get<string>(
      'mail.fromEmail',
      'noreply@devsproject.local',
    );

    if (!isProduction) {
      this.logger.log('====================================');
      this.logger.log('📧 Email to: <destinatario oculto>');
      this.logger.log(`Subject: ${subject}`);
      this.logger.log(`From: ${from}`);
      this.logger.log(html);
      this.logger.log('====================================');
      return;
    }

    if (!this.transporter) {
      throw new Error('Mail transporter not configured');
    }

    await this.transporter.sendMail({
      from,
      to,
      subject,
      html,
    });
  }

  async sendVerificationEmail(to: string, username: string, token: string) {
    const link = `${this.frontendUrl}/auth/verify-email?token=${token}`;

    await this.send(
      to,
      'Verifica tu cuenta en DEVs Project',
      `
        <h1>Bienvenido a DEVs Project, ${username}</h1>
        <p>Hacé clic en el siguiente enlace para verificar tu cuenta:</p>
        <p><a href="${link}">${link}</a></p>
        <p>Si no creaste esta cuenta, ignorá este mensaje.</p>
      `,
    );
  }

  async sendPasswordResetEmail(
    to: string,
    username: string,
    token: string,
    redirect?: string,
  ) {
    const url = new URL(`${this.frontendUrl}/auth/reset-password`);
    url.searchParams.set('token', token);
    if (
      redirect?.startsWith('/') &&
      !redirect.startsWith('//') &&
      !redirect.includes('\\')
    ) {
      try {
        const local = new URL(redirect, this.frontendUrl);
        if (local.origin === url.origin && !local.pathname.startsWith('//')) {
          url.searchParams.set(
            'redirect',
            `${local.pathname}${local.search}${local.hash}`,
          );
        }
      } catch {
        // An invalid return destination must not prevent password recovery.
      }
    }
    const link = escapeHtml(url.toString());

    await this.send(
      to,
      'Recuperación de contraseña - DEVs Project',
      `
        <h1>Hola, ${username}</h1>
        <p>Hacé clic en el siguiente enlace para restablecer tu contraseña:</p>
        <p><a href="${link}">${link}</a></p>
        <p>Este enlace expira en 1 hora. Si no solicitaste el cambio, ignorá este mensaje.</p>
      `,
    );
  }

  /** A solicitud de carrera was rejected (openspec academic-structure/career-requests). */
  async sendCareerRequestRejected(
    to: string,
    username: string,
    careerName: string,
    reason: string,
  ) {
    const link = `${this.frontendUrl}/profile/me#mis-solicitudes`;
    await this.send(
      to,
      'Tu solicitud de carrera - DEVs Project',
      `
        <h1>Hola, ${escapeHtml(username)}</h1>
        <p>No vamos a sumar «${escapeHtml(careerName)}» por ahora. El motivo:</p>
        <blockquote>${escapeHtml(reason)}</blockquote>
        <p>Podés ver tus solicitudes en <a href="${link}">Mis solicitudes</a>.</p>
      `,
    );
  }

  /** The carrera of a solicitud is now public; `careerPath` starts with /universidades. */
  async sendCareerPublished(
    to: string,
    username: string,
    careerName: string,
    careerPath: string,
  ) {
    const career = `${this.frontendUrl}${careerPath}`;
    const declare = `${this.frontendUrl}/profile/me#mi-carrera`;
    await this.send(
      to,
      `Ya está ${careerName} en DEVs Project`,
      `
        <h1>Hola, ${escapeHtml(username)}</h1>
        <p>Cargamos «${escapeHtml(careerName)}», la carrera que pediste.</p>
        <p><a href="${career}">Ver la carrera</a></p>
        <p>Si la cursás, declarala en <a href="${declare}">Mi carrera</a>.</p>
      `,
    );
  }
}
