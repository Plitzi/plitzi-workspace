/** Why a server provider has no answer, as its page reads it (`errorMessage`): the reason said, the status, or neither. */
const failureMessage = (reason: string | undefined, status: number | undefined): string =>
  reason ??
  (status === undefined ? 'The data provider could not be reached' : `The data provider answered ${String(status)}`);

export default failureMessage;
