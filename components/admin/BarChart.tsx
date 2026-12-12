type Point = { label: string; value: number; count: number };

/** Dependency-free SVG bar chart: bar height = order value, number above = order count. */
export default function BarChart({ data, ariaLabel }: { data: Point[]; ariaLabel: string }) {
  const W = 720;
  const H = 220;
  const pad = { l: 8, r: 8, t: 22, b: 28 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - pad.l - pad.r) / data.length;
  const step = data.length > 14 ? Math.ceil(data.length / 8) : 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="#e7e5e4" />
      {data.map((d, i) => {
        const h = ((H - pad.t - pad.b) * d.value) / max;
        const x = pad.l + i * bw + bw * 0.15;
        const w = bw * 0.7;
        const y = H - pad.b - h;
        return (
          <g key={i}>
            <title>{`${d.label}: ₹${d.value.toLocaleString('en-IN')} · ${d.count} order${d.count === 1 ? '' : 's'}`}</title>
            <rect x={x} y={d.value === 0 ? H - pad.b - 1 : y} width={w} height={d.value === 0 ? 1 : h} rx={3} fill="#7c2038" />
            {d.count > 0 && data.length <= 14 && (
              <text x={x + w / 2} y={y - 5} textAnchor="middle" fontSize="11" fill="#a98228" fontWeight="600">{d.count}</text>
            )}
            {i % step === 0 && (
              <text x={x + w / 2} y={H - 9} textAnchor="middle" fontSize="10" fill="#78716c">{d.label}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
