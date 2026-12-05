import type { HTMLAttributes } from 'react';
import { cx } from './cx';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds a hover shadow and pointer cursor for clickable cards. */
  interactive?: boolean;
}

export function Card({ interactive = false, className, ...rest }: CardProps) {
  return (
    <div {...rest} className={cx('nst-card', interactive && 'nst-card--interactive', className)} />
  );
}
