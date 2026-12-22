import { byCode, savesText, SUGGESTION_TEXT, titleOfCode } from '../../helpers';
import CodeGroup from '../CodeGroup';
import IssueFix from '../IssueFix';
import PlainIssue from '../PlainIssue';
import SuggestionItem from '../SuggestionItem';

import type { TSpaceSuggestion } from '@plitzi/sdk-shared/network';

export type SuggestionGroupProps = {
  suggestions: TSpaceSuggestion[];
  onDismiss: () => void;
};

/** What leads a suggestion's fix: it is a shorter way, never a correction. */
const SHORT_WAY = 'The short way';

const savedBy = (suggestions: readonly TSpaceSuggestion[]): number =>
  suggestions.reduce((sum, suggestion) => sum + suggestion.saves, 0);

/**
 * The shorter, lighter or phone-ready ways to the same page, a group per code, the ones that save the most first.
 * Nothing in it blocks a publish.
 */
const SuggestionGroup = ({ suggestions, onDismiss }: SuggestionGroupProps) => {
  const groups = byCode(suggestions).sort((a, b) => savedBy(b.items) - savedBy(a.items));

  return (
    <ul className="flex flex-col gap-2">
      {groups.map(group => {
        const saves = savedBy(group.items);

        return (
          <CodeGroup
            key={group.code}
            code={group.code}
            title={group.plain?.title ?? titleOfCode(group.code)}
            count={group.items.length}
            aside={saves > 0 ? `saves ${String(saves)}` : undefined}
            icon="fa-lightbulb"
            tone={SUGGESTION_TEXT}
            defaultOpen={groups.length === 1}
          >
            {group.plain && (
              <PlainIssue
                code={group.code}
                text={group.plain.text}
                elementIds={[...new Set(group.items.flatMap(suggestion => suggestion.elementIds))]}
                note={saves > 0 ? savesText(saves) : undefined}
                messages={group.items.map(suggestion => suggestion.message)}
                fix={group.fix}
                fixLabel={SHORT_WAY}
                onDismiss={onDismiss}
              />
            )}
            {!group.plain && (
              <>
                {group.fix && <IssueFix fix={group.fix} label={SHORT_WAY} />}
                <ul className="flex flex-col">
                  {group.items.map(suggestion => (
                    <SuggestionItem
                      key={suggestion.elementIds.join(',') || suggestion.message}
                      suggestion={suggestion}
                      onDismiss={onDismiss}
                    />
                  ))}
                </ul>
              </>
            )}
          </CodeGroup>
        );
      })}
    </ul>
  );
};

export default SuggestionGroup;
