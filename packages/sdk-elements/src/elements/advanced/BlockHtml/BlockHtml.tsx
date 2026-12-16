import clsx from 'clsx';
import { useEffect, useMemo, useRef } from 'react';

import { usePlitzi } from '@plitzi/sdk-shared/hooks';
import { cspEnforced } from '@plitzi/sdk-shared/security';

import { runScripts, splitScripts } from './scripts';
import withElement from '../../../Element/hocs/withElement';
import RootElement from '../../../Element/RootElement';
import { authorHtml } from '../../../Element/security/authorHtml';
import { useConsentGate } from '../../media/ConsentPlaceholder';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { RefObject } from 'react';

export type BlockHtmlProps = {
  ref?: RefObject<HTMLElement>;
  className?: string;
  /**
   * Markup written as it is — a third party's snippet, a widget, anything no element of the space draws. Its
   * `<script>`s run once, when the block is on the page, in the order written; never in the builder.
   */
  content?: string;
  /**
   * The kind of cookies its scripts set (`analytics`, `marketing`, `preferences`): they wait for the visitor to allow it
   * in the site's `cookieConsent`. Left empty, they run at once. The markup is drawn either way.
   */
  consent?: OptionalConsentCategory | '';
};

const BlockHtml = ({ ref, content = '', className = '', consent = '' }: BlockHtmlProps) => {
  const {
    settings: { previewMode }
  } = usePlitzi();
  const ownRef = useRef<HTMLElement | null>(null);
  const nodeRef = ref ?? ownRef;
  const { markup, scripts } = useMemo(() => splitScripts(content), [content]);
  // One trusted value for one markup: a new one each render would have React write the block again, wiping what a
  // script drew into it.
  const html = useMemo(() => ({ __html: authorHtml(markup) }), [markup]);
  const gate = useConsentGate(consent);

  useEffect(() => {
    const container = nodeRef.current;
    if (!container || !previewMode || scripts.length === 0) {
      return;
    }

    // Said on the block, where a test or whoever inspects it finds why its scripts have not run: set here, after the
    // page hydrated, since only the browser knows the visitor's consent and the policy it holds.
    delete container.dataset.plitziScripts;
    if (!gate.allowed) {
      container.dataset.plitziScripts = 'waiting-consent';

      return;
    }

    // The page's Content-Security-Policy runs only the page's own scripts: a block's are never among them. Said, since the block
    // still draws and nothing else would tell why the third party never loaded.
    if (cspEnforced()) {
      container.dataset.plitziScripts = 'blocked-by-policy';
      console.warn(
        `[Plitzi] An HTML block's ${String(scripts.length)} script(s) did not run: this domain's Content-Security-Policy is enforced, and runs only the page's own scripts.`
      );

      return;
    }

    void runScripts(container, scripts);
  }, [nodeRef, previewMode, scripts, gate.allowed]);

  return (
    <RootElement
      ref={nodeRef}
      className={clsx('plitzi-component__block-html', className, {
        'block-html--empty': content === ''
      })}
      dangerouslySetInnerHTML={html}
    />
  );
};

export default withElement(BlockHtml);

export { BlockHtml };
