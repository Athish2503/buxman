/**
 * Design tokens for Buxman Monthly Recap — Indigo Flow
 */

export interface SlideAtmosphere {
  id: string;
  accent: string;
  highlightColor: string;
}

export const SLIDE_ATMOSPHERES: SlideAtmosphere[] = [
  {
    id: 'cover',
    accent: '#5659E8',
    highlightColor: '#6869ED',
  },
  {
    id: 'spending',
    accent: '#5659E8',
    highlightColor: '#6869ED',
  },
  {
    id: 'fitness',
    accent: '#39AFA1',
    highlightColor: '#36A66B',
  },
  {
    id: 'food',
    accent: '#E9A13B',
    highlightColor: '#E3A440',
  },
  {
    id: 'lifestyle',
    accent: '#9255D8',
    highlightColor: '#657FAD',
  },
  {
    id: 'score',
    accent: '#5659E8',
    highlightColor: '#36A66B',
  },
];

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const FADE_UP_VARIANTS = {
  hidden: { opacity: 0, y: 8 },
  visible: (custom = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: custom * 0.06,
      duration: 0.24,
      ease: MOTION_EASE,
    },
  }),
};
