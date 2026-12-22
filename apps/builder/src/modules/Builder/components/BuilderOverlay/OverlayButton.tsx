import clsx from 'clsx';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type OverlayButtonProps = {
  className?: string;
  title?: string;
  children?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

const OverlayButton = ({ className = '', children, title = 'Title', ...otherProps }: OverlayButtonProps) => {
  return (
    <button type="button" className={clsx('overlay__button', className)} title={title} {...otherProps}>
      {children}
    </button>
  );
};

export default OverlayButton;
