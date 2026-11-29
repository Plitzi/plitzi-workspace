import Icon from '@plitzi/plitzi-ui/Icon';

import { SECTION_ICONS } from './sites';

import type { PagesSection } from './sites';

const SAYS: Readonly<Record<PagesSection, string>> = {
  space: "Your space's: served only at the space's own address",
  businesses: "A business's: served only under a business's address",
  shared: "Shared: served at the space's own address and under every business"
};

export type SiteMarkProps = {
  section: PagesSection;
};

/** The site a page, a layout or a folder is of, where it is listed apart from its section's. */
const SiteMark = ({ section }: SiteMarkProps) => (
  <Icon
    size="xs"
    intent="custom"
    icon={SECTION_ICONS[section]}
    title={SAYS[section]}
    role="img"
    aria-label={SAYS[section]}
    className={section === 'businesses' ? 'text-primary-500 shrink-0' : 'text-ui-fg-subtle shrink-0'}
  />
);

export default SiteMark;
