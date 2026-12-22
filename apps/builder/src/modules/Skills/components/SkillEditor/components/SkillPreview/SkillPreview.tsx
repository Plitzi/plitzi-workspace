import Disclosure from '@pmodules/App/components/Disclosure';

export type SkillPreviewProps = { text: string };

/** The skill as an agent is given it: the file the answers above make. */
const SkillPreview = ({ text }: SkillPreviewProps) => (
  <div className="border-ui-line bg-ui-panel overflow-hidden rounded-xl border">
    <Disclosure label="What the agent reads" summary="The finished SKILL.md">
      <pre className="text-ui-fg-muted max-h-96 overflow-auto px-5 py-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {text}
      </pre>
    </Disclosure>
  </div>
);

export default SkillPreview;
