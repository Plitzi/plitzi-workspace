/** A request a provider was asked, as a test reads it back: its method, its address and its body. */
export type AskedRequest = { method: string; url: string; body: string; headers: Record<string, string> };

/** What a route answers: a status and a JSON body. */
export type RouteAnswer = { status?: number; body?: unknown };

/**
 * A payment provider faked at `fetch`: each route — `METHOD path`, the path matched to the end of the address before
 * its query — answers what the test says, and every request is kept. A request no route takes is a 404, as an id a
 * provider does not know is.
 */
export const fakeProvider = (routes: Record<string, (request: AskedRequest) => RouteAnswer>) => {
  const asked: AskedRequest[] = [];
  const fetcher: typeof fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const request: AskedRequest = {
      method: init?.method ?? 'GET',
      url,
      body: typeof init?.body === 'string' ? init.body : '',
      headers: Object.fromEntries(new Headers(init?.headers).entries())
    };
    asked.push(request);
    const path = new URL(url).pathname;
    const route = Object.entries(routes).find(([key]) => {
      const [method, pattern = ''] = key.split(' ', 2);

      return method === request.method && pattern !== '' && path.endsWith(pattern);
    });
    const answer = route ? route[1](request) : { status: 404, body: { error: { message: 'No such object' } } };

    return Promise.resolve(
      // A body-less status (204) takes no body at all, not even an empty one.
      new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status ?? 200,
        headers: { 'Content-Type': 'application/json' }
      })
    );
  };

  return { fetcher, asked };
};

/** A form body, read back into its fields: `metadata[plitzi_plan]` and all. */
export const formFields = (body: string): Record<string, string> => Object.fromEntries(new URLSearchParams(body));
