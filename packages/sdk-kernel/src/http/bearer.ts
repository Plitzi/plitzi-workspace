import { sameSecret } from '../secrets';

/** Whether an `Authorization` header carries this secret as its bearer token. */
export const bearerMatches = (header: string | undefined, secret: string): boolean =>
  header !== undefined && sameSecret(header, `Bearer ${secret}`);
