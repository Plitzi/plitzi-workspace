import { use, useEffect, useRef, useState } from 'react';

import { useAgentInspector } from '@plitzi/sdk-dev-tools/agentInspector';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { addressOf } from './canvasPage';
import { pickOn, recordOn } from './recorder';
import TestStudioContext from './TestStudioContext';

import type { Recorder } from './recorder';
import type { RefObject } from 'react';

/**
 * The canvas as the test studio uses it: handed over to play tests in, and — while a test is recorded — what is done on
 * it written as its steps, with what each changed; while a check is being picked, the element pressed. While open, the
 * page's state is read and written from the canvas' window (`window.__plitzi`), as a test's state steps do on any page.
 */
const useCanvasStudio = (frame: RefObject<HTMLIFrameElement | null>): void => {
  const { active: open, mode, checking, add, offer, attach } = use(TestStudioContext);
  const [[href, flat]] = useBuilderStore(['navigation.href', 'schema.flat']);
  const hrefRef = useRef(href);
  hrefRef.current = href;
  const flatRef = useRef(flat);
  flatRef.current = flat;
  const recorder = useRef<Recorder>(undefined);

  const [canvasWindow, setCanvasWindow] = useState<Window | null>(null);

  useEffect(() => {
    const iframe = frame.current;
    if (!open || !iframe) {
      return undefined;
    }

    attach(iframe);
    // The canvas takes its document from `srcDoc` once mounted: its window is the one it has after loading.
    const loaded = () => setCanvasWindow(iframe.contentWindow);
    loaded();
    iframe.addEventListener('load', loaded);

    return () => {
      iframe.removeEventListener('load', loaded);
      attach(null);
    };
  }, [attach, frame, open]);

  useAgentInspector(open && canvasWindow !== null, canvasWindow);

  // Picking takes the presses for itself: nothing of it is recorded.
  const listening = checking ? 'picking' : mode === 'recording' ? 'recording' : undefined;
  useEffect(() => {
    const iframe = frame.current;
    if (!listening || !iframe) {
      return undefined;
    }

    // The canvas takes its document from `srcDoc` once mounted — leaving the Tests view mounts it anew — so the
    // listeners follow the document the iframe has, not the one it had when the recording started.
    let unlisten: (() => void) | undefined;
    const listen = (): void => {
      unlisten?.();
      const document = iframe.contentDocument;
      if (!document) {
        return;
      }

      if (listening === 'picking') {
        unlisten = pickOn(document, checks => offer({ from: 'element', checks }));

        return;
      }

      const recording = recordOn(document, {
        address: () => addressOf(hrefRef.current),
        flat: () => flatRef.current,
        onStep: add,
        onChange: checks => offer({ from: 'change', checks })
      });
      recorder.current = recording;
      unlisten = () => {
        recorder.current = undefined;
        recording.stop();
      };
    };
    listen();
    iframe.addEventListener('load', listen);

    return () => {
      iframe.removeEventListener('load', listen);
      unlisten?.();
    };
  }, [add, frame, listening, offer]);

  useEffect(() => recorder.current?.look(), [href]);
};

export default useCanvasStudio;
