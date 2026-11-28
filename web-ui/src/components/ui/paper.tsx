import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

/** Tone-based surface. No border: separation comes from the contrast with the page. */
export function Paper({ raised = false, className, ...props }: ComponentProps<'section'> & { raised?: boolean }) {
  return <section className={cx('rounded-md', raised ? 'bg-paper-raised' : 'bg-paper-sunken', className)} {...props} />;
}
