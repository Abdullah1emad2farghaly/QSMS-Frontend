import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

export const HALQA_LEVELS = ['organization', 'school', 'halqa', 'student', 'ayah'] as const;
export type HalqaLevel = (typeof HALQA_LEVELS)[number];

/** Radius of each ring on a 200-unit canvas; the ayah is the nuqta in the centre. */
const RINGS: { level: Exclude<HalqaLevel, 'ayah'>; r: number }[] = [
  { level: 'organization', r: 90 },
  { level: 'school', r: 68 },
  { level: 'halqa', r: 47 },
  { level: 'student', r: 27 },
];

interface HalqaRingsProps {
  active: HalqaLevel;
  /** Names on the rings (the large diagram); the small one beside each level has none. */
  labelled?: boolean;
  className?: string;
}

/**
 * The brand's mark, opened out: each level of QSMS is a ring around the one
 * inside it, and the ayah is the nuqta at the centre. The ring being read is
 * drawn in gold; the levels inside it stay lit, the ones around it recede.
 */
export function HalqaRings({ active, labelled = false, className }: HalqaRingsProps) {
  const { t } = useTranslation('landing');
  const activeIndex = HALQA_LEVELS.indexOf(active);

  return (
    <svg viewBox="0 0 200 200" className={cn('overflow-visible', className)} aria-hidden>
      {RINGS.map(({ level, r }, index) => {
        const isActive = index === activeIndex;
        const inside = index > activeIndex;
        return (
          <g key={level}>
            <circle
              cx="100"
              cy="100"
              r={r}
              fill="none"
              className={cn(
                'transition-[stroke,stroke-width,opacity] duration-500 ease-out',
                isActive ? 'stroke-ornament' : 'stroke-foreground',
                isActive ? 'opacity-100' : inside ? 'opacity-35' : 'opacity-15',
              )}
              strokeWidth={isActive ? 3 : 1.2}
              vectorEffect="non-scaling-stroke"
            />
            {labelled && (
              <text
                x="100"
                y={100 - r}
                dy="0.35em"
                textAnchor="middle"
                className={cn(
                  'fill-foreground stroke-background font-sans text-[7.5px] transition-[opacity] duration-500 [paint-order:stroke]',
                  isActive ? 'font-semibold opacity-100' : 'opacity-55',
                )}
                strokeWidth="5"
                strokeLinejoin="round"
              >
                {t(`system.levels.${level}.name`)}
              </text>
            )}
          </g>
        );
      })}
      <path
        d="M100 89L111 100L100 111L89 100Z"
        className={cn(
          'origin-center transition-[fill,transform] duration-500 [transform-box:fill-box]',
          active === 'ayah' ? 'scale-125 fill-ornament' : 'fill-foreground/40',
        )}
      />
    </svg>
  );
}
