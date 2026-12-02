import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service';

function service() {
  const mail = new MailService({
    get: (_key: string, fallback?: unknown) => fallback,
  } as ConfigService);
  const send = vi
    .spyOn(
      mail as unknown as {
        send: (to: string, subject: string, html: string) => Promise<void>;
      },
      'send',
    )
    .mockResolvedValue();
  return { mail, send };
}

describe('password reset email return destination', () => {
  it('keeps a local path, query and fragment encoded inside the reset link', async () => {
    const { mail, send } = service();
    const redirect = '/materiales/nuevo?subjectId=sub-1#archivo';
    await mail.sendPasswordResetEmail(
      'a@example.test',
      'ana',
      'reset-test-token',
      redirect,
    );
    const html = send.mock.calls[0][2];
    const href = html.match(/href="([^"]+)"/)?.[1].replaceAll('&amp;', '&');
    const url = new URL(href!);
    expect(url.origin).toBe('http://localhost:3000');
    expect(url.pathname).toBe('/auth/reset-password');
    expect(url.searchParams.get('token')).toBe('reset-test-token');
    expect(url.searchParams.get('redirect')).toBe(redirect);
  });

  it.each([
    undefined,
    'https://untrusted.example',
    '//untrusted.example',
    '/\\untrusted.example',
    '/safe/..//untrusted.example',
    '/\n/[',
  ])('ignores an absent or unsafe destination: %s', async (redirect) => {
    const { mail, send } = service();
    await mail.sendPasswordResetEmail(
      'a@example.test',
      'ana',
      'reset-test-token',
      redirect,
    );
    const html = send.mock.calls[0][2];
    expect(html).toContain(
      'http://localhost:3000/auth/reset-password?token=reset-test-token',
    );
    expect(html).not.toContain('redirect=');
    expect(html).not.toContain('untrusted');
  });
});
