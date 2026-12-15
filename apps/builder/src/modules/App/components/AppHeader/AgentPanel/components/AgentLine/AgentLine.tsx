import CopyButton from '@pmodules/App/components/CopyButton';

import type { AgentLine as Line } from '../../agentSteps';

export type AgentLineProps = {
  line: Line;
  /** Its number, for a step of what is set up once. */
  step?: number;
};

/** One line of the panel: what it is for, the words to copy — a command, words for the agent or steps — and a note. */
const AgentLine = ({ line, step }: AgentLineProps) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex min-h-6 items-center gap-2">
      {step !== undefined && (
        <span className="bg-ui-raised text-ui-fg-subtle flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
          {step}
        </span>
      )}
      <span className="text-ui-fg min-w-0 grow text-xs font-semibold">{line.label}</span>
      {/* Steps are typed in several places: each command says itself, and is selected whole on a click. */}
      {line.kind !== 'steps' && <CopyButton value={line.text} label="Copy" title={`Copy: ${line.label}`} />}
    </div>
    {line.kind === 'steps' && (
      <ol className="flex flex-col gap-1.5">
        {line.steps?.map((each, index) => (
          <li key={each.say} className="flex gap-2">
            <span className="text-ui-fg-subtle w-3 shrink-0 text-[11px] leading-5 font-semibold">{index + 1}.</span>
            <span className="flex min-w-0 grow flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="text-ui-fg text-xs leading-5">{each.say}</span>
              {each.code && (
                <code className="bg-ui-raised border-ui-line text-ui-fg rounded-md border px-1.5 py-0.5 font-mono text-[11px] whitespace-pre select-all">
                  {each.code}
                </code>
              )}
            </span>
          </li>
        ))}
      </ol>
    )}
    {line.kind === 'command' && (
      <code className="bg-ui-raised border-ui-line text-ui-fg block overflow-x-auto rounded-lg border px-2.5 py-1.5 font-mono text-[11px] leading-relaxed whitespace-pre select-all">
        {line.text}
      </code>
    )}
    {line.kind === 'prompt' && (
      <p className="bg-ui-raised text-ui-fg rounded-lg px-2.5 py-2 text-xs leading-relaxed select-all">{line.text}</p>
    )}
    {line.note && <span className="text-ui-fg-subtle text-[11px] leading-snug">{line.note}</span>}
  </div>
);

export default AgentLine;
