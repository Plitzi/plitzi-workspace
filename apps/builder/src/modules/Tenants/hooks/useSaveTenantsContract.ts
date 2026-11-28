import { use, useCallback, useState } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';

import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * Saving `settings.tenants` — from Settings (roles, sign-up) or from Variables (the brand) — only when the platform
 * would take it: what is wrong is kept in `problem` instead, and nothing is sent. `undefined` stops serving businesses.
 */
const useSaveTenantsContract = () => {
  const { eventBridge } = use(EventBridgeContext);
  const [problem, setProblem] = useState('');

  const save = useCallback(
    (next: TenantsContract | undefined): boolean => {
      if (next === undefined) {
        setProblem('');
        void eventBridge.emit('main', 'schemaUpdateSettings', undefined, 'tenants');

        return true;
      }

      const checked = checkTenantsContract(next);
      if (!checked.ok) {
        setProblem(checked.problem);

        return false;
      }

      setProblem('');
      void eventBridge.emit('main', 'schemaUpdateSettings', checked.contract, 'tenants');

      return true;
    },
    [eventBridge]
  );

  return { save, problem, setProblem };
};

export default useSaveTenantsContract;
