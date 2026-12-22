import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';

/** Opens one of the builder's panels by its name, from the rail. */
export const openPanel = async (page: Page, name: string): Promise<void> => {
  const rail = page.getByRole('navigation', { name: 'Panels', exact: true });
  await expect(rail).toBeVisible({ timeout: 60_000 });
  await rail.getByRole('button', { name, exact: true }).click();
};
