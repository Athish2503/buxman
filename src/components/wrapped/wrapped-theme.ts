/**
 * Design tokens for Buxman Monthly Recap
 */

export interface SlideAtmosphere {
  id: string;
  background: string;
  surface: string;
  accent: string;
  textColor: string;
  highlightColor: string;
}

export const SLIDE_ATMOSPHERES: SlideAtmosphere[] = [
  {
    id: 'cover',
    background: '#141415',
    surface: '#19191b',
    accent: '#3b82f6',
    textColor: '#ededed',
    highlightColor: '#3b82f6',
  },
  {
    id: 'spending',
    background: '#141415',
    surface: '#19191b',
    accent: '#3b82f6',
    textColor: '#ededed',
    highlightColor: '#3b82f6',
  },
  {
    id: 'fitness',
    background: '#141415',
    surface: '#19191b',
    accent: '#4cc38a',
    textColor: '#ededed',
    highlightColor: '#4cc38a',
  },
  {
    id: 'food',
    background: '#141415',
    surface: '#19191b',
    accent: '#e89c2e',
    textColor: '#ededed',
    highlightColor: '#e89c2e',
  },
  {
    id: 'lifestyle',
    background: '#141415',
    surface: '#19191b',
    accent: '#3b82f6',
    textColor: '#ededed',
    highlightColor: '#3b82f6',
  },
  {
    id: 'score',
    background: '#141415',
    surface: '#19191b',
    accent: '#4cc38a',
    textColor: '#ededed',
    highlightColor: '#4cc38a',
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
