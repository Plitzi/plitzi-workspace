/** Where a line's words name the space: drawn apart from the words around it, written in what is copied. */
export const SPACE_NAME = '{space}';

/** The words as they are copied, the space named in them. */
export const withSpaceName = (words: string, name: string): string => words.split(SPACE_NAME).join(name);

/** One step of a line done in several places — a terminal, the agent, the browser: what to do, and what to type. */
export type AgentStep = { say: string; code?: string };

/**
 * A line to copy: what it is for, the words, and whether it is a command for a terminal or words for the agent. A line
 * done in several places says each as a step (`steps`): its `text` is then the one thing typed that names it.
 */
export type AgentLine = {
  id: string;
  label: string;
  text: string;
  kind: 'command' | 'prompt' | 'steps';
  note?: string;
  steps?: AgentStep[];
};

/**
 * One way of working with an agent: what is set up once, step by step — or in one go some other way, no step of those
 * (`instead`) —, and what to tell it as the work goes.
 */
export type AgentWay = { setup: AgentLine[]; instead?: AgentLine; prompts: AgentLine[] };

/** The space the lines are written for, and where this deployment's MCP server answers — none where it runs none. */
export type AgentSpace = { name: string; permanentUrl: string; mcpServer?: string };

/** What the MCP server is called in every agent it is added to: the name its tools are listed under. */
const SERVER = 'plitzi';

/**
 * How an agent signs in to an MCP server: a command in a terminal, or one typed inside a session of the agent — started
 * by `session`, fresh when one already open does not see a server added since (`fresh`), and done there by `then`.
 */
type SignIn = { terminal: string } | { session: string; type: string; then?: string; fresh?: boolean };

/**
 * The agents the panel writes for: how each adds an MCP server over HTTP, how — and where — it signs in to it, the
 * command that starts it, and whether it reads the project's `AGENTS.md` by itself — Gemini CLI reads its own
 * `GEMINI.md`, so it is told.
 */
export const AGENTS = [
  {
    id: 'claude',
    label: 'Claude Code',
    start: 'claude',
    readsAgents: true,
    add: (url: string) => `claude mcp add --transport http --scope user ${SERVER} ${url}`,
    signIn: { session: 'claude', type: '/mcp', then: `pick ${SERVER}, then Authenticate`, fresh: true } as SignIn
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    start: 'opencode',
    readsAgents: true,
    add: (url: string) => `opencode mcp add ${SERVER} --url ${url}`,
    signIn: { terminal: `opencode mcp auth ${SERVER}` } as SignIn
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    start: 'gemini',
    readsAgents: false,
    add: (url: string) => `gemini mcp add --scope user --transport http ${SERVER} ${url}`,
    signIn: { session: 'gemini', type: `/mcp auth ${SERVER}` } as SignIn
  },
  {
    id: 'codex',
    label: 'Codex',
    start: 'codex',
    readsAgents: true,
    add: (url: string) => `codex mcp add ${SERVER} --url ${url}`,
    signIn: { terminal: `codex mcp login ${SERVER}` } as SignIn
  }
] as const;

export type AgentId = (typeof AGENTS)[number]['id'];

/** Signing in, step by step: where each thing is typed, and the browser where the space is chosen. */
const signInSteps = (agent: (typeof AGENTS)[number]): AgentStep[] => {
  const { signIn } = agent;
  const browser = { say: `Plitzi opens in your browser: sign in, and choose ${SPACE_NAME}.` };
  if ('terminal' in signIn) {
    return [{ say: 'In a terminal:', code: signIn.terminal }, browser];
  }

  return [
    {
      say: signIn.fresh
        ? `Start a new ${agent.label} session — a session that is already open will not see Plitzi:`
        : `Start ${agent.label}:`,
      code: signIn.session
    },
    { say: signIn.then ? `Inside it, type this, ${signIn.then}:` : 'Inside it, type:', code: signIn.type },
    browser
  ];
};

export const isAgentId = (value: unknown): value is AgentId => AGENTS.some(agent => agent.id === value);

/**
 * Working on a space with an agent, the two ways this builder offers — one list, read by the panel and held by its test:
 *
 * - **As a collaborator**: the agent joins the space itself over Plitzi's MCP server, signed in as the person, and
 *   every change it makes is the draft here, made as it makes it — it shows among the collaborators.
 * - **On the computer**: the space taken out as a project with the CLI (`plitzi create --from`), run there, and kept in
 *   step with the space in the cloud — its changes brought in (`space pull`), the project's sent back as the draft
 *   (`space push`). The project carries `AGENTS.md` and Plitzi's skills for whichever agent works in it.
 *
 * Not both at once on one space: a change made here or over the MCP while the project is out makes its push wait for a
 * pull.
 */
export const agentSteps = (
  { permanentUrl, mcpServer }: Omit<AgentSpace, 'name'>,
  agentId: AgentId
): { collaborator?: AgentWay; local: AgentWay } => {
  const agent = AGENTS.find(each => each.id === agentId) ?? AGENTS[0];
  const folder = permanentUrl;
  // Every choice `create` would ask, said: with nobody at the terminal it asks none and refuses.
  const create = `plitzi create ${folder} --from ${permanentUrl} --package-manager npm --mode server --source local`;
  const guide = agent.id === 'claude' ? 'CLAUDE.md' : 'AGENTS.md';

  return {
    collaborator: mcpServer
      ? {
          setup: [
            {
              id: 'add',
              label: `Add Plitzi to ${agent.label}`,
              text: agent.add(mcpServer),
              kind: 'command',
              // Claude Code and Gemini CLI add it for the user (`--scope user`), Codex keeps it in its one config: every
              // folder sees it. OpenCode's own scope is its to say.
              note: agent.id === 'opencode' ? 'Once.' : 'Once, for all your folders.'
            },
            {
              id: 'login',
              label: `Sign in, and choose ${SPACE_NAME}`,
              text: 'terminal' in agent.signIn ? agent.signIn.terminal : agent.signIn.type,
              kind: 'steps',
              steps: signInSteps(agent),
              note: `It only sees ${SPACE_NAME}. To use another space, sign out of ${SERVER} in ${agent.label} and sign in again.`
            }
          ],
          ...(agent.id === 'claude' && {
            instead: {
              id: 'claude-app',
              label: 'Connect the Claude app',
              text: mcpServer,
              kind: 'command',
              note: `Go to Settings → Connectors → Add custom connector and enter this address. When you connect, sign in to Plitzi and choose ${SPACE_NAME}.`
            }
          }),
          prompts: [
            {
              id: 'join',
              label: 'To start',
              kind: 'prompt',
              text:
                `Open my Plitzi space "${SPACE_NAME}" with the ${SERVER} tools and tell me what its pages are. I am in its ` +
                'builder, and I see each change you make as you make it. If you cannot see it, say so and do not pick ' +
                'another: I sign in again and choose it.'
            },
            {
              id: 'change',
              label: 'A change',
              kind: 'prompt',
              text:
                `On the home page, <what you want>. Make it with the ${SERVER} tools, check the page for issues ` +
                'afterwards, and tell me what you changed.'
            }
          ]
        }
      : undefined,
    local: {
      setup: [
        {
          id: 'cli',
          label: 'Install the CLI and sign in',
          text: 'npm install -g @plitzi/cli && plitzi login',
          kind: 'command',
          note: 'You only do this once. You sign in through your browser: the CLI never asks for a password.'
        },
        {
          id: 'project',
          label: 'Bring this space to your computer and start it',
          text: `${create} && cd ${folder} && plitzi space use && npm run start:dev`,
          kind: 'command',
          note: `plitzi space use asks in the browser which space the CLI should use. Choose ${SPACE_NAME}, so that your work is sent here.`
        },
        {
          id: 'start',
          label: `Start ${agent.label} in that folder`,
          text: agent.start,
          kind: 'command',
          note: agent.readsAgents
            ? `It reads the project’s ${guide} on its own: how a space is written, and Plitzi’s skills.`
            : 'First tell it to read AGENTS.md: it looks for GEMINI.md, which the project does not have.'
        }
      ],
      prompts: [
        {
          id: 'all',
          label: 'Do all of it from an empty folder',
          kind: 'prompt',
          text:
            `Use the Plitzi CLI to work on my Plitzi space "${SPACE_NAME}" on this computer: install it if it is missing ` +
            '(npm install -g @plitzi/cli), sign me in with plitzi login, bring the space here with ' +
            `${create}, connect the CLI to it with plitzi space use (I choose ${SPACE_NAME} in the browser), start it with ` +
            `npm run start:dev in ${folder}/ and tell me the address it serves. Then read ${folder}/${guide}.`
        },
        {
          id: 'pull',
          label: 'Bring in changes from the cloud',
          kind: 'prompt',
          text:
            'Bring in what changed on Plitzi with plitzi space pull, and tell me what came in. If a file changed on ' +
            'both sides, show me the two and ask me before choosing.'
        },
        {
          id: 'change',
          label: 'Make a change and check it',
          kind: 'prompt',
          text:
            'On the home page, <what you want>. Write it in src/space as the skills say, check it with plitzi space ' +
            'lint, and show me a screenshot of the page with plitzi page shot /.'
        },
        {
          id: 'push',
          label: 'Send it to the cloud as the draft',
          kind: 'prompt',
          text:
            'Check the project with plitzi space lint, then put it on Plitzi as the space’s draft with plitzi space ' +
            'push, and tell me what went up. If it is refused because the draft changed in the builder, pull first — ' +
            'never --force unless I say so.'
        }
      ]
    }
  };
};
