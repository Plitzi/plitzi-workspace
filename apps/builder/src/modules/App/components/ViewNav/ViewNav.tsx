import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import NavItem from './components/NavItem';
import { takeAskedSection } from './helpers';
import ViewNavContext from './ViewNavContext';

import type { ReactNode } from 'react';

export type ViewNavSection = {
  id: string;
  label: string;
  /** A Font Awesome class, e.g. `fa-solid fa-globe`. */
  icon: string;
  /** Said at the end of the entry: a count, or what in it needs a look. */
  mark?: ReactNode;
  content: ReactNode;
};

export type ViewNavGroup = {
  /** What the group's subjects are about, above them. The first group may have none. */
  label?: string;
  sections: ViewNavSection[];
};

export type ViewNavProps = {
  /** What the open section is remembered under, among the builder's own preferences. */
  name: string;
  /** The view's name, at the top of its menu. */
  title: string;
  groups: ViewNavGroup[];
  /** Kept apart after the groups, under a line: what few need, and nobody needs first. */
  footer?: ViewNavSection[];
  /** Said once above whichever section is open — what holds for all of them. */
  notice?: ReactNode;
};

/**
 * A view that takes the canvas' place — Settings, Server — as a menu of its subjects beside the one open, the way a
 * settings page is read: grouped by what a person came to do, each with its icon and what it holds, the rarely needed
 * kept at the foot. The open one is remembered, and one that no longer exists falls back to the first; a section opens
 * another through `ViewNavContext`, pressing the open one again leaves the form it has open for its list, and a link opens one by its address (`?panel=<name>&section=<id>`). On a narrow screen the menu is a row above the section.
 */
const ViewNav = ({ name, title, groups, footer = [], notice }: ViewNavProps) => {
  const sections = useMemo(() => [...groups.flatMap(group => group.sections), ...footer], [groups, footer]);
  const [openId, setOpenId] = useStorage<string>(`builder-state.panelSections.${name}`, sections.at(0)?.id ?? '');
  const open = sections.find(section => section.id === openId) ?? sections.at(0);
  const back = useRef<(() => void) | undefined>(undefined);
  const onOpenAgain = useCallback((handler: () => void) => {
    back.current = handler;

    return () => {
      if (back.current === handler) {
        back.current = undefined;
      }
    };
  }, []);
  const context = useMemo(
    () => ({ openId: open?.id ?? '', open: setOpenId, onOpenAgain }),
    [open, onOpenAgain, setOpenId]
  );

  const handleSelect = useCallback(
    (id: string) => {
      if (id === open?.id) {
        back.current?.();

        return;
      }

      setOpenId(id);
    },
    [open, setOpenId]
  );

  useEffect(() => {
    const asked = takeAskedSection(
      name,
      sections.map(section => section.id)
    );
    if (asked) {
      setOpenId(asked);
    }
  }, [name, sections, setOpenId]);

  return (
    <ViewNavContext value={context}>
      <div className="flex min-h-0 w-full grow basis-0 flex-col md:flex-row">
        <nav
          aria-label={title}
          className="border-ui-line bg-ui-panel flex shrink-0 gap-1 overflow-x-auto border-b px-3 py-2 md:w-56 md:flex-col md:gap-5 md:overflow-y-auto md:border-r md:border-b-0 md:py-6"
        >
          <span className="text-ui-fg hidden px-2.5 text-[15px] font-semibold md:block">{title}</span>
          {groups.map((group, index) => (
            <div key={group.label ?? index} className="flex gap-1 md:flex-col md:gap-0.5">
              {group.label && (
                <span className="text-ui-fg-subtle hidden px-2.5 pb-1 text-[11px] font-semibold tracking-wider uppercase md:block">
                  {group.label}
                </span>
              )}
              {group.sections.map(section => (
                <NavItem
                  key={section.id}
                  id={section.id}
                  label={section.label}
                  icon={section.icon}
                  mark={section.mark}
                  active={section.id === open?.id}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          ))}
          {footer.length > 0 && (
            // After the groups, a line apart: kept with the menu it belongs to, never stranded at the foot of a tall one.
            <div className="border-ui-line flex gap-1 border-l pl-1 md:flex-col md:gap-0.5 md:border-t md:border-l-0 md:pt-4 md:pl-0">
              {footer.map(section => (
                <NavItem
                  key={section.id}
                  id={section.id}
                  label={section.label}
                  icon={section.icon}
                  mark={section.mark}
                  active={section.id === open?.id}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          )}
        </nav>
        <div className="bg-ui-backdrop flex min-h-0 min-w-0 grow basis-0 flex-col">
          {notice && <div className="mx-auto w-full max-w-5xl shrink-0 px-6 pt-6 2xl:max-w-7xl">{notice}</div>}
          <div className="grid min-h-0 grow basis-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
            {open?.content}
          </div>
        </div>
      </div>
    </ViewNavContext>
  );
};

export default ViewNav;
