import Button from '@plitzi/plitzi-ui/Button';
import Flex from '@plitzi/plitzi-ui/Flex';

import { fontFamilyStack } from '@plitzi/sdk-shared/style';

import type { SpaceFont } from '@plitzi/sdk-shared';

export type FontRowProps = {
  font: SpaceFont;
  /** How many rules name this family. Removing one that is in use leaves those rules on their fallback. */
  uses: number;
  /** Whether this deployment has anywhere to copy a Google family INTO. */
  canMirror?: boolean;
  mirroring?: boolean;
  onRemove?: (family: string) => void;
  onMirror?: (family: string) => void;
};

const SOURCE_LABEL: Record<SpaceFont['source'], string> = {
  system: 'System',
  google: 'Google',
  remote: 'External',
  hosted: 'Uploaded'
};

const FontRow = ({ font, uses, canMirror = false, mirroring = false, onRemove, onMirror }: FontRowProps) => {
  return (
    <Flex direction="column" gap={1} className="border-ui-line rounded border p-2">
      <Flex justify="between" alignItems="center" gap={2}>
        {/* Drawn in the family it names — the point of loading the space's fonts into the editor document. */}
        <span className="truncate text-sm" style={{ fontFamily: fontFamilyStack(font) }}>
          {font.family}
        </span>
        <Flex alignItems="center" gap={1}>
          {/* Where it comes from, said plainly and as tall as the buttons beside it: a Badge is a success, green with a
              check, and 2px taller than they are. */}
          <span className="border-ui-line-strong text-ui-fg-muted rounded-full border px-2 py-1 text-[11px] leading-4 whitespace-nowrap">
            {SOURCE_LABEL[font.source]}
          </span>
          {font.source === 'google' && canMirror && (
            <Button
              size="xs"
              intent="secondary"
              loading={mirroring}
              title="Copy the files here, so visitors stop fetching them from Google"
              onClick={() => onMirror?.(font.family)}
            >
              <Button.Icon icon="fa-solid fa-download" />
            </Button>
          )}
          {font.source !== 'system' && (
            <Button
              size="xs"
              intent="secondary"
              title={uses > 0 ? `Used by ${uses} rule${uses === 1 ? '' : 's'}` : 'Remove'}
              onClick={() => onRemove?.(font.family)}
            >
              <Button.Icon icon="fa-regular fa-trash-can" />
            </Button>
          )}
        </Flex>
      </Flex>
      <Flex gap={2} className="text-ui-fg-subtle text-[11px]">
        <span>{font.weights.join(' · ')}</span>
        {font.styles.includes('italic') && <span>italic</span>}
        {uses > 0 && <span className="ml-auto">{uses} in use</span>}
      </Flex>
    </Flex>
  );
};

export default FontRow;
