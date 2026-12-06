import './globals.css';
import type { ReactNode } from 'react';
export const metadata = { title: 'Life Zoom — Explore to atoms', description: 'Explore living worlds, follow your own path through matter, and discover molecules, atoms and nuclei. English and Urdu.' };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (<html lang="en">
      <body>{children}</body>
    </html>);
}
