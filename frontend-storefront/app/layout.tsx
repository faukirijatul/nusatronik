import type { ReactNode } from 'react';
import '@nusatronik/shared/ui/styles.css';

export const metadata = {
  title: 'Nusatronik',
  description: 'Toko elektronik online Nusatronik.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
