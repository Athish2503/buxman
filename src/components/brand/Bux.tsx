import { type CSSProperties, useEffect, useId, useRef } from 'react';
import { cn } from '@/lib/utils';
import styles from './bux.module.css';

export type BuxPose = 'splash' | 'idle' | 'loading' | 'empty' | 'success';
export type BuxSurface = 'surface' | 'indigo';

export interface BuxProps {
  pose?: BuxPose;
  size?: number | string;
  animate?: boolean;
  onComplete?: () => void;
  /** 'surface' adds a primary-container disc and #D7D7E0 body outline for light/dark/true-black cards. */
  surface?: BuxSurface;
  /** Set true when Bux sits beside text that conveys the same meaning. */
  decorative?: boolean;
  /** Legacy alias for !animate (used by SplashScreen). */
  reducedMotion?: boolean;
  className?: string;
  label?: string;
}

const POSE_LABELS: Record<BuxPose, string> = {
  splash: 'Bux, a friendly white wallet mascot swallowing a gold coin',
  idle: 'Bux, the Buxman wallet mascot',
  loading: 'Bux juggling three coins while loading',
  empty: 'Bux looking puzzled beside an empty coin outline',
  success: 'Bux jumping with joy and a green check badge',
};

const POSE_CLASS: Record<BuxPose, string> = {
  splash: styles.poseSplash,
  idle: styles.poseIdle,
  loading: styles.poseLoading,
  empty: styles.poseEmpty,
  success: styles.poseSuccess,
};

const SPARKLE_POINTS: ReadonlyArray<{ x: number; y: number; className?: string }> = [
  { x: 28, y: 60 },
  { x: 176, y: 40, className: styles.spark2 },
  { x: 170, y: 196, className: styles.spark3 },
];

const CONFETTI_PIECES: ReadonlyArray<{
  x: string;
  y: string;
  shape: 'circle' | 'rect';
  size: number;
  fill: string;
}> = [
  { x: '-70px', y: '-70px', shape: 'circle', size: 6, fill: 'var(--bux-coin-fill, #FFC857)' },
  { x: '72px', y: '-60px', shape: 'rect', size: 10, fill: '#7374F0' },
  { x: '-90px', y: '-10px', shape: 'rect', size: 9, fill: '#39AFA1' },
  { x: '92px', y: '-14px', shape: 'circle', size: 5, fill: 'var(--bux-cheek, #FFB3C1)' },
  { x: '-30px', y: '-100px', shape: 'circle', size: 5, fill: '#7374F0' },
  { x: '36px', y: '-96px', shape: 'rect', size: 9, fill: 'var(--bux-coin-fill, #FFC857)' },
];

const ONE_SHOT_DURATION_MS: Partial<Record<BuxPose, number>> = {
  splash: 2700,
  success: 1550,
};

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  try {
    const raw = localStorage.getItem('reimburse_settings_v2');
    if (raw) {
      const parsed = JSON.parse(raw) as { reduceEffects?: boolean };
      if (parsed?.reduceEffects) return true;
    }
  } catch {
    // Ignore malformed settings
  }
  return false;
}

export function Bux({
  pose = 'idle',
  size = 180,
  animate = true,
  onComplete,
  surface = 'surface',
  decorative = false,
  reducedMotion = false,
  className,
  label,
}: BuxProps) {
  const clipId = useId();
  const isStatic = !animate || reducedMotion || isReducedMotionPreferred();
  const showDisc = surface === 'surface' && pose !== 'splash';
  const bodyStroke = surface === 'surface' ? 'var(--bux-outline, #D7D7E0)' : undefined;
  const width = typeof size === 'number' ? `${size}px` : size;

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const duration = ONE_SHOT_DURATION_MS[pose];
    if (duration === undefined || !onCompleteRef.current) return;

    const delay = isStatic ? 0 : duration;
    const timer = window.setTimeout(() => {
      onCompleteRef.current?.();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pose, isStatic]);

  const sharedWalletShell = (
    <>
      {/* Wallet body */}
      <rect
        x="40"
        y="70"
        width="120"
        height="124"
        rx="38"
        fill="var(--bux-body, #FFFFFF)"
        stroke={bodyStroke}
        strokeWidth={bodyStroke ? 2 : undefined}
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
      <ellipse cx="76" cy="196" rx="16" ry="7" fill="var(--bux-detail, #E6E7FD)" />
      <ellipse cx="124" cy="196" rx="16" ry="7" fill="var(--bux-detail, #E6E7FD)" />
    </>
  );

  const claspTab = (
    <>
      <rect
        x="150"
        y="112"
        width="26"
        height="36"
        rx="13"
        fill="var(--bux-detail, #E6E7FD)"
      />
      <circle cx="163" cy="130" r="5" fill="var(--bux-clasp, #5659E8)" />
    </>
  );

  return (
    <svg
      viewBox="0 -60 200 280"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label ?? POSE_LABELS[pose]}
      aria-hidden={decorative ? true : undefined}
      style={{ width }}
      className={cn(
        styles.bux,
        POSE_CLASS[pose],
        isStatic && styles.staticFrame,
        className
      )}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="-200" width="200" height="276" />
        </clipPath>
      </defs>

      {/* Primary-container disc for light/dark/true-black surfaces */}
      {showDisc && <circle className={styles.disc} cx="100" cy="120" r="108" />}

      {/* Ground shadow */}
      <ellipse
        cx="100"
        cy="204"
        rx="52"
        ry="8"
        fill="#000"
        opacity={showDisc ? 0.12 : 0.18}
      />

      {/* ── Pose: splash / idle ── */}
      {(pose === 'splash' || pose === 'idle') && (
        <>
          <g className={styles.pop}>
            <g className={styles.squish}>
              {pose === 'splash' && (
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
              )}
              {claspTab}
              {sharedWalletShell}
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
              <path
                d="M90 142 Q100 156 110 142"
                fill="none"
                stroke="var(--bux-ink, #24242D)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
          </g>

          {pose === 'splash' &&
            SPARKLE_POINTS.map((pt, idx) => (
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
        </>
      )}

      {/* ── Pose: loading (three-coin juggle, eye darting, o-mouth) ── */}
      {pose === 'loading' && (
        <>
          {[
            { cx: 66, cy: 38, ty: 43, cls: '' },
            { cx: 100, cy: 30, ty: 35, cls: styles.loadingCoin2 },
            { cx: 134, cy: 38, ty: 43, cls: styles.loadingCoin3 },
          ].map((c, idx) => (
            <g key={idx} className={cn(styles.loadingCoin, c.cls)}>
              <circle
                cx={c.cx}
                cy={c.cy}
                r="12"
                fill="var(--bux-coin-fill, #FFC857)"
                stroke="var(--bux-coin-stroke, #E3A440)"
                strokeWidth="2.5"
              />
              <text
                x={c.cx}
                y={c.ty}
                textAnchor="middle"
                fontFamily="Inter, system-ui, sans-serif"
                fontWeight="700"
                fontSize="13"
                fill="var(--bux-coin-ink, #B97A12)"
              >
                ₹
              </text>
            </g>
          ))}
          <g className={styles.loadingBody}>
            {claspTab}
            {sharedWalletShell}
            <g className={styles.loadingEyes}>
              <g className={styles.loadingLid}>
                <ellipse cx="79" cy="122" rx="7" ry="9" fill="var(--bux-ink, #24242D)" />
                <ellipse cx="121" cy="122" rx="7" ry="9" fill="var(--bux-ink, #24242D)" />
              </g>
              <circle cx="81" cy="118" r="2.4" fill="var(--bux-body, #FFFFFF)" />
              <circle cx="123" cy="118" r="2.4" fill="var(--bux-body, #FFFFFF)" />
            </g>
            <circle cx="64" cy="143" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.75" />
            <circle cx="136" cy="143" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.75" />
            <ellipse cx="100" cy="148" rx="6" ry="5" fill="var(--bux-ink, #24242D)" />
          </g>
        </>
      )}

      {/* ── Pose: empty (raised brows + dashed ghost coin) ── */}
      {pose === 'empty' && (
        <>
          <g className={styles.emptyGhost}>
            <circle
              cx="100"
              cy="30"
              r="15"
              fill="none"
              stroke="var(--bux-ghost, #7374F0)"
              strokeWidth="3"
              strokeDasharray="5 6"
            />
          </g>
          <g className={styles.emptyBody}>
            {claspTab}
            {sharedWalletShell}
            <path
              d="M68 106 Q78 98 90 106"
              fill="none"
              stroke="var(--bux-ink, #24242D)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M110 106 Q122 98 132 106"
              fill="none"
              stroke="var(--bux-ink, #24242D)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <g className={styles.emptyLid}>
              <ellipse cx="79" cy="124" rx="7" ry="9" fill="var(--bux-ink, #24242D)" />
              <ellipse cx="121" cy="124" rx="7" ry="9" fill="var(--bux-ink, #24242D)" />
            </g>
            <circle cx="82" cy="119" r="2.4" fill="var(--bux-body, #FFFFFF)" />
            <circle cx="124" cy="119" r="2.4" fill="var(--bux-body, #FFFFFF)" />
            <circle cx="64" cy="145" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.6" />
            <circle cx="136" cy="145" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.6" />
            <path
              d="M90 153 Q100 146 110 153"
              fill="none"
              stroke="var(--bux-ink, #24242D)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>
        </>
      )}

      {/* ── Pose: success (closed-eye smile, confetti, wave, check badge) ── */}
      {pose === 'success' && (
        <>
          {CONFETTI_PIECES.map((piece, idx) => (
            <g
              key={idx}
              className={styles.successConf}
              style={{ '--x': piece.x, '--y': piece.y } as CSSProperties}
            >
              {piece.shape === 'circle' ? (
                <circle cx="100" cy="70" r={piece.size} fill={piece.fill} />
              ) : (
                <rect
                  x="96"
                  y="66"
                  width={piece.size}
                  height={piece.size}
                  rx="2"
                  fill={piece.fill}
                />
              )}
            </g>
          ))}
          <g className={styles.successJump}>
            <g className={styles.successTab}>{claspTab}</g>
            {sharedWalletShell}
            <path
              d="M68 126 Q79 110 90 126"
              fill="none"
              stroke="var(--bux-ink, #24242D)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M110 126 Q121 110 132 126"
              fill="none"
              stroke="var(--bux-ink, #24242D)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="64" cy="144" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.8" />
            <circle cx="136" cy="144" r="8" fill="var(--bux-cheek, #FFB3C1)" opacity="0.8" />
            <path d="M86 140 Q100 168 114 140 Z" fill="var(--bux-ink, #24242D)" />
            <ellipse cx="100" cy="156" rx="7" ry="4" fill="#FF8FA3" />
          </g>
          <g className={styles.successBadge}>
            <circle
              cx="160"
              cy="62"
              r="19"
              fill="var(--bux-success, #36A66B)"
              stroke="#FFFFFF"
              strokeWidth="3"
            />
            <path
              d="M151 62 L158 69 L170 55"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </>
      )}
    </svg>
  );
}
