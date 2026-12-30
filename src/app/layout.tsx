import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MAVITAI — Rede Social & Aplicativo Fitness',
  description:
    'Sua rede social fitness com IA, recompensas em Mavicoins e vídeos curtos.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon-192.png',
    shortcut: '/icon-192.png',
    apple: '/icon-180.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Mavitai',
    statusBarStyle: 'default',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body
        className={`${inter.className} bg-slate-900 text-slate-900 min-h-screen overflow-y-auto`}
      >
        {children}
      </body>
    </html>
  );
}