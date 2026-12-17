import type { Metadata, Viewport } from 'next';
import './globals.css';
import './theme.css';
import { AudioEngine } from '@/components/audio-player';
import { GlobalPlayer } from '@/components/global-player';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'Phumtify',
  description: 'Personal self-hosted music library by Phumtify',
  manifest: '/Phumtify/manifest.json',
  icons: {
    icon: '/Phumtify/phumtify-logo-192.png',
    apple: '/Phumtify/phumtify-logo.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Phumtify',
    statusBarStyle: 'black-translucent',
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        {children}
        <GlobalPlayer />
        <AudioEngine />
      </body>
    </html>
  );
}
