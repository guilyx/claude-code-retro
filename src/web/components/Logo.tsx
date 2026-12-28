/** The Claude Mixtape cassette. Left reel is a little spark; reels spin when `spin` is on. */
export function Cassette({ size = 64, spin = false, className = '' }: { size?: number; spin?: boolean; className?: string }) {
  const spark = (
    <g className={spin ? 'reel spin' : 'reel'}>
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="-1.2" y="-5.5" width="2.4" height="11" rx="1.2" transform={`rotate(${a})`} />
      ))}
    </g>
  );
  return (
    <svg className={`cassette ${className}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="10" width="60" height="44" rx="9" fill="var(--clay, #D97757)" />
      <rect x="9" y="16" width="46" height="22" rx="5" fill="#1A1714" />
      <circle cx="22" cy="27" r="7" fill="#F4EFE6" />
      <circle cx="42" cy="27" r="7" fill="#F4EFE6" />
      <g transform="translate(22 27)" fill="var(--clay, #D97757)">
        {spark}
      </g>
      <g transform="translate(42 27)" fill="#1A1714">
        <g className={spin ? 'reel spin' : 'reel'}>
          <circle r="2.6" />
          <rect x="-0.8" y="-5" width="1.6" height="3" rx="0.8" />
          <rect x="-0.8" y="2" width="1.6" height="3" rx="0.8" />
        </g>
      </g>
      <path d="M16 54 L20 44 H44 L48 54 Z" fill="var(--clay-deep, #B4532F)" />
    </svg>
  );
}

export function Wordmark({ year }: { year: number }) {
  return (
    <span className="wordmark">
      <Cassette size={28} />
      <span>
        Claude <em>Mixtape</em>
        <small>’{String(year).slice(2)}</small>
      </span>
    </span>
  );
}

/** Eight-ray spark used as a decorative motif. */
export function Spark({ size = 80, className = '', style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={`spark ${className}`} width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" style={style}>
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="-7" y="-48" width="14" height="96" rx="7" transform={`rotate(${a})`} fill="currentColor" />
      ))}
    </svg>
  );
}
