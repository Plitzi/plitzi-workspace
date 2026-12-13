import clsx from 'clsx';

import type { HTMLAttributes, Ref } from 'react';

export type CanvasGroundProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

/**
 * The ground a canvas of the builder lies on: the backdrop dotted every 16 px, light and dark. The page's canvas and a
 * sketch share it; a sketch moves the dots with its view (`style`'s background position and size).
 */
const CanvasGround = ({ ref, className, children, ...props }: CanvasGroundProps) => (
  <div
    ref={ref}
    className={clsx(
      'bg-ui-backdrop bg-size-[16px_16px]',
      'bg-[radial-gradient(circle_at_1px_1px,#d1d5db_1px,transparent_0)] dark:bg-[radial-gradient(circle_at_1px_1px,#27272a_1px,transparent_0)]',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

export default CanvasGround;
