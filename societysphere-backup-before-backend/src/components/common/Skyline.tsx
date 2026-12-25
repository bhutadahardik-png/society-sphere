/** 2D illustration used on small screens and when 3D is unavailable. */
export function Skyline() {
  const towers = [[40, 130, 90], [150, 80, 100], [270, 150, 80], [370, 105, 95], [485, 165, 70]];
  return (
    <svg viewBox="0 0 600 320" preserveAspectRatio="xMidYMax slice" className="size-full bg-primary/10" aria-hidden="true">
      {towers.map(([x, y, w]) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={280 - y} rx="4" className="fill-primary" opacity="0.8" />
          {Array.from({ length: Math.floor((270 - y) / 22) * 3 }, (_, i) => (
            <rect key={i} x={x + 12 + (i % 3) * ((w - 36) / 2)} y={y + 12 + Math.floor(i / 3) * 22} width="12" height="11" className="fill-surface" opacity="0.85" />
          ))}
        </g>
      ))}
      <rect y="280" width="600" height="40" className="fill-success" opacity="0.45" />
      {[20, 130, 250, 350, 470, 570].map((x) => <g key={x}><rect x={x - 2} y="262" width="4" height="22" fill="#7c5a3a" /><circle cx={x} cy="256" r="14" className="fill-success" /></g>)}
    </svg>
  );
}
