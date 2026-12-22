import type { SpaceTarget } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** A domain's settings as the hosting form reads them: its kept values, as text. */
export const configOf = (target: SpaceTarget): Record<string, string> =>
  Object.fromEntries(
    Object.entries(target.config ?? {}).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : []))
  );

/** Where a domain stands, in a word and a tone: the space's own address, connected, or waiting for its DNS. */
export const domainStanding = (target: SpaceTarget): { label: string; tone: StatusTone } => {
  if (target.ownAddress) {
    return { label: 'Your Plitzi address', tone: 'neutral' };
  }

  if (!target.verified) {
    return { label: 'DNS records missing', tone: 'caution' };
  }

  if (target.dns.lastCheckFailed) {
    return { label: 'DNS not found recently', tone: 'caution' };
  }

  return { label: 'Connected', tone: 'success' };
};

/**
 * A record's name as a DNS provider's form wants it: the part before the domain's zone (`_plitzi-verify` for
 * `_plitzi-verify.shop.example`), `@` for the domain itself. The zone is guessed as its last two labels, so the full
 * name is said beside it.
 */
export const recordHost = (name: string, domain: string): string => {
  const zone = domain.split('.').slice(-2).join('.');
  if (name === zone) {
    return '@';
  }

  return name.endsWith(`.${zone}`) ? name.slice(0, -(zone.length + 1)) : name;
};

/** What the hosting form says now, as the domain would be saved with it. */
export type HostingForm = {
  mode: SpaceTarget['mode'];
  /** The provider chosen, none when Plitzi serves it. */
  provider: string;
  values: Record<string, string>;
  /** The settings the chosen mode and provider show: only these are saved. */
  fieldKeys: readonly string[];
  /** The credential or bucket it signs in with, none when the provider asks for neither. */
  credential?: string;
  bucket?: string;
};

/** The bucket a domain keeps, as the form names one: `<cdn>/<bucket>`. */
export const keptBucketOf = (target: SpaceTarget): string =>
  target.bucket ? `${target.bucket.cdn.identifier}/${target.bucket.identifier}` : '';

/** Whether saving the form would change the domain: Save is offered only then. */
export const hostingChanged = (target: SpaceTarget, form: HostingForm): boolean => {
  if (form.mode !== target.mode) {
    return true;
  }

  const kept = configOf(target);
  const keptProvider = target.provider === 'ssr' ? '' : target.provider;

  return (
    (form.mode !== 'ssr' && form.provider !== keptProvider) ||
    form.fieldKeys.some(key => (form.values[key] ?? '') !== (kept[key] ?? '')) ||
    (form.credential !== undefined && form.credential !== (target.credential?.identifier ?? '')) ||
    (form.bucket !== undefined && form.bucket !== keptBucketOf(target))
  );
};
