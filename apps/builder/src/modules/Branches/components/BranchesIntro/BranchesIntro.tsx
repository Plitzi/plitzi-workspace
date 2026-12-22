/**
 * What a branch is, drawn before the first is made: the draft going on, a change tried apart from it, shown to whoever
 * should see it, and brought back once approved — the idea, for whoever has never met it.
 */
const BranchesIntro = () => (
  <div className="flex flex-col items-center gap-3 px-4 py-5 text-center">
    <svg
      viewBox="0 0 220 90"
      className="w-full max-w-60"
      role="img"
      aria-label="A change tried separately from the draft"
    >
      <line x1="10" y1="30" x2="210" y2="30" className="stroke-ui-line-strong" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M40 30 C 60 30, 60 70, 85 70 L 140 70 C 165 70, 165 30, 185 30"
        fill="none"
        className="stroke-amber-500"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="1 0"
      />
      <circle cx="40" cy="30" r="6" className="fill-ui-panel stroke-ui-fg-muted" strokeWidth="2.5" />
      <circle cx="185" cy="30" r="6" className="fill-primary-500" />
      <circle cx="112" cy="70" r="6" className="fill-amber-500" />
      <text x="10" y="18" className="fill-ui-fg-subtle text-[11px]">
        Draft
      </text>
      <text x="112" y="88" textAnchor="middle" className="fill-amber-600 text-[11px] dark:fill-amber-300">
        your change, separate
      </text>
      <text x="185" y="18" textAnchor="middle" className="fill-primary-600 dark:fill-primary-300 text-[11px]">
        merged
      </text>
    </svg>
    <p className="text-ui-fg text-sm font-medium">Try a change without touching the draft</p>
    <p className="text-ui-fg-muted text-xs">
      A branch is a copy of the design that you can change freely. The draft and the live site stay as they are. Share
      its link with your client, ask for a review, and merge it into the draft once it is approved.
    </p>
  </div>
);

export default BranchesIntro;
