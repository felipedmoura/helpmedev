import type { ComponentProps } from 'react';

import { cx } from '_utils/cx';

/** Bordered surface. `raised` adds the offset "tag" shadow. */
export function Paper({ raised = false, className, ...props }: ComponentProps<'section'> & { raised?: boolean }) {
  return (
    <section
      className={cx('bg-paper-raised border-line-strong rounded-sm border-[1.5px]', raised && 'shadow-tag', className)}
      {...props}
    />
  );
}
