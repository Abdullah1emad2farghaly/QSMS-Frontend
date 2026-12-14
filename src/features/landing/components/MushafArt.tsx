import { useId } from 'react';
import { useTranslation } from 'react-i18next';

/*
 * The binding of the hero's Mushaf: the cover's outside (tooled leather) and its
 * inside (the endpaper). The pages themselves are the printed Madinah Mushaf
 * (MushafPage); nothing here imitates Quranic text.
 */

/** Leather grain, rendered once by the browser from this SVG. */
const LEATHER = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='l'><feTurbulence type='turbulence' baseFrequency='0.55' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.35 0'/></filter><rect width='100%' height='100%' filter='url(#l)'/></svg>",
)}")`;

/** Small gilt rhombi in the cover's corners. */
const COVER_CORNERS = [
  { x: 15, y: 15 },
  { x: 85, y: 15 },
  { x: 15, y: 127 },
  { x: 85, y: 127 },
] as const;

/** Cover: green leather, a tooled frame of gold dots, corner pieces, and a central medallion with its pendants. */
export function MushafCover() {
  const { t } = useTranslation('landing');
  return (
    <div className="@container relative size-full overflow-hidden rounded-s-[0.35rem] rounded-e-[0.2rem] bg-binding">
      {/* Leather: its grain, light from the upper start, the spine edge in shadow. */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-60 mix-blend-overlay"
        style={{ backgroundImage: LEATHER, backgroundSize: '140px 140px' }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(120%_85%_at_25%_15%,rgb(255_255_255/0.13),transparent_60%),linear-gradient(to_left,rgb(0_0_0/0.45),transparent_10%)]"
      />
      {/* The hinge groove pressed along the spine. */}
      <div
        aria-hidden
        className="absolute inset-y-0 right-[5.5%] w-[1.6%] bg-[linear-gradient(to_right,rgb(0_0_0/0.35),rgb(255_255_255/0.08))]"
      />
      <svg aria-hidden viewBox="0 0 100 142" className="absolute inset-0 size-full text-gilt">
        <g fill="none" stroke="currentColor">
          <rect x="6" y="6" width="88" height="130" strokeWidth="0.8" />
          <rect
            x="8.4"
            y="8.4"
            width="83.2"
            height="125.2"
            strokeWidth="1"
            strokeDasharray="0 2.2"
            strokeLinecap="round"
          />
          <rect x="10.8" y="10.8" width="78.4" height="120.4" strokeWidth="0.45" />
          {/* Corner pieces */}
          {[
            'M10.8 26 A15.2 15.2 0 0 0 26 10.8',
            'M89.2 26 A15.2 15.2 0 0 1 74 10.8',
            'M10.8 116 A15.2 15.2 0 0 1 26 131.2',
            'M89.2 116 A15.2 15.2 0 0 0 74 131.2',
          ].map((d) => (
            <path key={d} d={d} strokeWidth="0.55" />
          ))}
          {/* Medallion: a pointed oval twice outlined, with a pendant above and below. */}
          <path
            d="M50 39 C73 51 73 91 50 103 C27 91 27 51 50 39 Z"
            strokeWidth="0.9"
            fill="rgb(212 171 88 / 0.07)"
          />
          <path
            d="M50 44.5 C67.5 55 67.5 87 50 97.5 C32.5 87 32.5 55 50 44.5 Z"
            strokeWidth="0.4"
          />
          <path d="M50 31 V39 M50 103 V111" strokeWidth="0.55" />
        </g>
        <g fill="currentColor">
          <path d="M50 26.5 L53 30 L50 33.5 L47 30 Z" />
          <path d="M50 108.5 L53 112 L50 115.5 L47 112 Z" />
          {COVER_CORNERS.map(({ x, y }) => (
            <path
              key={`${x}-${y}`}
              d={`M${x} ${y - 2}L${x + 2} ${y}L${x} ${y + 2}L${x - 2} ${y}Z`}
            />
          ))}
        </g>
      </svg>
      <p
        lang="ar"
        dir="rtl"
        className="absolute start-1/2 top-1/2 w-[30cqi] -translate-x-1/2 -translate-y-1/2 text-center font-quran text-[7.6cqi] leading-[1.75] text-balance text-gilt [text-shadow:0_1px_0_rgb(0_0_0/0.35)] rtl:translate-x-1/2"
      >
        {t('mushaf.cover')}
      </p>
    </div>
  );
}

/** Inside of the cover: a green endpaper with a lattice of gold nuqtas (the brand's pattern). */
export function MushafEndpaper() {
  const id = useId();
  return (
    <div className="relative size-full overflow-hidden rounded-s-[0.2rem] rounded-e-[0.35rem] bg-binding">
      <svg aria-hidden className="absolute inset-[6%] size-[88%] text-gilt opacity-35">
        <defs>
          <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
            <path d="M7 4.5L9.5 7L7 9.5L4.5 7Z" fill="currentColor" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_right,rgb(0_0_0/0.45),transparent_12%)]"
      />
    </div>
  );
}
