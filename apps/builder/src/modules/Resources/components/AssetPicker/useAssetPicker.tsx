import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import AssetPicker from './AssetPicker';

import type { AssetPicker as PickAsset } from '@plitzi/sdk-shared/builder/contexts';

/** What a settings panel is given to ask for one of the space's files with: a dialog of them, and the address chosen. */
const useAssetPicker = (): PickAsset => {
  const { showModal } = useModal();

  return useCallback<PickAsset>(
    kind =>
      showModal<string>(
        <Modal.Header>
          <h4>{kind === 'image' ? 'Choose a picture' : 'Choose a video'}</h4>
        </Modal.Header>,
        ({ onSubmit }) => (
          <Modal.Body>
            <AssetPicker kind={kind} onChoose={address => onSubmit(undefined, address)} />
          </Modal.Body>
        )
      ),
    [showModal]
  );
};

export default useAssetPicker;
