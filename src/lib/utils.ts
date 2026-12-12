import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import confetti from "canvas-confetti";
import { Expense } from "@/types/expense";

export function rewardBurst() {
  const duration = 1500;
  const animationEnd = Date.now() + duration;
  const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 99999 };

  const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

  const interval: any = setInterval(function() {
    const timeLeft = animationEnd - Date.now();

    if (timeLeft <= 0) {
      return clearInterval(interval);
    }

    const particleCount = 50 * (timeLeft / duration);
    confetti(Object.assign({}, defaults, { particleCount,
      origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
      colors: ['#7C3AED', '#10B981', '#FF6B6B', '#FCD34D']
    }));
    confetti(Object.assign({}, defaults, { particleCount,
      origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
      colors: ['#7C3AED', '#10B981', '#FF6B6B', '#FCD34D']
    }));
  }, 250);
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  if (currency === 'INR') {
    return '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

export function formatCompactCurrency(amount: number, currency = 'INR'): string {
  if (amount >= 100000) {
    return (currency === 'INR' ? '₹' : '') + (amount / 100000).toFixed(1) + 'L';
  }
  if (amount >= 1000) {
    return (currency === 'INR' ? '₹' : '') + (amount / 1000).toFixed(1) + 'K';
  }
  return formatCurrency(amount, currency);
}

export function hexToHsl(hex: string): { h: number, s: number, l: number } {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else if (hex.length === 7) {
    r = parseInt(hex.substring(1, 3), 16);
    g = parseInt(hex.substring(3, 5), 16);
    b = parseInt(hex.substring(5, 7), 16);
  }
  r /= 255; g /= 255; b /= 255;
  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s, l = (max + min) / 2;
  if (max === min) {
    h = s = 0;
  } else {
    let d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function isCreditExpense(expense: Pick<Expense, 'type'>): boolean {
  return expense.type === 'credit';
}

export function isDebitExpense(expense: Pick<Expense, 'type'>): boolean {
  return expense.type !== 'credit';
}

export function calculateUserShare(expense: Expense): number {
  if (expense.split) {
    const othersOwe = expense.split.members.reduce((acc, m) => acc + m.amount, 0);
    return expense.amount - othersOwe;
  }
  // If no split, and paid by someone else, user share is 0
  if (expense.paidBy && expense.paidBy !== 'user') {
    return 0;
  }
  // Otherwise, user paid full amount
  return expense.amount;
}

/**
 * User's out-of-pocket spend share (returns 0 for income/credit entries).
 */
export function calculateSpendShare(expense: Expense): number {
  if (isCreditExpense(expense)) return 0;
  return calculateUserShare(expense);
}
