import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';

import { replayPaceOf } from '@pmodules/Collaboration/helpers/agentReplay';
import { FOLLOW_AGENTS_KEY } from '@pmodules/Collaboration/helpers/collaboratorPlaces';
import { AGENT_REPLAY_KEY, AGENT_REPLAY_PACE_KEY } from '@pmodules/Collaboration/hooks/useAgentReplay';

import AgentPace from '../AgentPace';
import AgentSwitch from '../AgentSwitch';

import type { ReplayPace } from '@pmodules/Collaboration/helpers/agentReplay';

/**
 * How the agent's work shows in this builder — only that: what is saved is the same either way. Its changes one by
 * one with its cursor, at the pace chosen, or all at once; and whether the canvas goes with it as it joins.
 */
const AgentSettings = () => {
  const [watchBuild, setWatchBuild] = useStorage<boolean>(AGENT_REPLAY_KEY, true);
  const [keptPace, setPace] = useStorage<ReplayPace>(AGENT_REPLAY_PACE_KEY, 'auto');
  const [followAgents, setFollowAgents] = useStorage<boolean>(FOLLOW_AGENTS_KEY, true);

  return (
    <div className="flex flex-col gap-2">
      <AgentSwitch
        id="agent-watch-build"
        label="Watch it build"
        says="Changes by the agent you follow appear one by one, with its cursor on each. Everyone else's appear at once. Turn this off to see them all at once."
        checked={watchBuild}
        onChange={setWatchBuild}
      />
      {watchBuild && <AgentPace id="agent-replay-pace" pace={replayPaceOf(keptPace)} onChange={setPace} />}
      <AgentSwitch
        id="agent-follow-joins"
        label="Follow my agent when it joins"
        says="The canvas goes where your agent works, unless you are already following someone. Other members' agents are never followed automatically. To stop, click its avatar or press Esc."
        checked={followAgents}
        onChange={setFollowAgents}
      />
    </div>
  );
};

export default AgentSettings;
