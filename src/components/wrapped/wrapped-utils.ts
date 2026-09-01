import { useState, useEffect } from 'react';

/**
 * Format currency in high-end editorial short format:
 * e.g. ₹42.8K, ₹1.2L, $4.2K, €850
 */
export function formatEditorialCurrency(amount: number, currencySymbolOrCode = 'INR'): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return currencySymbolOrCode === 'INR' ? '₹0' : '$0';
  }

  const symbol = currencySymbolOrCode === 'INR' ? '₹' : currencySymbolOrCode === 'USD' ? '$' : currencySymbolOrCode === 'EUR' ? '€' : '₹';
  const abs = Math.abs(amount);

  if (abs >= 1000000) {
    return `${symbol}${(amount / 1000000).toFixed(1)}M`;
  }
  if (abs >= 100000 && currencySymbolOrCode === 'INR') {
    return `${symbol}${(amount / 100000).toFixed(1)}L`;
  }
  if (abs >= 1000) {
    return `${symbol}${(amount / 1000).toFixed(1)}K`;
  }
  return `${symbol}${Math.round(amount).toLocaleString()}`;
}

/**
 * Format raw numbers compactly:
 * e.g. 24.8K, 1.2M, 850
 */
export function formatEditorialNumber(num: number): string {
  if (isNaN(num) || num === null || num === undefined) return '0';
  const abs = Math.abs(num);
  if (abs >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return Math.round(num).toLocaleString();
}

/**
 * React hook for smooth animated number counting
 */
export function useCountUp(target: number, durationMs = 1200, enabled = true): number {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!enabled || !target || isNaN(target)) {
      setCurrent(target || 0);
      return;
    }

    let startTimestamp: number | null = null;
    let animationFrameId: number;

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / durationMs, 1);
      // Ease out cubic
      const easeOut = 1 - Math.pow(1 - progress, 3);
      setCurrent(Math.round(target * easeOut));

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      }
    };

    animationFrameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [target, durationMs, enabled]);

  return current;
}

/**
 * Convert weight volume in Kg to equivalent African Elephants (1 elephant ~ 5000 kg)
 */
export function getElephantEquivalents(volumeKg: number): string {
  if (!volumeKg || volumeKg <= 0 || isNaN(volumeKg)) return '0';
  const val = volumeKg / 5000;
  if (val < 0.1) return '0.1';
  return val.toFixed(1);
}
