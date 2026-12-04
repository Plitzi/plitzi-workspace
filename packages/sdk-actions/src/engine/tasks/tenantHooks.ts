import { isSingleEmailAddress, readSmtpCredential } from '@plitzi/sdk-shared/actions';
import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';
import { MANUAL_BILLING } from '@plitzi/sdk-shared/tenants/billing';

import { contractOf, requirePermission, storeOf, tenantOf } from './tenant';
import { fireTenantHook } from './tenantEvents';

import type { ActionTask } from '../types';

/**
 * The tenant's own people written to (`tenant.notify`), and a plan paid by hand about to run out reminded of
 * (`tenant.remindRenewals`): what a space's hooks (`tenantEvents.ts`) and schedules use to tell a tenant what happened.
 */

const MAX_SUBJECT = 200;
const MAX_TEXT = 20_000;
const ROLE = /^[A-Za-z][A-Za-z0-9_-]{0,39}$/;

const notify: ActionTask<{ credential: string; subject: string; text: string; roles: string; field: string }> = {
  namespace: 'tenant',
  action: 'notify',
  title: 'Notify Tenant',
  description:
    "Writes to the people of the tenant the run is for — the accounts holding one of `roles` in it (`owner`), and the address its brand keeps in `field` (`email`), either or both — a plain-text message each, through an SMTP server the space holds as a credential. Only ever the tenant's own people: whom is the platform's to know, never a parameter's. Answers how many it was `sent` to, and who it could not reach.",
  params: {
    credential: {
      type: 'text',
      canBind: false,
      defaultValue: '',
      label: 'SMTP server (credential)',
      credentialProvider: 'smtp'
    },
    subject: { type: 'text', canBind: true, defaultValue: '', label: 'Subject' },
    text: { type: 'codemirror-text', canBind: true, defaultValue: '', label: 'Text' },
    roles: { type: 'text', canBind: true, defaultValue: 'owner', label: 'To the accounts holding (roles, by commas)' },
    field: { type: 'text', canBind: true, defaultValue: '', label: 'And to the address its brand keeps in (a field)' }
  },
  run: async ({ credential, subject, text, roles, field }, ctx) => {
    const tenants = storeOf(ctx);
    const { id } = tenantOf(ctx, 'tenant.notify');
    const identifier = credential.trim();
    if (identifier === '') {
      throw new Error('This step names no SMTP credential to send through — add one in Credentials and pick it here');
    }

    const title = subject.trim();
    if (title === '' || /[\r\n]/.test(title) || title.length > MAX_SUBJECT) {
      throw new Error(`The subject must be one line of 1 to ${String(MAX_SUBJECT)} characters`);
    }

    if (text.trim() === '' || text.length > MAX_TEXT) {
      throw new Error(`The text must have 1 to ${String(MAX_TEXT)} characters`);
    }

    const asked = roles
      .split(',')
      .map(role => role.trim())
      .filter(Boolean);
    const wrong = asked.find(role => !ROLE.test(role));
    if (wrong) {
      throw new Error(`"${wrong}" is not a role's name`);
    }

    const [contract, record] = await Promise.all([contractOf(tenants), tenants.get(id)]);
    if (!record) {
      throw new Error('The tenant of this request is gone');
    }

    const key = field.trim();
    if (key !== '' && !Object.hasOwn(contract.brand, key)) {
      throw new Error(`"${key}" is not a field of the tenants' brand`);
    }

    const people = asked.length > 0 ? await tenants.people(id) : [];
    if (people === undefined) {
      ctx.log(
        `This server's tenant store keeps none of a tenant's people (adapters.tenants.store.people): nobody holding ${asked.join(' or ')} in "${record.slug}" is written to`
      );
    }

    const kept = key === '' ? undefined : record.brand[key];
    const addresses = [
      ...(people ?? []).filter(person => asked.includes(person.role)).map(person => person.email.trim().toLowerCase()),
      ...(typeof kept === 'string' && kept.trim() !== '' ? [kept.trim().toLowerCase()] : [])
    ];
    const recipients = [...new Set(addresses)].filter(address => isSingleEmailAddress(address));
    if (recipients.length === 0) {
      ctx.log(
        `Nobody of the tenant "${record.slug}" to write to: no ${asked.join(' or ') || 'role'}, and no ${key || 'address'}`
      );

      return { sent: 0, unreached: [] };
    }

    const stored = await ctx.credential(identifier);
    if (!stored) {
      throw new Error(`This space has no SMTP credential called "${identifier}" — add it in Credentials`);
    }

    const reading = readSmtpCredential(stored);
    if (!('settings' in reading)) {
      throw new Error(
        `Credential "${identifier}" is not a usable SMTP server: ${reading.problems.map(problem => `${problem.key} — ${problem.message}`).join('; ')}`
      );
    }

    // One message each: nobody of the tenant reads who else it went to.
    const unreached: string[] = [];
    const reasons: string[] = [];
    for (const to of recipients) {
      try {
        await ctx.email.send(ctx.spaceId, reading.settings, { to, subject: title, text }, ctx.signal);
      } catch (error) {
        unreached.push(to);
        reasons.push(error instanceof Error ? error.message : String(error));
        ctx.log(`Could not write to one of the tenant "${record.slug}": ${reasons.at(-1) ?? ''}`);
      }
    }

    // Reaching none of them is the step failing, retried as any is: a notice that "succeeded" delivering nothing was
    // said nowhere a deployment looks.
    if (unreached.length === recipients.length) {
      throw new Error(
        `The message reached none of the tenant "${record.slug}"'s ${String(recipients.length)} addresses, through credential "${identifier}": ${[...new Set(reasons)].join('; ')}`
      );
    }

    return { sent: recipients.length - unreached.length, unreached };
  }
};

const DAY_SECONDS = 86_400;

/** The most days ahead a reminder may be set: a month. */
const MOST_DAYS_AHEAD = 31;

const PAGE = 100;

const remindRenewals: ActionTask<{ daysAhead: string }> = {
  namespace: 'tenant',
  action: 'remindRenewals',
  title: 'Remind Tenant Renewals',
  description:
    "Starts the space's `renewDue` hook (`settings.tenants.hooks`) for every active tenant whose plan, paid by hand, runs out within `daysAhead` days — and its `paymentFailed` hook (`provider: 'manual'`) for one whose day passed unpaid — once for each day it runs out on, however often it runs. For a schedule, or a role across the space holding `tenantManage`; not on a tenant's page. Answers the `reminded` slugs, and the `overdue` ones.",
  params: { daysAhead: { type: 'text', canBind: true, defaultValue: '7', label: 'Days ahead' } },
  run: async ({ daysAhead }, ctx) => {
    const tenants = storeOf(ctx);
    if (ctx.tenant) {
      throw new Error("tenant.remindRenewals is the space's, from a schedule or its own pages: not a tenant's page");
    }

    if (ctx.trigger !== 'schedule') {
      requirePermission(ctx, TENANT_PERMISSIONS.manage);
    }

    const days = Number(daysAhead.trim());
    if (!Number.isInteger(days) || days < 1 || days > MOST_DAYS_AHEAD) {
      throw new ActionRefusal(
        `The days ahead are a whole number from 1 to ${String(MOST_DAYS_AHEAD)}, not "${daysAhead}"`
      );
    }

    const contract = await contractOf(tenants);
    const hooks = contract.hooks ?? {};
    if (!hooks.renewDue && !hooks.paymentFailed) {
      return {
        reminded: [],
        overdue: [],
        message: 'The space starts no `renewDue` nor `paymentFailed` hook: nobody to tell.'
      };
    }

    const kv = ctx.spaceKv;
    if (!kv) {
      throw new Error('This server keeps no store for the space: a reminder cannot be kept from repeating');
    }

    const now = Math.floor(Date.now() / 1000);
    const reminded: string[] = [];
    const overdue: string[] = [];
    let after: string | undefined;
    do {
      const page = await tenants.list({ limit: PAGE, status: 'active', ...(after ? { after } : {}) });
      for (const record of page.tenants) {
        const billing = record.billing;
        if (
          billing?.provider !== MANUAL_BILLING ||
          billing.status !== 'active' ||
          billing.renewsAt === undefined ||
          billing.renewsAt > now + days * DAY_SECONDS
        ) {
          continue;
        }

        // Its day passed, unpaid: told once, as a provider's failed payment is — the space's grace runs from it.
        const lapsed = billing.renewsAt <= now;
        const event = lapsed ? 'paymentFailed' : 'renewDue';
        if (!hooks[event]) {
          continue;
        }

        // Once for the day it runs out on: renewed, a new day is told of in turn.
        const first = await kv.swap(
          `tenant-${event}:${record.id}:${String(billing.renewsAt)}`,
          undefined,
          1,
          (days + MOST_DAYS_AHEAD) * DAY_SECONDS
        );
        if (!first) {
          continue;
        }

        await fireTenantHook(ctx, contract, record, event, {
          plan: billing.plan,
          provider: MANUAL_BILLING,
          renewsAt: billing.renewsAt,
          ...(billing.seats ? { seats: billing.seats } : {})
        });
        (lapsed ? overdue : reminded).push(record.slug);
      }

      after = page.next;
    } while (after);

    return {
      reminded,
      overdue,
      message:
        reminded.length + overdue.length === 0
          ? `No plan paid by hand runs out within ${String(days)} days, nor ran out, that was not told already.`
          : [
              reminded.length > 0 ? `Reminded ${String(reminded.length)}: ${reminded.join(', ')}.` : '',
              overdue.length > 0 ? `Overdue ${String(overdue.length)}: ${overdue.join(', ')}.` : ''
            ]
              .filter(Boolean)
              .join(' ')
    };
  }
};

export const tenantHookTasks = [notify, remindRenewals] as ActionTask<Record<string, unknown>>[];
