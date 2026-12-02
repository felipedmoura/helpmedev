import type { ReactNode, SVGProps } from 'react';

import { cx } from '_utils/cx';

/**
 * Hand-drawn vector scenes for the home funnel and the tools hub. They are inline SVG painted with the theme tokens
 * (`fill-accent`, `stroke-ink`…), so they follow light/dark for free, add no network request and weigh about a
 * kilobyte each. All of them are decorative (`aria-hidden`): the text next to them carries the meaning.
 */
type ArtProps = Omit<SVGProps<SVGSVGElement>, 'children'>;

function Scene({ className, children, ...props }: ArtProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 240 160"
      fill="none"
      aria-hidden
      focusable="false"
      className={cx('stroke-ink h-full w-full', className)}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Soft organic blob that sits behind every scene. */
function Blob({ d = 'M38 86c-10-34 26-66 70-66s84 14 98 46-4 74-52 80-104-26-116-60z' }: { d?: string }) {
  return <path d={d} className="fill-accent-soft stroke-none" />;
}

function Sparkle({ x, y, size = 6 }: { x: number; y: number; size?: number }) {
  const s = size;

  return (
    <path
      d={`M${String(x)} ${String(y - s)}l${String(s * 0.35)} ${String(s * 0.65)} ${String(s * 0.65)} ${String(s * 0.35)}-${String(s * 0.65)} ${String(s * 0.35)}-${String(s * 0.35)} ${String(s * 0.65)}-${String(s * 0.35)}-${String(s * 0.65)}-${String(s * 0.65)}-${String(s * 0.35)} ${String(s * 0.65)}-${String(s * 0.35)}z`}
      className="fill-accent stroke-none"
    />
  );
}

/** A gear drawn as a thick dashed ring (the teeth) around a hub. */
function Gear({ cx: x, cy: y, r = 14 }: { cx: number; cy: number; r?: number }) {
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={r}
        strokeWidth={5}
        strokeDasharray={`${String(r * 0.42)} ${String(r * 0.42)}`}
        className="stroke-ink"
      />
      <circle cx={x} cy={y} r={r - 3} className="fill-accent stroke-ink" />
      <circle cx={x} cy={y} r={r * 0.32} className="fill-paper-raised stroke-ink" />
    </g>
  );
}

function Window({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} className="fill-paper-raised" />
      <path d={`M${String(x)} ${String(y + 18)}h${String(w)}`} />
      <circle cx={x + 11} cy={y + 9} r={2.2} className="fill-accent stroke-none" />
      <circle cx={x + 20} cy={y + 9} r={2.2} className="fill-ink-subtle stroke-none" />
      <circle cx={x + 29} cy={y + 9} r={2.2} className="fill-line-strong stroke-none" />
    </g>
  );
}

export function ToolsArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      <Window x={34} y={26} w={140} h={98} />
      <path d="M50 58l10 8-10 8" className="stroke-accent" strokeWidth={3} />
      <path d="M68 74h26" className="stroke-ink-muted" />
      <path d="M50 92h46M50 104h30" className="stroke-line-strong" />
      <path d="M112 62h40M112 76h28M112 90h44M112 104h20" className="stroke-ink-subtle" />
      <Gear cx={176} cy={112} r={17} />
      <Gear cx={206} cy={76} r={9} />
      <Sparkle x={30} y={18} size={7} />
      <Sparkle x={214} y={30} size={5} />
    </Scene>
  );
}

export function LearnArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* Steps leading up to a flag: a learning path. */}
      <path d="M26 128h46v-22h40V84h40V62h38v66H26z" className="fill-paper-raised" />
      <path d="M26 128h46v-22h40V84h40V62h38" className="stroke-ink" strokeWidth={2.5} />
      <path d="M72 106v22M112 84v44M152 62v66" className="stroke-line-strong" />
      <path d="M190 62V30" className="stroke-ink" strokeWidth={2.5} />
      <path d="M190 30h26l-6 9 6 9h-26z" className="fill-accent" />
      {/* Open book on the first step. */}
      <path d="M34 124c8-5 14-5 18 0 4-5 10-5 18 0v-14c-8-5-14-5-18 0-4-5-10-5-18 0z" className="fill-accent-soft" />
      <path d="M52 110v14" />
      <circle cx={92} cy={60} r={3} className="fill-accent stroke-none" />
      <circle cx={112} cy={46} r={3} className="fill-accent stroke-none" />
      <circle cx={134} cy={36} r={3} className="fill-accent stroke-none" />
      <Sparkle x={52} y={44} size={7} />
      <Sparkle x={216} y={104} size={5} />
    </Scene>
  );
}

export function DiscoverArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* Compass */}
      <circle cx={90} cy={80} r={46} className="fill-paper-raised" />
      <circle cx={90} cy={80} r={36} className="stroke-line-strong" strokeDasharray="2 6" />
      <path d="M90 80l14-30-4 34z" className="fill-accent" />
      <path d="M90 80L76 110l4-34z" className="fill-paper-sunken" />
      <circle cx={90} cy={80} r={3.5} className="fill-ink" />
      {/* Feed cards drifting in from the side */}
      <rect x={150} y={36} width={64} height={30} rx={7} className="fill-paper-raised" />
      <path d="M160 48h30M160 56h40" className="stroke-ink-subtle" />
      <circle cx={204} cy={46} r={3} className="fill-accent stroke-none" />
      <rect x={160} y={82} width={64} height={30} rx={7} className="fill-paper-raised" />
      <path d="M170 94h24M170 102h38" className="stroke-ink-subtle" />
      <circle cx={214} cy={92} r={3} className="fill-ok stroke-none" />
      <path d="M138 52h8M144 98h12" className="stroke-accent" strokeWidth={3} />
      <Sparkle x={36} y={30} size={7} />
      <Sparkle x={206} y={134} size={5} />
    </Scene>
  );
}

export function ReferenceArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* Stacked cheat sheets */}
      <rect x={70} y={22} width={92} height={112} rx={8} className="fill-paper-sunken" transform="rotate(8 116 78)" />
      <rect x={52} y={24} width={92} height={112} rx={8} className="fill-paper-raised" transform="rotate(-6 98 80)" />
      <g transform="rotate(-6 98 80)">
        <path d="M66 48h38" className="stroke-accent" strokeWidth={3} />
        <path d="M66 66h60M66 78h44M66 90h54M66 102h30" className="stroke-ink-subtle" />
        <rect x={112} y={96} width={22} height={16} rx={3} className="fill-accent-soft" />
        <path d="M117 104h12" />
      </g>
      <path d="M170 24h22v46l-11-8-11 8z" className="fill-accent" />
      <circle cx={196} cy={112} r={16} className="fill-paper-raised" />
      <path d="M190 112l4 4 8-9" className="stroke-ok" strokeWidth={2.5} />
      <Sparkle x={34} y={40} size={6} />
    </Scene>
  );
}

export function DirectoryArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* A small graph of linked libraries */}
      <path
        d="M70 52l50 30 50-34M120 82v44M70 52l-20 40M170 48l22 44M120 126l-46-18M120 126l62-26"
        className="stroke-line-strong"
      />
      <rect x={52} y={36} width={36} height={32} rx={8} className="fill-paper-raised" />
      <path d="M62 48l-5 4 5 4M78 48l5 4-5 4" className="stroke-accent" strokeWidth={2.5} />
      <rect x={152} y={30} width={36} height={32} rx={8} className="fill-paper-raised" />
      <path d="M160 42h20M160 50h12" className="stroke-ink-subtle" />
      <circle cx={120} cy={84} r={18} className="fill-accent" />
      <path d="M112 84h16M120 76v16" className="stroke-on-accent" strokeWidth={2.5} />
      <rect x={36} y={92} width={30} height={28} rx={8} className="fill-paper-raised" />
      <circle cx={51} cy={106} r={5} className="fill-accent-soft" />
      <rect x={104} y={116} width={32} height={26} rx={8} className="fill-paper-raised" />
      <path d="M112 126h16M112 133h10" className="stroke-ink-subtle" />
      <rect x={180} y={92} width={30} height={28} rx={8} className="fill-paper-raised" />
      <path d="M188 106l6 6 10-12" className="stroke-ok" strokeWidth={2.5} />
      <Sparkle x={210} y={34} size={6} />
    </Scene>
  );
}

export function AiArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* Chip */}
      <path
        d="M92 44v-12M112 44V28M132 44v-12M92 108v12M112 108v16M132 108v12M80 62H68M80 76H64M80 90H68M144 62h12M144 76h16M144 90h12"
        className="stroke-ink"
      />
      <rect x={80} y={44} width={64} height={64} rx={12} className="fill-paper-raised" />
      <rect x={96} y={60} width={32} height={32} rx={7} className="fill-accent" />
      <path d="M104 76h16M112 68v16" className="stroke-on-accent" strokeWidth={2.5} />
      {/* Chat bubble */}
      <path
        d="M164 24h48a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8h-30l-12 11v-11h-6a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z"
        className="fill-paper-raised"
      />
      <circle cx={178} cy={46} r={2.6} className="fill-accent stroke-none" />
      <circle cx={190} cy={46} r={2.6} className="fill-ink-subtle stroke-none" />
      <circle cx={202} cy={46} r={2.6} className="fill-line-strong stroke-none" />
      <Sparkle x={40} y={40} size={8} />
      <Sparkle x={200} y={128} size={6} />
    </Scene>
  );
}

/** Larger composition for the hero: a code window with floating tool chips. */
export function HeroArt(props: ArtProps) {
  return (
    <Scene viewBox="0 0 320 240" {...props}>
      <Blob d="M44 130C26 70 86 20 160 22s126 30 130 90-44 108-120 108S58 184 44 130z" />
      <Window x={56} y={48} w={180} h={124} />
      <path d="M74 84l11 9-11 9" className="stroke-accent" strokeWidth={3} />
      <path d="M96 93h34" className="stroke-ink-muted" />
      <path d="M74 118h56M74 132h38M74 146h48" className="stroke-line-strong" />
      <path d="M144 84h70M144 98h50M144 112h64M144 126h36M144 140h58" className="stroke-ink-subtle" />
      <rect x={196} y={140} width={30} height={20} rx={4} className="fill-accent-soft" />
      <path d="M204 150h14" />
      {/* Floating tiles */}
      <g transform="rotate(-8 258 62)">
        <rect x={236} y={40} width={50} height={44} rx={10} className="fill-paper-raised" />
        <path d="M252 54l-6 6 6 6M270 54l6 6-6 6" className="stroke-accent" strokeWidth={2.5} />
        <path d="M257 74h12" className="stroke-ink-subtle" />
      </g>
      <g transform="rotate(7 52 186)">
        <rect x={28} y={164} width={50} height={44} rx={10} className="fill-paper-raised" />
        <path d="M42 186h22M42 195h14" className="stroke-ink-subtle" />
        <circle cx={66} cy={176} r={3.5} className="fill-ok stroke-none" />
      </g>
      <Gear cx={252} cy={176} r={20} />
      <Gear cx={36} cy={86} r={9} />
      <Sparkle x={150} y={26} size={9} />
      <Sparkle x={292} y={128} size={6} />
      <Sparkle x={24} y={140} size={5} />
    </Scene>
  );
}

/** Browser with a padlock: everything runs on the visitor's side. */
export function LocalArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      <Window x={44} y={30} w={152} h={100} />
      <path d="M110 72v-8a10 10 0 0 1 20 0v8" />
      <rect x={104} y={72} width={32} height={26} rx={6} className="fill-accent" />
      <circle cx={120} cy={85} r={3} className="fill-on-accent stroke-none" />
      <path d="M60 110h30M150 110h30" className="stroke-line-strong" />
      <Sparkle x={210} y={44} size={6} />
    </Scene>
  );
}

/** Branching commits: open source. */
export function OpenArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      <path d="M70 30v100M70 56c0 26 70 14 70 44" className="stroke-ink" strokeWidth={2.5} />
      <path d="M70 56c0 22 56 6 56-20" className="stroke-line-strong" strokeWidth={2.5} />
      <circle cx={70} cy={30} r={10} className="fill-paper-raised" />
      <circle cx={70} cy={130} r={10} className="fill-paper-raised" />
      <circle cx={70} cy={80} r={10} className="fill-paper-raised" />
      <circle cx={126} cy={36} r={10} className="fill-accent" />
      <circle cx={140} cy={102} r={10} className="fill-paper-raised" />
      <path d="M166 52h46M166 66h34M166 80h40" className="stroke-ink-subtle" />
      <Sparkle x={208} y={118} size={7} />
    </Scene>
  );
}

/** Open door with a spark: free, no account. */
export function FreeArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      <rect x={70} y={26} width={72} height={108} rx={8} className="fill-paper-raised" />
      <path d="M142 26l30 12v96h-30z" className="fill-paper-sunken" />
      <circle cx={128} cy={82} r={4} className="fill-accent stroke-none" />
      <path d="M96 48h20M96 62h12" className="stroke-line-strong" />
      <path d="M188 70l10-10M194 86h14M188 102l10 10" className="stroke-accent" strokeWidth={3} />
      <Sparkle x={52} y={40} size={7} />
    </Scene>
  );
}

export function TestDataArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      {/* Database cylinder with a die */}
      <path d="M52 44c0-8 24-14 54-14s54 6 54 14v62c0 8-24 14-54 14s-54-6-54-14z" className="fill-paper-raised" />
      <path d="M52 44c0 8 24 14 54 14s54-6 54-14M52 75c0 8 24 14 54 14s54-6 54-14" />
      <circle cx={134} cy={44} r={2.5} className="fill-accent stroke-none" />
      <circle cx={134} cy={75} r={2.5} className="fill-accent stroke-none" />
      <rect x={156} y={86} width={46} height={46} rx={10} className="fill-accent" transform="rotate(10 179 109)" />
      <g className="fill-on-accent stroke-none">
        <circle cx={168} cy={98} r={3.2} />
        <circle cx={190} cy={98} r={3.2} />
        <circle cx={179} cy={110} r={3.2} />
        <circle cx={168} cy={122} r={3.2} />
        <circle cx={190} cy={122} r={3.2} />
      </g>
      <Sparkle x={200} y={36} size={7} />
    </Scene>
  );
}

export function TextNumbersArt(props: ArtProps) {
  return (
    <Scene {...props}>
      <Blob />
      <rect x={34} y={40} width={80} height={80} rx={12} className="fill-paper-raised" />
      <path d="M58 100l16-44 16 44M63 88h22" className="stroke-ink" strokeWidth={3} />
      <g transform="rotate(6 166 90)">
        <rect x={126} y={50} width={80} height={80} rx={12} className="fill-accent" />
        <path
          d="M148 76l10-6v44M176 80c0-12 22-12 22 0 0 14-22 20-22 34h22"
          className="stroke-on-accent"
          strokeWidth={3}
        />
      </g>
      <Sparkle x={122} y={30} size={7} />
    </Scene>
  );
}

/** Dotted grid used as a quiet page texture behind the hero. */
export function DotGrid({ className }: { className?: string }) {
  return (
    <svg aria-hidden focusable="false" className={cx('pointer-events-none', className)} width="100%" height="100%">
      <defs>
        <pattern id="home-dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.5" className="fill-line" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#home-dots)" />
    </svg>
  );
}
