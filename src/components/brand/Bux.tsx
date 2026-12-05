import { useId } from 'react';
import { cn } from '@/lib/utils';
import styles from './bux.module.css';

export type BuxPose = 'splash' | 'idle';

export interface BuxProps {
  pose?: BuxPose;
  size?: number | string;
  reducedMotion?: boolean;
  className?: string;
  label?: string;
}

const SPARKLE_POINTS: ReadonlyArray<{ x: number; y: number; className?: string }> = [
  { x: 28, y: 60 },
  { x: 176, y: 40, className: styles.spark2 },
  { x: 170, y: 196, className: styles.spark3 },
];

const POSE_CLASS: Record<BuxPose, string> = {
  splash: styles.poseSplash,
  idle: styles.poseIdle,
};

export function Bux({
  pose = 'idle',
  size = 180,
  reducedMotion = false,
  className,
  label = 'Bux, a friendly white wallet mascot swallowing a gold coin',
}: BuxProps) {
  const clipId = useId();
  const width = typeof size === 'number' ? `${size}px` : size;

  return (
    <svg
      viewBox="0 -60 200 280"
      role="img"
      aria-label={label}
      style={{ width }}
      className={cn(
        styles.bux,
        POSE_CLASS[pose],
        reducedMotion && styles.reducedMotion,
        className
      )}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="-200" width="200" height="276" />
        </clipPath>
      </defs>

      {/* Ground shadow */}
      <ellipse cx="100" cy="204" rx="52" ry="8" fill="#000" opacity="0.18" />

      <g className={styles.pop}>
        <g className={styles.squish}>
          {/* Falling gold coin clipped to wallet slot */}
          <g clipPath={`url(#${clipId})`}>
            <g className={styles.coin}>
              <g className={styles.spin}>
                <circle
                  cx="100"
                  cy="0"
                  r="17"
                  fill="var(--bux-coin-fill, #FFC857)"
                  stroke="var(--bux-coin-stroke, #E3A440)"
                  strokeWidth="3"
                />
                <text
                  x="100"
                  y="7"
                  textAnchor="middle"
                  fontFamily="Inter, system-ui, sans-serif"
                  fontWeight="700"
                  fontSize="20"
                  fill="var(--bux-coin-ink, #B97A12)"
                >
                  ₹
                </text>
              </g>
            </g>
          </g>

          {/* Wallet clasp strap */}
          <rect
            x="150"
            y="112"
            width="26"
            height="36"
            rx="13"
            fill="var(--bux-detail, #E6E7FD)"
          />
          <circle cx="163" cy="130" r="5" fill="var(--bux-clasp, #5659E8)" />

          {/* Wallet body */}
          <rect
            x="40"
            y="70"
            width="120"
            height="124"
            rx="38"
            fill="var(--bux-body, #FFFFFF)"
          />

          {/* Top coin slot */}
          <rect
            x="72"
            y="70"
            width="56"
            height="9"
            rx="4.5"
            fill="var(--bux-slot, #383BB5)"
          />

          {/* Feet */}
          <ellipse
            cx="76"
            cy="196"
            rx="16"
            ry="7"
            fill="var(--bux-detail, #E6E7FD)"
          />
          <ellipse
            cx="124"
            cy="196"
            rx="16"
            ry="7"
            fill="var(--bux-detail, #E6E7FD)"
          />

          {/* Eyes + highlights */}
          <ellipse
            className={styles.eye}
            cx="79"
            cy="122"
            rx="7"
            ry="9"
            fill="var(--bux-ink, #24242D)"
          />
          <ellipse
            className={styles.eye}
            cx="121"
            cy="122"
            rx="7"
            ry="9"
            fill="var(--bux-ink, #24242D)"
          />
          <circle cx="81" cy="118" r="2.4" fill="var(--bux-body, #FFFFFF)" />
          <circle cx="123" cy="118" r="2.4" fill="var(--bux-body, #FFFFFF)" />

          {/* Cheeks */}
          <circle
            cx="64"
            cy="143"
            r="8"
            fill="var(--bux-cheek, #FFB3C1)"
            opacity="0.75"
          />
          <circle
            cx="136"
            cy="143"
            r="8"
            fill="var(--bux-cheek, #FFB3C1)"
            opacity="0.75"
          />

          {/* Smile */}
          <path
            d="M90 142 Q100 156 110 142"
            fill="none"
            stroke="var(--bux-ink, #24242D)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* Sparkles */}
      {SPARKLE_POINTS.map((pt, idx) => (
        <g
          key={idx}
          className={cn(styles.spark, pt.className)}
          transform={`translate(${pt.x}, ${pt.y})`}
        >
          <g className={styles.sparki}>
            <path
              d="M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5Z"
              fill="var(--bux-spark, #FFE29A)"
            />
          </g>
        </g>
      ))}
    </svg>
  );
}
