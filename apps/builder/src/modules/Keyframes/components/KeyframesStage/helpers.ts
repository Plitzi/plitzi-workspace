/** What the stage's square plays: the keyframes run linearly, from where it stands — held there while paused. */
export const subjectAnimation = ({
  played,
  duration,
  playing,
  from,
  alternate
}: {
  played: string;
  duration: number;
  playing: boolean;
  /** 0–100: where it plays from, or is held at. */
  from: number;
  alternate: boolean;
}): string => {
  // A negative delay starts it part-way: held at 100% it ends, and `both` keeps the last frame shown.
  const delay = `${String(-((from / 100) * duration))}s`;

  return playing
    ? `${played} ${String(duration)}s linear ${delay} infinite ${alternate ? 'alternate' : 'normal'} both running`
    : `${played} ${String(duration)}s linear ${delay} 1 normal both paused`;
};
