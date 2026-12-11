import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed, Barlow_Semi_Condensed } from 'next/font/google';
import './globals.css';

const barlow = Barlow({
  variable: '--font-barlow',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

const barlowSemi = Barlow_Semi_Condensed({
  variable: '--font-barlow-semi',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
});

const barlowCondensed = Barlow_Condensed({
  variable: '--font-barlow-condensed',
  subsets: ['latin'],
  weight: ['600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Ma flotte', template: '%s | Ma flotte' },
  description: 'Suivi des camions, entretiens, carburant et chauffeurs.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#f3f5f7',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${barlow.variable} ${barlowSemi.variable} ${barlowCondensed.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
