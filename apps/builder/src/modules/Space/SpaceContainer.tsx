import { ToastProvider } from '@plitzi/plitzi-ui/Toast';

import SpaceContainerInternal from './SpaceContainerInternal';

import type { ReactNode } from 'react';

export type SpaceContainerProps = {
  children?: ReactNode;
};

const SpaceContainer = ({ children }: SpaceContainerProps) => {
  return (
    // The page's own notifications, drawn by the page's own sheet: the canvas has none of the builder's colours.
    <ToastProvider classNameContainer="plitzi-sdk-toasts">
      <SpaceContainerInternal>{children}</SpaceContainerInternal>
    </ToastProvider>
  );
};

export default SpaceContainer;
