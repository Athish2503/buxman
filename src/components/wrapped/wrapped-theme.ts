/**
 * Design tokens and visual atmosphere definitions for BUXMAN Wrapped 2.0
 */

export interface SlideAtmosphere {
  id: string;
  background: string;
  blob1Color: string;
  blob2Color: string;
  accentGlow: string;
  textColor: string;
  highlightColor: string;
}

export const SLIDE_ATMOSPHERES: SlideAtmosphere[] = [
  {
    // Slide 0: Cover - Ultra Deep Space Neon Purple & Cyan
    id: 'cover',
    background: 'linear-gradient(155deg, #090014 0%, #1c053a 45%, #051429 100%)',
    blob1Color: 'rgba(168, 85, 247, 0.28)',
    blob2Color: 'rgba(56, 189, 248, 0.22)',
    accentGlow: 'rgba(236, 72, 153, 0.3)',
    textColor: '#ffffff',
    highlightColor: '#fde047', // Yellow/Gold
  },
  {
    // Slide 1: Spending Story - Crimson Velvet & Midnight Violet
    id: 'spending',
    background: 'linear-gradient(155deg, #1f020a 0%, #4c0519 40%, #1e1b4b 100%)',
    blob1Color: 'rgba(244, 63, 94, 0.3)',
    blob2Color: 'rgba(139, 92, 246, 0.25)',
    accentGlow: 'rgba(251, 113, 133, 0.35)',
    textColor: '#ffffff',
    highlightColor: '#f43f5e',
  },
  {
    // Slide 2: Fitness & Strength - Emerald Onyx & Deep Cyber Teal
    id: 'fitness',
    background: 'linear-gradient(155deg, #021a14 0%, #064e3b 45%, #0c4a6e 100%)',
    blob1Color: 'rgba(16, 185, 129, 0.32)',
    blob2Color: 'rgba(14, 165, 233, 0.25)',
    accentGlow: 'rgba(52, 211, 153, 0.35)',
    textColor: '#ffffff',
    highlightColor: '#34d399',
  },
  {
    // Slide 3: Dining & Food - Amber Honey & Burnt Obsidian
    id: 'food',
    background: 'linear-gradient(155deg, #1c0b02 0%, #451a03 45%, #3f0712 100%)',
    blob1Color: 'rgba(245, 158, 11, 0.35)',
    blob2Color: 'rgba(225, 29, 72, 0.25)',
    accentGlow: 'rgba(252, 211, 77, 0.3)',
    textColor: '#ffffff',
    highlightColor: '#fbbf24',
  },
  {
    // Slide 4: Media & Mobility - Cosmic Indigo & Electric Cyan
    id: 'lifestyle',
    background: 'linear-gradient(155deg, #0f0728 0%, #2e1065 45%, #030712 100%)',
    blob1Color: 'rgba(147, 51, 234, 0.35)',
    blob2Color: 'rgba(6, 182, 212, 0.25)',
    accentGlow: 'rgba(192, 132, 252, 0.3)',
    textColor: '#ffffff',
    highlightColor: '#c084fc',
  },
  {
    // Slide 5: Payoff & Health Score - Champagne Gold & Midnight Royal
    id: 'score',
    background: 'linear-gradient(155deg, #1e1302 0%, #451a03 35%, #1e1b4b 100%)',
    blob1Color: 'rgba(251, 191, 36, 0.35)',
    blob2Color: 'rgba(236, 72, 153, 0.25)',
    accentGlow: 'rgba(254, 240, 138, 0.4)',
    textColor: '#ffffff',
    highlightColor: '#fef08a',
  },
];

// Motion Physics Tokens
export const SPRING_SMOOTH = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
};

export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 450,
  damping: 25,
};

export const FADE_UP_VARIANTS = {
  hidden: { opacity: 0, y: 30, filter: 'blur(8px)' },
  visible: (custom = 0) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      delay: custom * 0.1,
      duration: 0.5,
      ease: [0.16, 1, 0.3, 1],
    },
  }),
};
