import { cn } from "@/lib/utils";

/** Small hand-drawn SVG charts for the private area. Colours come from the VulnVerse theme tokens. */

const polar = (cx: number, cy: number, r: number, angle: number) => [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];

/** Ring gauge (0–1), like the reference's circular KPIs. */
export const RingGauge = ({ value, label, size = 56 }: { value: number; label: string; size?: number }) => {
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.round(value * 100);
  return (
    <div className="relative flex-none" style={{ width: size, height: size }} role="img" aria-label={`${label} : ${percent} %`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--border))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--accent))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference * value} ${circumference}`}
          style={{ filter: "drop-shadow(0 0 4px hsl(var(--accent) / .6))" }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted-foreground">{percent}%</span>
    </div>
  );
};

/** Row of thin vertical bars (one per value), like the reference's bar sparkline. */
export const MiniBars = ({ values, label }: { values: number[]; label: string }) => {
  const max = Math.max(...values, 1);
  return (
    <div className="flex h-12 items-end gap-1" role="img" aria-label={label}>
      {values.map((value, index) => (
        <span
          key={index}
          className="w-1.5 rounded-full bg-accent/80"
          style={{ height: `${Math.max(12, (value / max) * 100)}%`, opacity: 0.45 + (value / max) * 0.55 }}
        />
      ))}
    </div>
  );
};

/** Horizontal bar with value on the left and label on the right, over a dashed track. */
/** A null value means "no data yet" (e.g. never analysed): shown as `emptyLabel`, never as 0. */
export const ProgressRow = ({ label, value, max, suffix, emptyLabel = "Non analysé" }: { label: string; value: number | null; max: number; suffix?: string; emptyLabel?: string }) => (
  <div>
    <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
      {value === null ? (
        <span className="text-xs text-muted-foreground">{emptyLabel}</span>
      ) : (
        <span className="font-medium text-foreground">{value}{suffix && <span className="ml-1 text-xs font-normal text-muted-foreground">{suffix}</span>}</span>
      )}
      <span className="truncate font-mono text-xs text-muted-foreground">{label}</span>
    </div>
    <div className="app-track relative">
      {value !== null && (
        <span
          className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-accent shadow-[0_0_10px_hsl(var(--accent)/.6)]"
          style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }}
        />
      )}
    </div>
  </div>
);

export type PolarSlice = { label: string; value: number; colorVar: string };

/** Polar-area ("rose") chart over concentric rings, like the reference's findings chart. */
export const PolarChart = ({ slices, className }: { slices: PolarSlice[]; className?: string }) => {
  const size = 220;
  const center = size / 2;
  const maxRadius = 96;
  const max = Math.max(...slices.map((slice) => slice.value), 1);
  const step = (Math.PI * 2) / slices.length;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn("h-auto w-full", className)} role="img" aria-label={`Répartition des états : ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
      {[0.25, 0.5, 0.75, 1].map((ring) => (
        <circle key={ring} cx={center} cy={center} r={maxRadius * ring} fill="none" stroke="hsl(var(--border))" strokeWidth={1} />
      ))}
      {slices.map((_, index) => {
        const [x, y] = polar(center, center, maxRadius, index * step - Math.PI / 2);
        return <line key={index} x1={center} y1={center} x2={x} y2={y} stroke="hsl(var(--border))" strokeWidth={1} />;
      })}
      {slices.map((slice, index) => {
        if (!slice.value) return null;
        const radius = 18 + (slice.value / max) * (maxRadius - 18);
        const start = index * step - Math.PI / 2 + 0.04;
        const end = (index + 1) * step - Math.PI / 2 - 0.04;
        const [x1, y1] = polar(center, center, radius, start);
        const [x2, y2] = polar(center, center, radius, end);
        const large = end - start > Math.PI ? 1 : 0;
        return (
          <path
            key={slice.label}
            d={`M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`}
            fill={`hsl(var(${slice.colorVar}) / .35)`}
            stroke={`hsl(var(${slice.colorVar}))`}
            strokeWidth={1.5}
          />
        );
      })}
      <circle cx={center} cy={center} r={16} fill="hsl(var(--card))" stroke="hsl(var(--border))" />
      <text x={center} y={center + 4} textAnchor="middle" fontSize={12} fill="hsl(var(--foreground))">{total}</text>
    </svg>
  );
};
