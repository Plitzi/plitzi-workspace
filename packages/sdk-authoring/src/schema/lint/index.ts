import { lintAccessibility } from './accessibility';
import { lintActionOutputBindings } from './actionOutput';
import { lintAnchors } from './anchors';
import { lintChannels } from './channels';
import { lintInstances } from './components';
import { lintConnectorAnswerBindings } from './connectorAnswer';
import { lintConsent } from './consent';
import { LintContext } from './context';
import { lintCountdowns } from './countdowns';
import { lintDataPaths } from './dataPaths';
import { lintDisclosures } from './disclosures';
import { lintElements } from './elements';
import { lintEmbeds } from './embeds';
import { lintFlags } from './flags';
import { lintFlows } from './flows';
import { lintSpaceIdentity } from './identity';
import { lintKeptState } from './keptState';
import { lintLinks } from './links';
import { lintMaintenancePage } from './maintenance';
import { lintMotion } from './motion';
import { lintMovedAddresses } from './movedAddresses';
import { lintPages } from './pages';
import { lintQueryAnswerBindings } from './queryAnswer';
import { lintQuiet } from './quiet';
import { lintRedirects } from './redirects';
import { lintInsecureElements, lintInsecureStyle } from './security';
import { lintSettings } from './settings';
import { lintSiteFiles } from './siteFiles';
import { lintTypeSlots } from './slots';
import { lintStyle } from './style';
import { lintComputed } from './templates';
import { lintTests } from './tests';
import { lintTimeWindows } from './timeWindows';
import { lintUnavailable } from './unavailable';
import { lintUsers } from './users';
import { lintVariantsElements } from './variantsElements';

import type { LintCatalogs, LintIssue } from './context';
import type { Schema, Style } from '@plitzi/sdk-shared';

export { connectorFieldsOf } from './connectorAnswer';
export { dataFilesReader } from './dataPaths';
export type { LintCatalogs, LintIssue } from './context';
export { ELEMENT_FIXABLE_CODES, FIXABLE_CODES, fixSpace } from './fixes';
export { STATE_PATH_PARAMS } from './flows';
export type { FixChange } from './fixes';
export type { AppliedFix, FixResult } from './fixes';

export interface LintResult {
  /** What renders something other than what the document says — a template read past, a link to nowhere. */
  errors: LintIssue[];
  /** What renders, and probably not as meant — a modal open on arrival, a colour with no dark value. */
  warnings: LintIssue[];
}

/**
 * What a space's documents mean, checked: every template, flow, binding, attribute and link against the vocabularies
 * the elements, the interactions and the transformers declare.
 *
 * The structure — ids, parents, pages, flow chains — is `validateSchema`'s, and this reads a document that passed it.
 * One gate for every door a document comes through: `authorSpace` runs it on what it writes, `validateSpace` on what
 * it is handed, and the builder, the MCP and the server on what they are about to save or publish. A rule added here
 * holds everywhere at once.
 */
export const lintSpace = (
  { schema, style }: { schema: Schema; style: Style },
  catalogs: LintCatalogs = {}
): LintResult => {
  const ctx = new LintContext(schema, style, catalogs);
  lintPages(ctx);
  lintRedirects(ctx);
  lintMovedAddresses(ctx);
  lintMaintenancePage(ctx);
  lintUnavailable(ctx);
  lintComputed(ctx);
  lintSettings(ctx);
  lintKeptState(ctx);
  lintSpaceIdentity(ctx);
  lintFlags(ctx);
  lintVariantsElements(ctx);
  lintTimeWindows(ctx);
  lintDisclosures(ctx);
  lintConsent(ctx);
  lintCountdowns(ctx);
  lintUsers(ctx);
  lintElements(ctx);
  lintEmbeds(ctx);
  lintInsecureElements(ctx);
  lintTypeSlots(ctx);
  lintDataPaths(ctx);
  lintSiteFiles(ctx);
  lintActionOutputBindings(ctx);
  lintConnectorAnswerBindings(ctx);
  lintQueryAnswerBindings(ctx);
  lintAnchors(ctx);
  lintLinks(ctx);
  lintMotion(ctx);
  lintQuiet(ctx);
  lintInstances(ctx);
  lintChannels(ctx);
  lintFlows(ctx);
  lintStyle(ctx);
  lintInsecureStyle(ctx);
  lintAccessibility(ctx);
  lintTests(ctx);

  // Each component's tree, read as what it is: closed, with nothing around it but `props` and the globals. The rules
  // that are about the whole space — pages, computed values, flags, channels, the stylesheet — were read above, once.
  const errors = [...ctx.errors];
  const warnings = [...ctx.warnings];
  for (const component of Object.values(schema.components)) {
    const own = new LintContext(schema, style, catalogs, component);
    lintElements(own);
    lintEmbeds(own);
    lintInsecureElements(own);
    lintDataPaths(own);
    lintSiteFiles(own);
    lintAnchors(own);
    lintLinks(own);
    lintInstances(own);
    lintFlows(own);
    lintAccessibility(own);
    errors.push(...own.errors);
    warnings.push(...own.warnings);
  }

  return { errors, warnings };
};
