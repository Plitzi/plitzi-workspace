import { createHash } from 'node:crypto';

import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';

import { contractOf, requirePermission, storeOf, tenantOf } from './tenant';
import { fireTenantHook } from './tenantEvents';
import { countRate } from '../runtime/rateLimit';

import type { ActionTask, ActionTaskContext, ActionTenantRecord, ActionTenants } from '../types';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';

/**
 * Anyone may report a tenant — a client a business deceived, content that should not be there — from the tenant's own
 * pages, account or not: what is kept is the space's, never the tenant's (`ctx.spaceKv`), and only the space's people
 * read it. Kept a list a tenant — its latest {@link KEPT} — beside an index of the tenants with reports open, the inbox.
 * One report a person and tenant a day, and a few an hour, so a report counts people rather than clicks. A contract
 * with `reports.hideAfter` hides a tenant that many different people reported within its days: suspended, `reports`,
 * until the space's people look — unless they exempted it (`tenant.setAutoHide`). They dismiss the reports, and a
 * tenant they hid is served again, or uphold them, and it stays stopped as their decision.
 */

export const REPORT_REASONS = ['fraud', 'content', 'impersonation', 'other'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type TenantReport = {
  id: string;
  tenant: string;
  reason: ReportReason;
  details: string;
  /** How the reporter may be reached, when they left a way: the space's people's to read, nobody else's. */
  contact: string;
  /** Who reported, as a digest of the caller — told apart, never named. */
  reporter: string;
  /** Unix seconds. */
  at: number;
  status: 'open' | 'dismissed' | 'upheld';
};

/** A tenant with reports, as the inbox lists it. */
export type ReportedTenant = { tenant: string; slug: string; name: string; open: number; last: number };

/** A tenant's reports kept: the latest, and enough to read what was said of it. */
const KEPT = 50;

const DETAILS_LENGTH = 1000;

/** The days a tenant's reports count towards hiding it, unless the space says. */
const REPORT_DAYS = 30;

/** A whole number a step was given, in its range — or refused, saying which. */
const wholeIn = (value: string, name: string, least: number, most: number): number => {
  const read = Number(value.trim() === '' ? NaN : value);
  if (!Number.isInteger(read) || read < least || read > most) {
    throw new Error(`\`${name}\` is a whole number from ${String(least)} to ${String(most)}, not "${value}"`);
  }

  return read;
};
const CONTACT_LENGTH = 200;
const DAY_SECONDS = 86_400;

/** How many reports anyone makes in an hour, of any tenant: a person reports, a script floods. */
const REPORTS_AN_HOUR = 10;

const INBOX = 'tenant-reports';
const reportsOf = (tenantId: string): string => `tenant-reports:${tenantId}`;
const exemptKey = (tenantId: string): string => `tenant-autohide-off:${tenantId}`;

const nowSeconds = (): number => Math.floor(Date.now() / 1000);

/** The space's own store — never the tenant's, which the space's people do not read. */
const spaceKvOf = (ctx: ActionTaskContext): ActionKvStore => {
  if (!ctx.spaceKv) {
    throw new Error('This server keeps no store for the space: reports have nowhere to go');
  }

  return ctx.spaceKv;
};

const reportOf = (id: string, value: unknown): TenantReport | undefined => {
  if (!isRecord(value) || typeof value.tenant !== 'string' || typeof value.at !== 'number') {
    return undefined;
  }

  const reason = REPORT_REASONS.find(each => each === value.reason) ?? 'other';
  const status = value.status === 'dismissed' || value.status === 'upheld' ? value.status : 'open';

  return {
    id,
    tenant: value.tenant,
    reason,
    details: typeof value.details === 'string' ? value.details : '',
    contact: typeof value.contact === 'string' ? value.contact : '',
    reporter: typeof value.reporter === 'string' ? value.reporter : '',
    at: value.at,
    status
  };
};

const readReports = async (kv: ActionKvStore, tenantId: string): Promise<TenantReport[]> =>
  (await kv.listRange(reportsOf(tenantId), { order: 'desc' })).flatMap(entry => {
    const report = reportOf(entry.id, entry.value);

    return report ? [report] : [];
  });

/** The inbox's line for a tenant, as its reports now stand — or out of the inbox, with none open. */
const index = async (kv: ActionKvStore, record: ActionTenantRecord, reports: TenantReport[]): Promise<number> => {
  const open = reports.filter(report => report.status === 'open');
  if (open.length === 0) {
    await kv.listRemove(INBOX, record.id);

    return 0;
  }

  const last = Math.max(...open.map(report => report.at));
  const line: Omit<ReportedTenant, 'tenant'> = { slug: record.slug, name: record.name, open: open.length, last };
  await kv.listPut(INBOX, { id: record.id, score: last, value: line });

  return open.length;
};

/** Whether the space's people exempted a tenant from being hidden by its reports. */
const exempted = async (kv: ActionKvStore, tenantId: string): Promise<boolean> =>
  (await kv.get(exemptKey(tenantId))) === true;

const text = (value: string, most: number): string => value.trim().slice(0, most);

/** A tenant named by its slug, from the space's own pages — for a role across the space holding `tenantManage`. */
const spaceTenant = async (
  ctx: ActionTaskContext,
  task: string,
  slug: string
): Promise<{ tenants: ActionTenants; record: ActionTenantRecord }> => {
  if (ctx.tenant) {
    throw new Error(`${task} is the space's people's, on its own pages: not a tenant's page`);
  }

  requirePermission(ctx, TENANT_PERMISSIONS.manage);
  const tenants = storeOf(ctx);
  const record = await tenants.find(slug.trim());
  if (!record) {
    throw new ActionRefusal(`The site has no tenant "${slug.trim()}"`);
  }

  return { tenants, record };
};

const report: ActionTask<{ reason: string; details: string; contact: string; hideAfter: string; days: string }> = {
  namespace: 'tenant',
  action: 'report',
  title: 'Report Tenant',
  description:
    "Reports the tenant whose page asked to the space's people — fraud, content that should not be there, somebody posing as another, or other — with what happened (`details`) and, if the reporter wants an answer, a `contact`. Anyone may, account or not: once a day a person and tenant, a few an hour in all. The space's people read it (`tenant.reports`); with `hideAfter`, that many different people reporting it within `days` hide the tenant — suspended, `reports` — until they decide (the space's own rule, a setting of its own: `settings.get`). Answers a `message` for the reporter, the same whatever it did.",
  params: {
    reason: { type: 'text', canBind: true, defaultValue: 'other', label: `Why: ${REPORT_REASONS.join(', ')}` },
    details: { type: 'text', canBind: true, defaultValue: '', label: 'What happened' },
    contact: { type: 'text', canBind: true, defaultValue: '', label: 'How to reach the reporter (optional)' },
    hideAfter: { type: 'text', canBind: true, defaultValue: '0', label: 'Hidden by this many people (0: never)' },
    days: { type: 'text', canBind: true, defaultValue: String(REPORT_DAYS), label: 'Within so many days' }
  },
  run: async ({ reason, details, contact, hideAfter: hiding, days: within }, ctx) => {
    const tenants = storeOf(ctx);
    const kv = spaceKvOf(ctx);
    const { id } = tenantOf(ctx, 'tenant.report');
    const why = REPORT_REASONS.find(each => each === reason.trim());
    if (!why) {
      throw new ActionRefusal(`Pick why you report it: ${REPORT_REASONS.join(', ')}`);
    }

    const said = text(details, DETAILS_LENGTH);
    if (said.length < 10) {
      throw new ActionRefusal('Tell what happened, in a few words at least: it is what the site’s people read');
    }

    const hourly = await countRate(kv, ctx.callerId, 'tenant-report', { most: REPORTS_AN_HOUR, perSeconds: 3600 });
    if (!hourly.allowed) {
      throw new ActionRefusal('You sent many reports in a short while: try again in an hour');
    }

    const hideAfter = wholeIn(hiding, 'hideAfter', 0, 100);
    const days = wholeIn(within, 'days', 1, 90);
    const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
    if (!record) {
      throw new Error('The tenant of this request is gone');
    }

    const reporter = createHash('sha256')
      .update(`${String(ctx.spaceId)}:${ctx.callerId}`)
      .digest('base64url')
      .slice(0, 22);
    // A person's report of a tenant counts once a day: twice is the same voice.
    const first = await kv.swap(`tenant-report:${id}:${reporter}`, undefined, 1, DAY_SECONDS);
    if (!first) {
      throw new ActionRefusal('You reported it already today: the site’s people have it');
    }

    const at = nowSeconds();
    const entry: Omit<TenantReport, 'id'> = {
      tenant: id,
      reason: why,
      details: said,
      contact: text(contact, CONTACT_LENGTH),
      reporter,
      at,
      status: 'open'
    };
    await kv.listPut(reportsOf(id), { id: `r-${ctx.runId}`, score: at, value: entry }, { keep: KEPT });
    const reports = await readReports(kv, id);
    await index(kv, record, reports);
    ctx.log(`The tenant "${record.slug}" was reported (${why})`);

    // Hidden by its reports: that many different people within the days, on a tenant the space did not exempt.
    let hidden = false;
    if (hideAfter > 0 && record.status === 'active' && !(await exempted(kv, id))) {
      const since = at - days * DAY_SECONDS;
      const people = new Set(
        reports.filter(each => each.status === 'open' && each.at >= since).map(each => each.reporter)
      );
      if (people.size >= hideAfter && (await tenants.setStatus(record.slug, 'suspended', { reason: 'reports', at }))) {
        hidden = true;
        ctx.log(`The tenant "${record.slug}" is hidden: ${String(people.size)} people reported it`);
      }
    }

    await fireTenantHook(ctx, contract, record, 'reported', {
      reason: why,
      details: said,
      contact: entry.contact,
      open: reports.filter(each => each.status === 'open').length,
      hidden
    });
    if (hidden) {
      await fireTenantHook(ctx, contract, record, 'suspended', { reason: 'reports' });
    }

    // The same answer whatever it did: a reporter is never told what a report set off.
    return { message: 'Thank you — the site’s people will look at it.' };
  }
};

const reports: ActionTask<{ slug: string }> = {
  namespace: 'tenant',
  action: 'reports',
  title: 'List Tenant Reports',
  description:
    "The reports made of the space's tenants, for a role across the space holding `tenantManage`, on its own pages: with no `slug`, every tenant with reports open — the latest first, how many each — and with one, that tenant's reports, open and decided, and whether its reports may hide it (`autoHide`).",
  params: { slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug; none, every one)' } },
  run: async ({ slug }, ctx) => {
    const kv = spaceKvOf(ctx);
    if (slug.trim() === '') {
      if (ctx.tenant) {
        throw new Error("tenant.reports is the space's people's, on its own pages: not a tenant's page");
      }

      requirePermission(ctx, TENANT_PERMISSIONS.manage);
      const tenants = (await kv.listRange(INBOX, { order: 'desc' })).flatMap((entry): ReportedTenant[] => {
        const line = entry.value;

        return isRecord(line) && typeof line.slug === 'string' && typeof line.open === 'number'
          ? [
              {
                tenant: entry.id,
                slug: line.slug,
                name: typeof line.name === 'string' ? line.name : line.slug,
                open: line.open,
                last: typeof line.last === 'number' ? line.last : entry.score
              }
            ]
          : [];
      });

      return { tenants, open: tenants.reduce((total, each) => total + each.open, 0) };
    }

    const { record } = await spaceTenant(ctx, 'tenant.reports', slug);
    const kept = await readReports(kv, record.id);

    return {
      tenant: { id: record.id, slug: record.slug, name: record.name, status: record.status },
      reports: kept,
      open: kept.filter(each => each.status === 'open').length,
      autoHide: !(await exempted(kv, record.id))
    };
  }
};

const resolveReports: ActionTask<{ slug: string; outcome: string; note: string }> = {
  namespace: 'tenant',
  action: 'resolveReports',
  title: 'Decide Tenant Reports',
  description:
    "The space's people's decision on a tenant's open reports, named by its `slug`: `dismiss` — nothing wrong, and a tenant its reports hid is served again — or `uphold` — it is stopped, suspended as their own decision with a `note` of why, and only they serve it again. Answers the tenant's `status` and a `message`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    outcome: { type: 'text', canBind: true, defaultValue: 'dismiss', label: 'dismiss or uphold' },
    note: { type: 'text', canBind: true, defaultValue: '', label: 'Why (kept with a suspension)' }
  },
  run: async ({ slug, outcome, note }, ctx) => {
    const kv = spaceKvOf(ctx);
    const decided = outcome.trim();
    if (decided !== 'dismiss' && decided !== 'uphold') {
      throw new ActionRefusal(`"${decided}" is no decision: dismiss, or uphold`);
    }

    const { tenants, record } = await spaceTenant(ctx, 'tenant.resolveReports', slug);
    const contract = await contractOf(tenants);
    const kept = await readReports(kv, record.id);
    const open = kept.filter(each => each.status === 'open');
    for (const each of open) {
      const { id, ...value } = each;
      await kv.listPut(
        reportsOf(record.id),
        { id, score: each.at, value: { ...value, status: decided === 'dismiss' ? 'dismissed' : 'upheld' } },
        { keep: KEPT }
      );
    }

    await index(kv, record, await readReports(kv, record.id));
    const at = nowSeconds();
    const written = text(note, 500);
    let status = record.status;
    if (decided === 'uphold' && record.status !== 'rejected') {
      const note = written || `Upheld ${String(open.length)} report${open.length === 1 ? '' : 's'}`;
      const stopped = await tenants.setStatus(record.slug, 'suspended', { reason: 'manual', at, note });
      status = stopped?.status ?? status;
      // Told unless the space's people had stopped it already: hidden by its reports, or unpaid, it is their own
      // decision now — paying, or the reports' going, no longer serves it again.
      if (stopped && record.suspension?.reason !== 'manual') {
        await fireTenantHook(ctx, contract, record, 'suspended', { reason: 'manual', note });
      }
    } else if (decided === 'dismiss' && record.status === 'suspended' && record.suspension?.reason === 'reports') {
      const served = await tenants.setStatus(record.slug, 'active', null);
      status = served?.status ?? status;
      if (served) {
        await fireTenantHook(ctx, contract, record, 'served', { after: 'reports' });
      }
    }

    ctx.log(`The reports of the tenant "${record.slug}" were ${decided === 'dismiss' ? 'dismissed' : 'upheld'}`);
    const count = `${String(open.length)} report${open.length === 1 ? '' : 's'}`;

    return {
      status,
      message:
        decided === 'uphold'
          ? `Upheld ${count}: ${record.name} is suspended until you serve it again.`
          : `Dismissed ${count}${status === 'active' && record.status === 'suspended' ? `, and ${record.name} is served again` : ''}.`
    };
  }
};

const setAutoHide: ActionTask<{ slug: string; autoHide: string }> = {
  namespace: 'tenant',
  action: 'setAutoHide',
  title: 'Set Tenant Auto-Hide',
  description:
    "Whether a tenant's reports may hide it (`autoHide`: `on`, as every tenant starts, or `off` — a business the space vouches for, which rivals could otherwise take down by reporting it), named by its `slug`, for a role across the space holding `tenantManage`. Its reports are still taken and read either way. Answers `autoHide` and a `message`.",
  params: {
    slug: { type: 'text', canBind: true, defaultValue: '', label: 'The tenant (its slug)' },
    autoHide: { type: 'text', canBind: true, defaultValue: 'on', label: 'on or off' }
  },
  run: async ({ slug, autoHide }, ctx) => {
    const kv = spaceKvOf(ctx);
    const asked = autoHide.trim();
    if (asked !== 'on' && asked !== 'off') {
      throw new ActionRefusal(`"${asked}" is neither on nor off`);
    }

    const { record } = await spaceTenant(ctx, 'tenant.setAutoHide', slug);
    if (asked === 'off') {
      await kv.set(exemptKey(record.id), true);
    } else {
      await kv.delete(exemptKey(record.id));
    }

    ctx.log(`The tenant "${record.slug}" may ${asked === 'on' ? '' : 'not '}be hidden by its reports`);

    return {
      autoHide: asked === 'on',
      message:
        asked === 'on'
          ? `${record.name}'s reports may hide it again, as every tenant's.`
          : `${record.name} is never hidden by its reports: you read them, and decide.`
    };
  }
};

export const tenantReportTasks = [report, reports, resolveReports, setAutoHide] as ActionTask<
  Record<string, unknown>
>[];
