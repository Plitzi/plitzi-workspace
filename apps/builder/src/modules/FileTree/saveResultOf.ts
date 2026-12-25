type SaveAnswer<Problem, Refusal> = {
  ok: boolean;
  version?: string | null;
  problems: Problem[];
  refusal?: Refusal | null;
};

type SaveResult<Problem, Refusal> =
  { ok: true; version: string } | { ok: false; problems: Problem[] } | { ok: false; refusal: Refusal };

/** What saving answered, read from the one shape GraphQL carries it in — the three answers the platform gives. */
const saveResultOf = <Problem, Refusal>(
  answer: SaveAnswer<Problem, Refusal> | undefined
): SaveResult<Problem, Refusal> | undefined => {
  if (!answer) {
    return undefined;
  }

  if (answer.ok && answer.version) {
    return { ok: true, version: answer.version };
  }

  return answer.refusal ? { ok: false, refusal: answer.refusal } : { ok: false, problems: answer.problems };
};

export default saveResultOf;
