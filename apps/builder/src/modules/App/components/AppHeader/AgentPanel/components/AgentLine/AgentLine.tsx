import CopyButton from '@pmodules/App/components/CopyButton';

import { withSpaceName } from '../../agentSteps';
import SpaceNamed from '../SpaceNamed';

import type { AgentLine as Line } from '../../agentSteps';

export type AgentLineProps = {
  line: Line;
  /** The space's name, set apart wherever the line says it. */
  space: string;
  /** Its number, for a step of what is set up once. */
  step?: number;
};

/**
 * One line of the panel: what it is for, the words to copy — a command, words for the agent, or steps, by
 * letter since the lines are numbered — and a note.
 */
const AgentLine = ({ line, space, step }: AgentLineProps) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex min-h-6 items-center gap-2">
      {step !== undefined && (
        <span className="bg-ui-raised text-ui-fg-subtle flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
          {step}
        </span>
      )}
      <span className="text-ui-fg min-w-0 grow text-xs font-semibold">
        <SpaceNamed words={line.label} name={space} />
      </span>
      {/* Steps are typed in several places: each command says itself, and is selected whole on a click. */}
      {line.kind !== 'steps' && (
        <CopyButton
          value={withSpaceName(line.text, space)}
          label="Copy"
          title={`Copy: ${withSpaceName(line.label, space)}`}
        />
      )}
    </div>
    {line.kind === 'steps' && (
      <ol className="flex flex-col gap-1.5">
        {line.steps?.map((each, index) => (
          <li key={each.say} className="flex gap-2">
            <span className="text-ui-fg-subtle w-3 shrink-0 text-[11px] leading-5 font-semibold">
              {`${String.fromCharCode(97 + index)}.`}
            </span>
            <span className="flex min-w-0 grow flex-wrap items-center gap-x-1.5 gap-y-1">
              <span className="text-ui-fg text-xs leading-5">
                <SpaceNamed words={each.say} name={space} />
              </span>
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
      <p className="bg-ui-raised text-ui-fg rounded-lg px-2.5 py-2 text-xs leading-relaxed select-all">
        <SpaceNamed words={line.text} name={space} />
      </p>
    )}
    {line.note && (
      <span className="text-ui-fg-subtle text-[11px] leading-snug">
        <SpaceNamed words={line.note} name={space} />
      </span>
    )}
  </div>
);

export default AgentLine;
