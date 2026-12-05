import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button, Input } from './index';

describe('Button', () => {
  it('disables itself and keeps its label while loading', () => {
    const html = renderToStaticMarkup(<Button loading>Bayar Sekarang</Button>);

    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('nst-button__spinner');
    expect(html).toContain('Bayar Sekarang');
  });

  it('defaults to type="button" so it does not submit forms by accident', () => {
    const html = renderToStaticMarkup(<Button>Tambah ke Keranjang</Button>);

    expect(html).toContain('type="button"');
    expect(html).not.toContain('aria-busy');
  });
});

describe('Input', () => {
  it('links the label and marks the input invalid with an alert when there is an error', () => {
    const html = renderToStaticMarkup(
      <Input id="phone" label="Nomor HP" error="Nomor HP tidak valid" />,
    );

    expect(html).toContain('for="phone"');
    expect(html).toContain('id="phone"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="phone-message"');
    expect(html).toContain('id="phone-message"');
    expect(html).toContain('role="alert"');
  });

  it('shows a hint without marking the input invalid', () => {
    const html = renderToStaticMarkup(<Input id="code" label="Kode" hint="6 digit" />);

    expect(html).not.toContain('aria-invalid');
    expect(html).not.toContain('role="alert"');
    expect(html).toContain('6 digit');
  });
});
