import type { Metadata } from 'next';
import './globals.css';
import './theme.css';
import { AudioEngine } from '@/components/audio-player';
import { GlobalPlayer } from '@/components/global-player';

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
      <body>
        {children}
        <GlobalPlayer />
        <AudioEngine />
      </body>
    </html>
  );
}
