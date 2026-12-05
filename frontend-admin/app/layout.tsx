import type { ReactNode } from 'react';
import '@nusatronik/shared/ui/styles.css';

export const metadata = {
  title: 'Nusatronik Admin',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
