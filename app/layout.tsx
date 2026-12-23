import type { Metadata, Viewport } from 'next';
import { Schibsted_Grotesk } from 'next/font/google';
import './globals.css';

const font = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font' });

export const metadata: Metadata = {
  title: 'BriefReady: what can I safely put in the estimate?',
  description: 'Paste a client’s website request. See what they asked for, what is vague and what nobody has decided, with their own words beside each point.',
};
export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
