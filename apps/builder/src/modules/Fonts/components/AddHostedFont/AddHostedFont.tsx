import Button from '@plitzi/plitzi-ui/Button';
import Flex from '@plitzi/plitzi-ui/Flex';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useRef, useState } from 'react';

import { workingPlaceHeaders } from '@plitzi/sdk-shared/branches';
import { FontValidationError, parseSpaceFont } from '@plitzi/sdk-shared/style';
import Notice from '@pmodules/App/components/Notice';
import { platformFetch } from '@pmodules/Network/helpers/platformVersion';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { FontStyle, SpaceFont } from '@plitzi/sdk-shared';

export type AddHostedFontProps = {
  /** Already declared, so a second face of the same family is added to it rather than refused as a duplicate. */
  fonts: SpaceFont[];
  onAdd: (font: SpaceFont) => void;
  onUpdate: (family: string, font: SpaceFont) => void;
};

type UploadedFace = { path: string; format: 'woff2' | 'woff' };

const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

/**
 * A face this deployment stores and serves itself.
 *
 * One file is one WEIGHT and one slant, which is why the two are asked for here rather than guessed: a family with
 * a real bold is a second upload, and the weight select in the inspector offers exactly what has been declared.
 * Uploading another face of a family that already exists extends it instead of starting a second entry, because
 * `font-family` could not tell two entries of one name apart anyway.
 */
const AddHostedFont = ({ fonts, onAdd, onUpdate }: AddHostedFontProps) => {
  const { server, userKey, webId, place } = useBuilderNetwork();
  const inputRef = useRef<HTMLInputElement>(null);
  const [family, setFamily] = useState('');
  const [fallback, setFallback] = useState('system-ui, sans-serif');
  const [weight, setWeight] = useState('400');
  const [style, setStyle] = useState<FontStyle>('normal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const upload = useCallback(
    async (file: File): Promise<UploadedFace | undefined> => {
      const response = await platformFetch(`${server.apiServer}/spaces/${webId}/fonts`, {
        method: 'POST',
        credentials: 'include',
        // What the builder works on, as with every write: from a branch, the platform refuses a file for the space.
        headers: {
          'plitzi-access-token': userKey,
          'Content-Type': 'application/octet-stream',
          ...workingPlaceHeaders(place)
        },
        body: await file.arrayBuffer()
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string; hint?: string };
        setError([body.error ?? `The server answered ${response.status}.`, body.hint].filter(Boolean).join(' '));

        return undefined;
      }

      return (await response.json()) as UploadedFace;
    },
    [server.apiServer, webId, userKey, place]
  );

  const handleUpload = useCallback(async () => {
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError('Choose a font file to upload: a .woff2 or a .woff.');

      return;
    }

    setBusy(true);
    setError(undefined);

    try {
      const face = await upload(file);
      if (!face) {
        return;
      }

      const name = family.trim();
      const declared = fonts.find(item => item.family === name);
      const added = { weight: Number(weight), style, format: face.format, path: face.path };
      // Another file of the same weight and slant takes the place of the one before: a page would load both to draw one.
      const files = [
        ...(declared?.source === 'hosted'
          ? declared.files.filter(item => item.weight !== added.weight || item.style !== added.style)
          : []),
        added
      ];
      const font = parseSpaceFont({
        source: 'hosted',
        family: name,
        fallback,
        weights: files.map(item => item.weight),
        styles: [...new Set(files.map(item => item.style))],
        display: 'swap',
        files
      });

      if (declared) {
        onUpdate(name, font);
      } else {
        onAdd(font);
      }

      if (inputRef.current) {
        inputRef.current.value = '';
      }
    } catch (err) {
      setError(err instanceof FontValidationError ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }, [family, fallback, weight, style, fonts, upload, onAdd, onUpdate]);

  return (
    <Flex direction="column" gap={2}>
      <Input size="xs" label="Family" placeholder="Acme Grotesk" value={family} onChange={setFamily} />
      <Flex gap={2}>
        <Select size="xs" label="Weight" value={weight} onChange={setWeight} className="grow">
          {WEIGHTS.map(item => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
        <Select size="xs" label="Style" value={style} onChange={value => setStyle(value as FontStyle)} className="grow">
          <option value="normal">Normal</option>
          <option value="italic">Italic</option>
        </Select>
      </Flex>
      <Flex direction="column" gap={1}>
        <Input size="xs" label="Fallback" placeholder="system-ui, sans-serif" value={fallback} onChange={setFallback} />
        <span className="text-ui-fg-subtle text-[11px]">Shown until the font has loaded.</span>
      </Flex>
      <input ref={inputRef} type="file" accept=".woff2,.woff,font/woff2,font/woff" className="text-xs" />
      <Button size="xs" className="ml-auto" loading={busy} disabled={!family.trim() || busy} onClick={handleUpload}>
        Upload font file
      </Button>
      {error && <Notice tone="danger">{error}</Notice>}
      <span className="text-ui-fg-subtle text-[11px]">
        One file per weight and style. You need a licence that allows you to use this font on your site.
      </span>
    </Flex>
  );
};

export default AddHostedFont;
