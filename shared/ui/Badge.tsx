import type { HTMLAttributes } from 'react';
import { cx } from './cx';

export type BadgeTone = 'discount' | 'best-seller' | 'new' | 'success' | 'original' | 'limited';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = 'new', className, ...rest }: BadgeProps) {
  return <span {...rest} className={cx(`nst-badge nst-badge--${tone}`, className)} />;
}
