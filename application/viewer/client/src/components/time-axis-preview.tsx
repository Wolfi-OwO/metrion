import { useRef, useState } from 'react';

/**
 * The landing page's one demonstration: three metrics on one clock. Moving the single cursor moves all three readings
 * at once, which is the claim the headline makes, so the visitor can test it instead of reading it.
 * The samples are invented and the figure says nothing about a real server.
 */
const SAMPLES = 97; // one a minute
const START_MINUTE = 13 * 60 + 25;
const HOME = 67; // 14:32, on the shared spike
const W = 440;
const H = 64;

function samples(seed: number, spikeHeight: number): number[] {
  return Array.from({ length: SAMPLES }, (_, i) => {
    const t = i / (SAMPLES - 1);
    const base = 0.35 + 0.12 * Math.sin(t * 9 + seed) + 0.06 * Math.sin(t * 23 + seed * 2);
    return base * 0.8 + Math.exp(-(((t - 0.7) / 0.035) ** 2)) * spikeHeight;
  });
}

const STRIPS = [
  {
    name: 'cpu.usage',
    colour: 'var(--color-series-1)',
    dash: undefined,
    values: samples(1, 0.5),
    format: (ratio: number) => `${Math.round(83 * ratio)}%`,
  },
  {
    name: 'memory.used',
    colour: 'var(--color-series-2)',
    dash: '5 3',
    values: samples(4, 0.22),
    format: (ratio: number) => `${(6.4 * (0.6 + 0.4 * ratio)).toFixed(1)} GiB`,
  },
  {
    name: 'net.rx',
    colour: 'var(--color-series-3)',
    dash: '2 3',
    values: samples(7, 0.55),
    format: (ratio: number) => `${Math.round(24 * ratio)} MiB/s`,
  },
];

const PATHS = STRIPS.map((strip) =>
  strip.values
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${((i / (SAMPLES - 1)) * W).toFixed(1)} ${y(v)}`)
    .join(' '),
);

function y(value: number): string {
  return (H - value * H).toFixed(1);
}

function clock(index: number): string {
  const minute = START_MINUTE + index;
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;
}

function reading(strip: (typeof STRIPS)[number], index: number): string {
  return strip.format(strip.values[index]! / strip.values[HOME]!);
}

export function TimeAxisPreview({ className = '' }: { className?: string }) {
  const [index, setIndex] = useState(HOME);
  const at = index / (SAMPLES - 1);
  const fingerFrom = useRef(0);

  // A drag or a tap, never the bare touch-down: that also starts every vertical scroll past the figure.
  const scrub = (event: React.MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setIndex(Math.round(ratio * (SAMPLES - 1)));
  };

  return (
    <figure
      className={`rounded-surface border border-line bg-surface p-4 shadow-raised md:p-6 ${className}`}
      aria-label="Three example metrics, CPU usage, memory used and network receive rate, on one shared time axis"
    >
      <input
        type="range"
        min={0}
        max={SAMPLES - 1}
        value={index}
        onChange={(event) => setIndex(Number(event.target.value))}
        aria-label="Time shown in all three charts"
        aria-valuetext={`${clock(index)}. ${STRIPS.map((s) => `${s.name} ${reading(s, index)}`).join(', ')}`}
        className="peer sr-only"
      />
      {/* `pan-y`: a vertical swipe still scrolls the page, only a horizontal one moves the clock. */}
      <div
        aria-hidden="true"
        onClick={scrub}
        onPointerDown={(event) => (fingerFrom.current = event.clientX)}
        onPointerMove={(event) => {
          // A finger has to travel sideways first: the few moves that precede a vertical scroll must not count.
          if (event.pointerType !== 'touch' || Math.abs(event.clientX - fingerFrom.current) > 8) {
            scrub(event);
          }
        }}
        className="relative cursor-ew-resize touch-pan-y select-none rounded-control peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent"
      >
        <div className="space-y-4">
          {STRIPS.map((strip, row) => (
            <div key={strip.name}>
              <div className="flex items-baseline justify-between font-mono text-label">
                <span className="text-ink-2">{strip.name}</span>
                <span className="text-ink tabular-nums">{reading(strip, index)}</span>
              </div>
              <div className="relative mt-1">
                <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible">
                  {[16, 32, 48].map((line) => (
                    <line key={line} x1="0" y1={line} x2={W} y2={line} stroke="var(--color-line)" />
                  ))}
                  <path
                    d={PATHS[row]}
                    fill="none"
                    stroke={strip.colour}
                    strokeWidth="1.5"
                    strokeDasharray={strip.dash}
                  />
                  <circle cx={at * W} cy={y(strip.values[index]!)} r="4" fill={strip.colour} />
                </svg>
                {/* A surface-coloured sheet that slides off the line once, so the three draw on together. The lines
                    are dashed to tell them apart, which rules out the usual stroke-dashoffset trick. */}
                <span className="preview-cover absolute -inset-1 origin-right bg-surface" />
              </div>
            </div>
          ))}
        </div>
        {/* One line through all three: it is a full-width box moved by transform, with the line on its left edge. */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="preview-cursor absolute inset-0 border-l border-control"
            style={{ transform: `translateX(${at * 100}%)` }}
          />
        </div>
      </div>
      <figcaption className="mt-4 flex items-center justify-between gap-4 font-mono text-label text-ink-3">
        <span>Drag to move the clock</span>
        <span className="text-ink tabular-nums">{clock(index)}</span>
      </figcaption>
    </figure>
  );
}
