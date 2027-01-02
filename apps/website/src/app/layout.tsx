import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './styles.css';

export const metadata: Metadata = {
  title: {
    default: 'Botz Cloud — WhatsApp Bot Workflows in the Cloud',
    template: '%s | Botz Cloud',
  },
  description:
    'Botz Cloud is a cloud platform for creating and operating user-configured virtual bot setups through one dedicated Master Bot number.',
  applicationName: 'Botz Cloud',
  openGraph: {
    title: 'Botz Cloud — WhatsApp Bot Workflows in the Cloud',
    description:
      'Bring your configured WhatsApp bot workflows together through one dedicated Master Bot.',
    type: 'website',
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
