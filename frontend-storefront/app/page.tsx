import { Button, Card } from '@nusatronik/shared/ui';

export default function HomePage() {
  return (
    <main style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <Card>
        <h1>Nusatronik</h1>
        <p>Skeleton storefront. Halaman katalog dan checkout menyusul.</p>
        <Button>Mulai belanja</Button>
      </Card>
    </main>
  );
}
