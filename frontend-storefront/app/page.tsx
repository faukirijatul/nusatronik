import { Button, Card } from '@nusatronik/shared/ui';

export default function HomePage() {
  return (
    <main style={{ padding: 24, maxWidth: 960, margin: '0 auto' }}>
      <Card>
        <h1>Nusatronik</h1>
        <p>Skeleton storefront. The catalog and checkout pages are coming next.</p>
        <Button>Start shopping</Button>
      </Card>
    </main>
  );
}
