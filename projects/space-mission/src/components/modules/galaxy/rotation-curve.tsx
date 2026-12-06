import { circularSpeedKms } from "@/modules/galaxy/potential";
import { R_SUN } from "@/modules/galaxy/constants";

const W = 232;
const H = 120;
const RMAX = 60000;
const VMAX = 260;
const x = (r: number) => 30 + (r / RMAX) * (W - 40);
const y = (v: number) => H - 22 - (v / VMAX) * (H - 36);
function path(dm: boolean) {
  let d = "";
  for (let r = 500; r <= RMAX; r += 1000)
    d += `${d ? "L" : "M"}${x(r).toFixed(1)} ${y(circularSpeedKms(r, dm)).toFixed(1)}`;
  return d;
}
const WITH = path(true);
const WITHOUT = path(false);

/** Model rotation curve: circular speed vs distance from the centre, with and without the dark-matter halo. */
export function RotationCurve({ dm }: { dm: boolean }) {
  return (
    <div className="pointer-events-auto rounded-xl border border-border bg-surface/90 p-2 backdrop-blur">
      <div className="mb-1 text-xs font-medium text-fg">Rotation curve (illustrative model)</div>
      <svg
        width={W}
        height={H}
        role="img"
        aria-label="Orbital speed versus distance from the galactic centre, with and without dark matter"
      >
        <line x1={30} y1={y(0)} x2={W - 10} y2={y(0)} stroke="#2c353d" />
        <line x1={30} y1={y(0)} x2={30} y2={y(VMAX)} stroke="#2c353d" />
        {[0, 100, 200].map((v) => (
          <g key={v}>
            <text x={26} y={y(v) + 3} textAnchor="end" fontSize="9" fill="#8d948c">
              {v}
            </text>
            <line x1={30} y1={y(v)} x2={W - 10} y2={y(v)} stroke="#2c353d" strokeDasharray="2 3" />
          </g>
        ))}
        {[0, 20000, 40000, 60000].map((r) => (
          <text key={r} x={x(r)} y={H - 8} textAnchor="middle" fontSize="9" fill="#8d948c">
            {r / 1000}k
          </text>
        ))}
        <path
          d={WITHOUT}
          fill="none"
          stroke="#7a8fa8"
          strokeWidth={dm ? 1.2 : 2.4}
          strokeDasharray={dm ? "4 3" : undefined}
        />
        <path
          d={WITH}
          fill="none"
          stroke="#b891ff"
          strokeWidth={dm ? 2.4 : 1.2}
          strokeDasharray={dm ? undefined : "4 3"}
        />
        <circle cx={x(R_SUN)} cy={y(circularSpeedKms(R_SUN, true))} r={3.5} fill="#ffd45c" />
        <text x={x(R_SUN) + 6} y={y(circularSpeedKms(R_SUN, true)) - 6} fontSize="9" fill="#ffd45c">
          Sun
        </text>
      </svg>
      <div className="flex gap-3 text-[11px] text-muted">
        <span>
          <span className="text-[#b891ff]">━</span> with dark matter
        </span>
        <span>
          <span className="text-[#7a8fa8]">━</span> visible only
        </span>
      </div>
      <div className="text-[10px] text-muted">km/s vs distance (ly) from centre</div>
    </div>
  );
}
