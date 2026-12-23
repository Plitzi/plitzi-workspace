/** A call refused in words of its own — what was named is not there, what was sent is not what is taken — never a failure. */
export class RefusedCall extends Error {
  /** The code `failureOf` answers it with. */
  readonly extensions: { code: string };
  readonly status: number;

  constructor(message: string, code: 'missing' | 'bad-value' = 'missing') {
    super(message);
    this.name = 'RefusedCall';
    this.extensions = { code };
    this.status = code === 'missing' ? 404 : 400;
  }
}
