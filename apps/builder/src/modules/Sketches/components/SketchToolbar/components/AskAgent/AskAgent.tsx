import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { copyText } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { agentPrompt } from '../../../../helpers/agentPrompt';

import type { AgentPlace } from '../../../../helpers/agentPrompt';
import type { KeyboardEvent } from 'react';

export type AskAgentProps = Omit<AgentPlace, 'space'>;

/**
 * Asking an agent for something on the sketch, as Pizarra invites one: what to make, said in a request that names the
 * space, the sketch and the page in hand — copied to paste in the agent, which joins over the MCP (the header's Agent)
 * and whose writes are played here as a cursor.
 */
const AskAgent = ({ sketch, page }: AskAgentProps) => {
  const [[permanentUrl, spaceName]] = useBuilderStore(['schema.definition.permanentUrl', 'schema.definition.name']);
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState('');
  const [copied, setCopied] = useState<boolean>();
  const root = useRef<HTMLDivElement>(null);
  const prompt = useMemo(
    () => agentPrompt({ space: spaceName || permanentUrl || 'this space', sketch, page }, ask),
    [ask, page, permanentUrl, sketch, spaceName]
  );

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleDown, true);

    return () => window.removeEventListener('pointerdown', handleDown, true);
  }, [open]);

  const handleToggle = useCallback(() => setOpen(current => !current), []);

  const handleAsk = useCallback((next: string) => {
    setAsk(next);
    setCopied(undefined);
  }, []);

  // What is typed is words, never the sketch's keys; Escape closes it.
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      setOpen(false);
    }
  }, []);

  const handleCopy = useCallback(() => void copyText(prompt).then(setCopied), [prompt]);

  return (
    <div ref={root} className="relative">
      <Button
        size="xs"
        intent="secondary"
        iconPlacement="before"
        title="Ask an agent to draw it here, as a collaborator"
        aria-label="Ask an agent"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
      >
        <Button.Icon icon="fa-solid fa-wand-magic-sparkles" />
        <span className="@max-4xl:hidden">Ask an agent</span>
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label="Ask an agent"
          className="border-ui-line bg-ui-panel absolute top-full left-0 z-30 mt-2 flex w-96 flex-col gap-2 rounded-lg border p-3 shadow-md"
        >
          <p className="text-ui-fg text-sm font-semibold">
            {page ? `Ask an agent for “${page.title}”` : 'Ask an agent for a new page'}
          </p>
          <TextArea
            size="sm"
            rows={3}
            aria-label="What it should create"
            placeholder="A pricing page with three plans and a comparison, in our colours…"
            value={ask}
            autoFocus
            onChange={handleAsk}
            onKeyDown={handleKeyDown}
          />
          <pre className="bg-ui-field text-ui-fg-muted max-h-40 overflow-auto rounded-md p-2 text-[11px] leading-snug whitespace-pre-wrap">
            {prompt}
          </pre>
          <div className="flex items-center gap-2">
            <Button size="xs" onClick={handleCopy}>
              <Button.Icon icon="fa-regular fa-copy" />
              Copy the request
            </Button>
            {copied !== undefined && (
              <span className="text-ui-fg-subtle text-xs" aria-live="polite">
                {copied
                  ? 'Copied. Paste it in your agent.'
                  : 'The browser could not copy it. Select it above and copy it.'}
              </span>
            )}
          </div>
          <p className="text-ui-fg-subtle text-xs">
            Not connected yet? Set it up once with Agent, in the header. It joins as a collaborator, and you see its
            cursor as it draws. Its work stays in the sketch until you choose a page.
          </p>
        </div>
      )}
    </div>
  );
};

export default AskAgent;
