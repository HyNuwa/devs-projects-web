import type { Metadata } from 'next';
import { Caveat, Figtree } from 'next/font/google';
import './globals.css';
import { SkipLink } from '@/components/layout/SkipLink';
import { ToastProvider } from '@/components/ui';
import { UploadNavigationProvider } from '@/components/materials/UploadNavigationProvider';
import { AuthInitializer } from '@/components/auth/AuthInitializer';
import { OfflineNotice } from '@/components/layout/OfflineNotice';

// Figtree carries every piece of interface text; Caveat is only for handwritten
// accents. Both are variable fonts, self-hosted by next/font and exposed as the
// variables that --dp-font-sans and --dp-font-hand in styles/tokens.css consume.
const figtree = Figtree({
  variable: '--font-figtree',
  subsets: ['latin'],
  display: 'swap',
});

const caveat = Caveat({
  variable: '--font-caveat',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DevsProject · Comunidad estudiantil',
  description: 'Parciales, apuntes y experiencias compartidos por estudiantes.',
};

export default function RootLayout({
  children,
  upload,
}: Readonly<{
  children: React.ReactNode;
  upload: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${figtree.variable} ${caveat.variable}`}>
      <body>
        <SkipLink />
        <ToastProvider>
          <AuthInitializer />
          <UploadNavigationProvider>
            {children}
            {upload}
          </UploadNavigationProvider>
        </ToastProvider>
        <OfflineNotice />
      </body>
    </html>
  );
}
