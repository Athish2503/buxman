import jsPDF from 'jspdf';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import QRCode from 'qrcode';
import { Expense, ExpenseSummary } from '@/types/expense';
import { getCategoryConfig } from '@/lib/categories';
import { settingsService } from '@/lib/settings';
import { localIntelligence } from '@/lib/intelligence';
import { mediaStorage } from '@/lib/media-storage';
import { cleanAndNormalizeVendor, assessVendorQuality } from '@/lib/vendor-utils';
import { format } from 'date-fns';

interface PartyInfo {
  name: string;
  line2?: string;
  email?: string;
}

export interface PDFOptions {
  title?: string;
  billedTo?: PartyInfo;
  billedFrom?: PartyInfo;
  shareMessage?: string;
  invoiceNo?: string;
  upiId?: string;
}

type RGB = [number, number, number];

// Buxman Indigo Flow & Print-Safe Neutral Palette
const P = {
  indigoDeep: [67, 70, 200] as RGB,      // #4346C8 (flattened --hero-surface start)
  indigo: [86, 89, 232] as RGB,          // #5659E8 (brand primary)
  indigoSoft: [238, 238, 255] as RGB,    // #EEEEFF
  indigoText: [43, 45, 143] as RGB,      // #2B2D8F
  ink: [24, 24, 34] as RGB,              // #181822
  body: [55, 60, 74] as RGB,             // #373C4A
  muted: [103, 103, 115] as RGB,         // #676773
  subtle: [129, 129, 144] as RGB,        // #818190
  border: [228, 228, 236] as RGB,        // #E4E4EC
  surface: [247, 247, 251] as RGB,       // #F7F7FB
  surfaceAlt: [240, 240, 246] as RGB,    // #F0F0F6
  white: [255, 255, 255] as RGB,
  // Status pills (WCAG AA+ contrast, greyscale-safe)
  approvedBg: [220, 252, 231] as RGB,    // #DCFCE7
  approvedFg: [22, 101, 52] as RGB,      // #166534
  pendingBg: [254, 243, 199] as RGB,     // #FEF3C7
  pendingFg: [146, 64, 14] as RGB,       // #92400E
  paidBg: [224, 231, 255] as RGB,        // #E0E7FF
  paidFg: [55, 48, 163] as RGB,          // #3730A3
  rejectedBg: [254, 226, 226] as RGB,    // #FEE2E2
  rejectedFg: [153, 27, 27] as RGB,      // #991B1B
  warnBg: [255, 247, 237] as RGB,        // #FFF7ED
  warnFg: [154, 52, 18] as RGB,          // #9A3412
};

const setFill = (pdf: jsPDF, c: RGB) => pdf.setFillColor(c[0], c[1], c[2]);
const setText = (pdf: jsPDF, c: RGB) => pdf.setTextColor(c[0], c[1], c[2]);
const setDraw = (pdf: jsPDF, c: RGB) => pdf.setDrawColor(c[0], c[1], c[2]);

interface FontCache {
  loaded: boolean;
  interReg?: string;
  interSemi?: string;
  interBold?: string;
  pjsSemi?: string;
  pjsBold?: string;
}

const fontCache: FontCache = { loaded: false };

async function fetchBase64Font(path: string): Promise<string | undefined> {
  try {
    if (typeof fetch === 'undefined') return undefined;
    const res = await fetch(path);
    if (!res.ok) return undefined;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  } catch {
    return undefined;
  }
}

async function ensureFontsLoaded(pdf: jsPDF): Promise<boolean> {
  if (!fontCache.loaded) {
    const [interReg, interSemi, interBold, pjsSemi, pjsBold] = await Promise.all([
      fetchBase64Font('/fonts/Inter-Regular.ttf'),
      fetchBase64Font('/fonts/Inter-SemiBold.ttf'),
      fetchBase64Font('/fonts/Inter-Bold.ttf'),
      fetchBase64Font('/fonts/PlusJakartaSans-SemiBold.ttf'),
      fetchBase64Font('/fonts/PlusJakartaSans-Bold.ttf'),
    ]);
    fontCache.interReg = interReg;
    fontCache.interSemi = interSemi;
    fontCache.interBold = interBold;
    fontCache.pjsSemi = pjsSemi;
    fontCache.pjsBold = pjsBold;
    fontCache.loaded = true;
  }

  if (!fontCache.interReg || !fontCache.interBold) {
    return false;
  }

  try {
    pdf.addFileToVFS('Inter-Regular.ttf', fontCache.interReg);
    pdf.addFont('Inter-Regular.ttf', 'Inter', 'normal');
    pdf.addFileToVFS('Inter-Bold.ttf', fontCache.interBold);
    pdf.addFont('Inter-Bold.ttf', 'Inter', 'bold');
    if (fontCache.interSemi) {
      pdf.addFileToVFS('Inter-SemiBold.ttf', fontCache.interSemi);
      pdf.addFont('Inter-SemiBold.ttf', 'Inter', 'semibold');
    }
    if (fontCache.pjsBold) {
      pdf.addFileToVFS('PlusJakartaSans-Bold.ttf', fontCache.pjsBold);
      pdf.addFont('PlusJakartaSans-Bold.ttf', 'PlusJakartaSans', 'bold');
    }
    if (fontCache.pjsSemi) {
      pdf.addFileToVFS('PlusJakartaSans-SemiBold.ttf', fontCache.pjsSemi);
      pdf.addFont('PlusJakartaSans-SemiBold.ttf', 'PlusJakartaSans', 'semibold');
    }
    return true;
  } catch {
    return false;
  }
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return P.indigo;
}

function maskUpiId(upi: string): string {
  const trimmed = upi.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 2) return trimmed;
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  if (local.length <= 4) {
    return local[0] + '•••' + local[local.length - 1] + domain;
  }
  return local.slice(0, 2) + '••••' + local.slice(-2) + domain;
}

function computeIntegrityCode(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(0, 4);
  const part2 = (h2 >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(0, 4);
  return `BXM-${part1}-${part2}`;
}

function formatClaimPeriod(expenses: Expense[]): string {
  const validDates = expenses
    .map((e) => new Date(e.date))
    .filter((d) => !isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  if (validDates.length === 0) return format(new Date(), 'd MMM yyyy');
  const start = validDates[0];
  const end = validDates[validDates.length - 1];
  if (format(start, 'yyyy-MM-dd') === format(end, 'yyyy-MM-dd')) {
    return format(start, 'd MMM yyyy');
  }
  if (format(start, 'yyyy') === format(end, 'yyyy')) {
    return `${format(start, 'd MMM')} – ${format(end, 'd MMM yyyy')}`;
  }
  return `${format(start, 'd MMM yyyy')} – ${format(end, 'd MMM yyyy')}`;
}

/**
 * Text renderer that preserves selectable vector text for standard strings,
 * and falls back to Canvas rasterization only when emojis are present.
 */
const renderText = (
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  size: number,
  color: RGB,
  fontStyle: 'normal' | 'bold' = 'normal',
  align: 'left' | 'right' | 'center' = 'left',
  family: 'body' | 'heading' = 'body',
  hasCustomFonts = true
) => {
  const hasEmoji = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F000}-\u{1F6FF}\u{1F900}-\u{1F9FF}]/u.test(text);

  if (hasEmoji && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 4;
    const fontFamilyName = family === 'heading' ? 'Plus Jakarta Sans, Inter, sans-serif' : 'Inter, sans-serif';
    ctx.font = `${fontStyle} ${size * scale}px ${fontFamilyName}`;
    const metrics = ctx.measureText(text);

    canvas.width = Math.max(1, Math.ceil(metrics.width));
    canvas.height = Math.ceil(size * scale * 1.5);

    ctx.font = `${fontStyle} ${size * scale}px ${fontFamilyName}`;
    ctx.fillStyle = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, canvas.height / 2);

    const imgData = canvas.toDataURL('image/png');
    const imgW = (canvas.width / scale) * 0.3527 * 0.8;
    const imgH = (canvas.height / scale) * 0.3527 * 0.8;

    let drawX = x;
    if (align === 'right') drawX = x - imgW;
    else if (align === 'center') drawX = x - imgW / 2;

    pdf.addImage(imgData, 'PNG', drawX, y - imgH / 1.5, imgW, imgH);
  } else {
    setText(pdf, color);
    if (hasCustomFonts) {
      const targetFont =
        family === 'heading' && fontCache.pjsBold
          ? 'PlusJakartaSans'
          : 'Inter';
      pdf.setFont(targetFont, targetFont === 'PlusJakartaSans' ? 'bold' : fontStyle);
    } else {
      pdf.setFont('helvetica', fontStyle);
    }
    pdf.setFontSize(size);
    pdf.text(text, x, y, { align });
  }
};

interface NormalizedExpense extends Expense {
  cleanVendor: string;
  resolvedCategory: string;
  isSuspicious: boolean;
  suspiciousReason?: string;
}

export const generateExpensesPDF = async (
  expenses: Expense[],
  summary: ExpenseSummary,
  options: PDFOptions = {}
): Promise<{ invoiceNo: string; fileName: string }> => {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const hasCustomFonts = await ensureFontsLoaded(pdf);

  const W = pdf.internal.pageSize.getWidth(); // 210mm
  const H = pdf.internal.pageSize.getHeight(); // 297mm
  const M = 16; // Balanced 16mm outer margins -> 178mm content width
  const CW = W - 2 * M;

  const formatINR = (n: number) =>
    (hasCustomFonts ? '₹' : 'Rs. ') +
    n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const now = new Date();
  const claimNo = options.invoiceNo || `CLM-${format(now, 'yyyyMMdd-HHmm')}`;
  const issueDate = format(now, 'd MMM yyyy');
  const generatedAt = format(now, 'd MMM yyyy, HH:mm');
  const claimPeriod = formatClaimPeriod(expenses);

  const billedTo = options.billedTo || { name: 'Company Name', line2: 'Accounts Payable Dept.' };
  const rawFrom = options.billedFrom || { name: 'Employee Name', line2: '' };
  const fromSubtitle =
    rawFrom.line2 && rawFrom.line2.trim().toLowerCase() !== 'reimbursement claim'
      ? rawFrom.line2.trim()
      : rawFrom.email?.trim() || '';

  // Normalize expenses for display & categorization
  const normalized: NormalizedExpense[] = expenses.map((exp) => {
    const cleanVendor = cleanAndNormalizeVendor(exp.vendor);
    const resolvedCategory = localIntelligence.resolveCategory(exp);
    const q = assessVendorQuality(exp.vendor);
    return {
      ...exp,
      cleanVendor,
      resolvedCategory,
      isSuspicious: q.suspicious,
      suspiciousReason: q.reason,
    };
  });

  // Compute exact financial figures:
  // Total Claimed = Pending + Approved + Paid
  // Approved (total approved) = Approved (unpaid) + Paid
  // Due Now = Approved - Paid (= unpaid approved items)
  const approvedItems = normalized.filter((e) => e.status === 'approved');
  const pendingItems = normalized.filter((e) => e.status === 'pending');
  const paidItems = normalized.filter((e) => e.status === 'reimbursed');
  const rejectedItems = normalized.filter((e) => e.status === 'rejected');

  const pendingAmt = pendingItems.reduce((s, e) => s + e.amount, 0);
  const unpaidApprovedAmt = approvedItems.reduce((s, e) => s + e.amount, 0);
  const paidAmt = paidItems.reduce((s, e) => s + e.amount, 0);
  const totalApprovedAmt = unpaidApprovedAmt + paidAmt;
  const totalClaimedAmt = pendingAmt + totalApprovedAmt;
  const dueNowAmt = Math.max(0, totalApprovedAmt - paidAmt);

  // Integrity code & Doc ID
  const integritySeed = `${claimNo}|${totalClaimedAmt.toFixed(2)}|${dueNowAmt.toFixed(2)}|${normalized
    .map((e) => `${e.id}:${e.amount.toFixed(2)}:${e.status}`)
    .join(',')}`;
  const integrityCode = computeIntegrityCode(integritySeed);
  const docId = `DOC-${claimNo.replace(/[^A-Z0-9]/gi, '').slice(-8).toUpperCase()}`;

  // PDF Metadata
  pdf.setProperties({
    title: `${claimNo} — Reimbursement Claim Statement`,
    subject: `Reimbursement Claim Statement (${claimPeriod})`,
    author: rawFrom.name || 'Buxman User',
    creator: 'Buxman',
  });

  // Resolve UPI ID and generate QR Code for DUE NOW amount (never pending!)
  const settings = settingsService.get();
  const upiId = (options.upiId || settings.upiId || '').trim();
  let qrCodeDataUrl = '';
  let upiUrl = '';
  if (upiId && dueNowAmt > 0) {
    const payeeName = rawFrom.name || 'Employee';
    const cleanNote = claimNo.slice(0, 50).replace(/[^\w\s.,-]/g, '');
    upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      payeeName
    )}&am=${dueNowAmt.toFixed(2)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;
    try {
      qrCodeDataUrl = await QRCode.toDataURL(upiUrl, {
        margin: 2, // Generous quiet zone for reliable scanning
        width: 240,
        errorCorrectionLevel: 'M',
      });
    } catch (err) {
      console.error('Failed to generate UPI QR code:', err);
    }
  }

  // ===== PAGE 1: INDIGO HEADER BAND =====
  setFill(pdf, P.indigoDeep);
  pdf.rect(0, 0, W, 32, 'F');
  // Subtle indigo accent strip along bottom of header
  setFill(pdf, P.indigo);
  pdf.rect(0, 30.2, W, 1.8, 'F');

  // Wordmark (Left)
  renderText(pdf, 'BUXMAN', M, 15, 16, P.white, 'bold', 'left', 'heading', hasCustomFonts);
  renderText(
    pdf,
    'EXPENSE & CLAIM LEDGER',
    M,
    21.5,
    7.5,
    [214, 216, 255],
    'normal',
    'left',
    'body',
    hasCustomFonts
  );

  // Document Title & Claim No (Right)
  renderText(
    pdf,
    'Reimbursement Claim Statement',
    W - M,
    14.5,
    13.5,
    P.white,
    'bold',
    'right',
    'heading',
    hasCustomFonts
  );
  renderText(
    pdf,
    claimNo,
    W - M,
    21.5,
    9,
    [214, 216, 255],
    'bold',
    'right',
    'body',
    hasCustomFonts
  );

  // ===== METADATA GRID (FROM / TO / PERIOD / ISSUED / CLAIM NO) =====
  let y = 41;
  const leftColW = CW * 0.56;
  const rightColX = M + leftColW + 8;

  // FROM
  renderText(pdf, 'FROM', M, y, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
  renderText(pdf, rawFrom.name, M, y + 4.8, 10, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
  if (fromSubtitle) {
    renderText(pdf, fromSubtitle, M, y + 9.2, 8.5, P.body, 'normal', 'left', 'body', hasCustomFonts);
  }

  // TO
  const toY = y + (fromSubtitle ? 15.5 : 11.5);
  renderText(pdf, 'SUBMITTED TO', M, toY, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
  renderText(pdf, billedTo.name, M, toY + 4.8, 10, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
  if (billedTo.line2) {
    renderText(pdf, billedTo.line2, M, toY + 9.2, 8.5, P.body, 'normal', 'left', 'body', hasCustomFonts);
  }

  // Right metadata box
  setFill(pdf, P.surface);
  pdf.roundedRect(rightColX, y - 3, W - M - rightColX, 27, 2, 2, 'F');
  setDraw(pdf, P.border);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(rightColX, y - 3, W - M - rightColX, 27, 2, 2, 'S');

  const metaItems: [string, string][] = [
    ['CLAIM NO.', claimNo],
    ['CLAIM PERIOD', claimPeriod],
    ['ISSUED', issueDate],
  ];
  metaItems.forEach(([lbl, val], idx) => {
    const rowY = y + 2.5 + idx * 7.8;
    renderText(pdf, lbl, rightColX + 4, rowY, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, val, W - M - 4, rowY, 8.5, P.ink, 'bold', 'right', 'body', hasCustomFonts);
  });

  y = Math.max(toY + (billedTo.line2 ? 14 : 10), y + 29);

  // ===== SUMMARY-FIRST: 4 METRIC CARDS =====
  const cardGap = 3.5;
  const cardW = (CW - 3 * cardGap) / 4;
  const summaryCards: { label: string; value: number; accent: RGB }[] = [
    { label: 'TOTAL CLAIMED', value: totalClaimedAmt, accent: P.ink },
    { label: 'APPROVED', value: totalApprovedAmt, accent: P.approvedFg },
    { label: 'PENDING', value: pendingAmt, accent: P.pendingFg },
    { label: 'PAID', value: paidAmt, accent: P.indigo },
  ];

  summaryCards.forEach((card, i) => {
    const cx = M + i * (cardW + cardGap);
    setFill(pdf, P.surface);
    pdf.roundedRect(cx, y, cardW, 18, 2, 2, 'F');
    setDraw(pdf, P.border);
    pdf.setLineWidth(0.2);
    pdf.roundedRect(cx, y, cardW, 18, 2, 2, 'S');

    setFill(pdf, card.accent);
    pdf.rect(cx, y + 3.5, 1.3, 11, 'F');

    renderText(pdf, card.label, cx + 4.2, y + 6.2, 6.8, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, formatINR(card.value), cx + 4.2, y + 13.5, 10.5, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
  });

  y += 21.5;

  // ===== PROMINENT "AMOUNT DUE NOW" BAR =====
  setFill(pdf, P.indigoSoft);
  pdf.roundedRect(M, y, CW, 14, 2, 2, 'F');
  setDraw(pdf, P.indigo);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(M, y, CW, 14, 2, 2, 'S');

  renderText(pdf, 'AMOUNT DUE NOW (APPROVED − PAID)', M + 4.5, y + 5.6, 7.5, P.indigoText, 'bold', 'left', 'body', hasCustomFonts);
  const dueSub =
    pendingAmt > 0
      ? `Excludes ${formatINR(pendingAmt)} pending approval`
      : 'All claimed items are approved';
  renderText(pdf, dueSub, M + 4.5, y + 10.6, 7.5, P.body, 'normal', 'left', 'body', hasCustomFonts);
  renderText(pdf, formatINR(dueNowAmt), W - M - 4.5, y + 9.2, 14.5, P.indigoDeep, 'bold', 'right', 'heading', hasCustomFonts);

  y += 20;

  // ===== TABLE HELPERS =====
  const colX = {
    num: M + 2,
    date: M + 10,
    vendor: M + 31,
    cat: M + 96,
    status: M + 132,
    amount: W - M - 2,
  };

  const drawRunningHeader = (broughtForward?: number) => {
    setFill(pdf, P.surface);
    pdf.rect(0, 0, W, 13, 'F');
    setDraw(pdf, P.border);
    pdf.setLineWidth(0.25);
    pdf.line(0, 13, W, 13);

    renderText(
      pdf,
      `${claimNo} · Reimbursement Claim Statement`,
      M,
      8.5,
      8,
      P.ink,
      'bold',
      'left',
      'body',
      hasCustomFonts
    );
    const rightTxt =
      broughtForward !== undefined && broughtForward > 0
        ? `Brought forward: ${formatINR(broughtForward)}`
        : rawFrom.name;
    renderText(pdf, rightTxt, W - M, 8.5, 7.5, P.muted, 'normal', 'right', 'body', hasCustomFonts);
  };

  const drawTableColHeader = (curY: number) => {
    setFill(pdf, P.surfaceAlt);
    pdf.rect(M, curY, CW, 7.5, 'F');
    renderText(pdf, '#', colX.num, curY + 5, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'DATE', colX.date, curY + 5, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'VENDOR', colX.vendor, curY + 5, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'CATEGORY', colX.cat, curY + 5, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'STATUS', colX.status, curY + 5, 7, P.muted, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'AMOUNT', colX.amount, curY + 5, 7, P.muted, 'bold', 'right', 'body', hasCustomFonts);
    return curY + 7.5;
  };

  const drawStatusPill = (status: string, x: number, rowTop: number) => {
    const label =
      status === 'approved'
        ? 'Approved'
        : status === 'pending'
        ? 'Pending'
        : status === 'reimbursed'
        ? 'Paid'
        : 'Rejected';
    const [bg, fg] =
      status === 'approved'
        ? [P.approvedBg, P.approvedFg]
        : status === 'pending'
        ? [P.pendingBg, P.pendingFg]
        : status === 'reimbursed'
        ? [P.paidBg, P.paidFg]
        : [P.rejectedBg, P.rejectedFg];

    const pillW = 19;
    const pillH = 4.8;
    const pillY = rowTop + 2.1;
    setFill(pdf, bg);
    pdf.roundedRect(x, pillY, pillW, pillH, 1.2, 1.2, 'F');
    renderText(pdf, label, x + pillW / 2, pillY + 3.4, 6.8, fg, 'bold', 'center', 'body', hasCustomFonts);
  };

  // ===== RENDER STATUS SECTIONS (APPROVED, PENDING, PAID, REJECTED) =====
  const sections: { title: string; items: NormalizedExpense[]; total: number; accent: RGB }[] = [];
  if (approvedItems.length > 0) {
    sections.push({ title: 'Approved', items: approvedItems, total: unpaidApprovedAmt, accent: P.approvedFg });
  }
  if (pendingItems.length > 0) {
    sections.push({ title: 'Pending approval', items: pendingItems, total: pendingAmt, accent: P.pendingFg });
  }
  if (paidItems.length > 0) {
    sections.push({ title: 'Paid / Reimbursed', items: paidItems, total: paidAmt, accent: P.indigo });
  }
  if (rejectedItems.length > 0) {
    sections.push({
      title: 'Rejected',
      items: rejectedItems,
      total: rejectedItems.reduce((s, e) => s + e.amount, 0),
      accent: P.rejectedFg,
    });
  }

  let globalRowNum = 0;
  const bottomLimit = H - 18;
  const rowH = 9;
  const sectionBookmarks: { title: string; page: number }[] = [];

  for (const sec of sections) {
    // Ensure section header + col header + at least 1 month + 1 row fit on current page
    if (y + 28 > bottomLimit) {
      pdf.addPage();
      drawRunningHeader();
      y = 19;
    }

    sectionBookmarks.push({ title: sec.title, page: pdf.getNumberOfPages() });

    // Section Header Bar
    setFill(pdf, P.ink);
    pdf.rect(M, y + 1.5, 2, 4.5, 'F');
    renderText(
      pdf,
      `${sec.title} (${sec.items.length} ${sec.items.length === 1 ? 'item' : 'items'})`,
      M + 4.5,
      y + 5,
      10,
      P.ink,
      'bold',
      'left',
      'heading',
      hasCustomFonts
    );
    renderText(
      pdf,
      formatINR(sec.total),
      W - M,
      y + 5,
      10,
      sec.accent,
      'bold',
      'right',
      'heading',
      hasCustomFonts
    );
    y += 8;

    y = drawTableColHeader(y);

    // Group items by month (descending)
    const sorted = [...sec.items].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const monthGroups: { key: string; label: string; items: NormalizedExpense[]; subtotal: number }[] = [];
    for (const item of sorted) {
      const d = new Date(item.date);
      const key = isNaN(d.getTime()) ? 'Unknown' : format(d, 'yyyy-MM');
      const label = isNaN(d.getTime()) ? 'Unknown Date' : format(d, 'MMMM yyyy');
      let grp = monthGroups.find((g) => g.key === key);
      if (!grp) {
        grp = { key, label, items: [], subtotal: 0 };
        monthGroups.push(grp);
      }
      grp.items.push(item);
      grp.subtotal += item.amount;
    }

    let runningSectionTotal = 0;

    for (const grp of monthGroups) {
      // Ensure month header + at least 1 row fit
      if (y + 6.5 + rowH > bottomLimit) {
        renderText(
          pdf,
          `Carried forward: ${formatINR(runningSectionTotal)}`,
          W - M,
          y + 4,
          7,
          P.muted,
          'bold',
          'right',
          'body',
          hasCustomFonts
        );
        pdf.addPage();
        drawRunningHeader(runningSectionTotal);
        y = 19;
        y = drawTableColHeader(y);
      }

      // Month Subheader
      setFill(pdf, P.surface);
      pdf.rect(M, y, CW, 6.2, 'F');
      renderText(pdf, grp.label.toUpperCase(), M + 2, y + 4.3, 6.8, P.muted, 'bold', 'left', 'body', hasCustomFonts);
      renderText(pdf, formatINR(grp.subtotal), W - M - 2, y + 4.3, 7.2, P.body, 'bold', 'right', 'body', hasCustomFonts);
      y += 6.2;

      for (const exp of grp.items) {
        if (y + rowH > bottomLimit) {
          renderText(
            pdf,
            `Carried forward: ${formatINR(runningSectionTotal)}`,
            W - M,
            y + 4,
            7,
            P.muted,
            'bold',
            'right',
            'body',
            hasCustomFonts
          );
          pdf.addPage();
          drawRunningHeader(runningSectionTotal);
          y = 19;
          y = drawTableColHeader(y);
        }

        globalRowNum += 1;
        runningSectionTotal += exp.amount;

        // Hairline bottom divider
        setDraw(pdf, P.border);
        pdf.setLineWidth(0.12);
        pdf.line(M, y + rowH, W - M, y + rowH);

        // #
        renderText(pdf, String(globalRowNum), colX.num, y + 5.8, 8, P.muted, 'normal', 'left', 'body', hasCustomFonts);

        // Date
        const d = new Date(exp.date);
        const dateLabel = isNaN(d.getTime()) ? exp.date : format(d, 'd MMM yy');
        renderText(pdf, dateLabel, colX.date, y + 5.8, 8, P.body, 'normal', 'left', 'body', hasCustomFonts);

        // Vendor + optional receipt/review tag
        const maxVendorChars = exp.receiptImage || exp.isSuspicious ? 24 : 30;
        const vendorText =
          exp.cleanVendor.length > maxVendorChars
            ? exp.cleanVendor.slice(0, maxVendorChars - 1) + '…'
            : exp.cleanVendor;
        renderText(pdf, vendorText, colX.vendor, y + 5.6, 8.5, P.ink, 'bold', 'left', 'body', hasCustomFonts);

        if (exp.receiptImage) {
          renderText(pdf, 'Receipt attached', colX.vendor, y + 8.1, 6, P.approvedFg, 'normal', 'left', 'body', hasCustomFonts);
        } else if (exp.isSuspicious) {
          renderText(pdf, 'Needs review', colX.vendor, y + 8.1, 6, P.warnFg, 'normal', 'left', 'body', hasCustomFonts);
        }

        // Category chip (dot + label)
        const catCfg = getCategoryConfig(exp.resolvedCategory);
        const catRgb = hexToRgb(catCfg.gradientFrom || '#5659E8');
        setFill(pdf, catRgb);
        pdf.circle(colX.cat + 1.2, y + 4.8, 1, 'F');
        const catLabel = catCfg.label.length > 17 ? catCfg.label.slice(0, 16) + '…' : catCfg.label;
        renderText(pdf, catLabel, colX.cat + 3.6, y + 5.8, 7.8, P.body, 'normal', 'left', 'body', hasCustomFonts);

        // Status pill
        drawStatusPill(exp.status, colX.status, y);

        // Amount
        renderText(pdf, formatINR(exp.amount), colX.amount, y + 5.8, 8.5, P.ink, 'bold', 'right', 'body', hasCustomFonts);

        y += rowH;
      }
    }

    // Section subtotal footer row
    setFill(pdf, P.surfaceAlt);
    pdf.rect(M, y, CW, 7, 'F');
    renderText(pdf, `${sec.title} subtotal`, M + 2, y + 4.8, 7.8, P.body, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, formatINR(sec.total), colX.amount, y + 4.8, 8.5, P.ink, 'bold', 'right', 'body', hasCustomFonts);
    y += 12;
  }

  // ===== CATEGORY BREAKDOWN (INSIGHTS) =====
  const nonRejected = normalized.filter((e) => e.status !== 'rejected');
  const catMap = new Map<string, { label: string; color: RGB; count: number; total: number }>();
  for (const exp of nonRejected) {
    const cfg = getCategoryConfig(exp.resolvedCategory);
    const existing = catMap.get(cfg.id);
    if (existing) {
      existing.count += 1;
      existing.total += exp.amount;
    } else {
      catMap.set(cfg.id, {
        label: cfg.label,
        color: hexToRgb(cfg.gradientFrom || '#5659E8'),
        count: 1,
        total: exp.amount,
      });
    }
  }
  const catRows = Array.from(catMap.values()).sort((a, b) => b.total - a.total);
  const catGrandTotal = catRows.reduce((s, r) => s + r.total, 0);

  if (catRows.length > 0) {
    const catSectionH = 22 + catRows.length * 6.5;
    if (y + catSectionH > bottomLimit) {
      pdf.addPage();
      drawRunningHeader();
      y = 19;
    }

    sectionBookmarks.push({ title: 'Category Breakdown', page: pdf.getNumberOfPages() });

    renderText(pdf, 'Category Breakdown', M, y + 4, 10, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
    y += 7;

    // Proportional stacked bar
    let barX = M;
    const barH = 4;
    catRows.forEach((cr, idx) => {
      const segW = catGrandTotal > 0 ? (cr.total / catGrandTotal) * CW : 0;
      if (segW > 0.4) {
        setFill(pdf, cr.color);
        pdf.rect(barX, y, idx === catRows.length - 1 ? Math.max(0.4, M + CW - barX) : segW, barH, 'F');
        barX += segW;
      }
    });
    y += 8;

    // Mini category table
    catRows.forEach((cr) => {
      const pct = catGrandTotal > 0 ? Math.round((cr.total / catGrandTotal) * 100) : 0;
      setFill(pdf, cr.color);
      pdf.circle(M + 2, y + 3, 1.1, 'F');
      renderText(pdf, cr.label, M + 5.5, y + 4, 8, P.ink, 'bold', 'left', 'body', hasCustomFonts);
      renderText(
        pdf,
        `${cr.count} ${cr.count === 1 ? 'item' : 'items'}`,
        M + 85,
        y + 4,
        7.5,
        P.muted,
        'normal',
        'left',
        'body',
        hasCustomFonts
      );
      renderText(pdf, `${pct}%`, M + 125, y + 4, 7.8, P.body, 'normal', 'right', 'body', hasCustomFonts);
      renderText(pdf, formatINR(cr.total), W - M - 2, y + 4, 8.2, P.ink, 'bold', 'right', 'body', hasCustomFonts);

      setDraw(pdf, P.border);
      pdf.setLineWidth(0.1);
      pdf.line(M, y + 6, W - M, y + 6);
      y += 6.5;
    });

    y += 8;
  }

  // ===== PAYMENT, NOTES & APPROVAL BLOCK (KEPT TOGETHER) =====
  const hasQr = Boolean(qrCodeDataUrl && dueNowAmt > 0);
  const paymentAndApprovalH = hasQr ? 68 : 48;
  if (y + paymentAndApprovalH > bottomLimit) {
    pdf.addPage();
    drawRunningHeader();
    y = 19;
  }

  sectionBookmarks.push({ title: 'Payment & Approval', page: pdf.getNumberOfPages() });

  const blockY = y;

  if (hasQr) {
    // Left: Payment QR Card (30mm QR with quiet zone + masked UPI + clickable deep link)
    const cardW = 94;
    const cardH = 44;
    setFill(pdf, P.surface);
    pdf.roundedRect(M, blockY, cardW, cardH, 2.5, 2.5, 'F');
    setDraw(pdf, P.border);
    pdf.setLineWidth(0.25);
    pdf.roundedRect(M, blockY, cardW, cardH, 2.5, 2.5, 'S');

    const qrSize = 30;
    const qrX = M + 4;
    const qrY = blockY + 7;
    // White backing for clean quiet zone
    setFill(pdf, P.white);
    pdf.roundedRect(qrX - 1, qrY - 1, qrSize + 2, qrSize + 2, 1, 1, 'F');
    pdf.addImage(qrCodeDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    const infoX = qrX + qrSize + 5;
    renderText(pdf, 'Scan to Pay (UPI)', infoX, blockY + 9, 9, P.indigoDeep, 'bold', 'left', 'heading', hasCustomFonts);
    renderText(pdf, 'Payee: ' + (rawFrom.name.length > 20 ? rawFrom.name.slice(0, 19) + '…' : rawFrom.name), infoX, blockY + 14.5, 7.5, P.body, 'normal', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'UPI: ' + maskUpiId(upiId), infoX, blockY + 19.5, 7.5, P.ink, 'bold', 'left', 'body', hasCustomFonts);
    renderText(pdf, 'Ref: ' + claimNo, infoX, blockY + 24.5, 7, P.muted, 'normal', 'left', 'body', hasCustomFonts);
    renderText(pdf, formatINR(dueNowAmt), infoX, blockY + 32, 11.5, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
    renderText(pdf, 'Tap QR to open UPI app', infoX, blockY + 37.5, 6.5, P.indigo, 'bold', 'left', 'body', hasCustomFonts);

    if (upiUrl) {
      pdf.link(M, blockY, cardW, cardH, { url: upiUrl });
    }
  }

  // Right: Approval Block
  const appX = hasQr ? M + 99 : M;
  const appW = hasQr ? W - M - appX : CW;
  const appH = 44;
  setFill(pdf, P.surface);
  pdf.roundedRect(appX, blockY, appW, appH, 2.5, 2.5, 'F');
  setDraw(pdf, P.border);
  pdf.setLineWidth(0.25);
  pdf.roundedRect(appX, blockY, appW, appH, 2.5, 2.5, 'S');

  renderText(pdf, 'APPROVAL', appX + 5, blockY + 8, 7.5, P.muted, 'bold', 'left', 'body', hasCustomFonts);

  const fields = ['Approved by', 'Date', 'Remarks'];
  fields.forEach((lbl, idx) => {
    const fy = blockY + 16 + idx * 9.5;
    renderText(pdf, lbl, appX + 5, fy, 7.8, P.body, 'normal', 'left', 'body', hasCustomFonts);
    setDraw(pdf, P.border);
    pdf.setLineWidth(0.25);
    pdf.line(appX + 26, fy + 0.5, appX + appW - 5, fy + 0.5);
  });

  y = blockY + 49;

  // Notes / Terms line
  setFill(pdf, P.surfaceAlt);
  const termsText = 'Terms: Payment requested within 7 days of approval.';
  const remarksText = options.shareMessage?.trim() ? `Note: ${options.shareMessage.trim()}` : '';
  const notesH = remarksText ? 13 : 8;
  pdf.roundedRect(M, y, CW, notesH, 1.5, 1.5, 'F');
  renderText(pdf, termsText, M + 3.5, y + 5.2, 7.5, P.body, 'normal', 'left', 'body', hasCustomFonts);
  if (remarksText) {
    renderText(pdf, remarksText, M + 3.5, y + 10.2, 7.5, P.ink, 'bold', 'left', 'body', hasCustomFonts);
  }

  // ===== SUPPORTING DOCUMENTS APPENDIX =====
  const withReceipts = normalized.filter((e) => e.receiptImage);
  if (withReceipts.length > 0) {
    pdf.addPage();
    drawRunningHeader();
    y = 20;
    sectionBookmarks.push({ title: 'Supporting Receipts', page: pdf.getNumberOfPages() });

    renderText(pdf, 'Supporting Receipts', M, y, 13, P.ink, 'bold', 'left', 'heading', hasCustomFonts);
    setDraw(pdf, P.indigo);
    pdf.setLineWidth(0.8);
    pdf.line(M, y + 2.5, M + 18, y + 2.5);
    y += 10;

    for (let idx = 0; idx < withReceipts.length; idx++) {
      const exp = withReceipts[idx];
      if (y + 84 > bottomLimit) {
        pdf.addPage();
        drawRunningHeader();
        y = 20;
      }

      setFill(pdf, P.surface);
      pdf.roundedRect(M, y, CW, 80, 2, 2, 'F');
      setDraw(pdf, P.border);
      pdf.setLineWidth(0.2);
      pdf.roundedRect(M, y, CW, 80, 2, 2, 'S');

      renderText(pdf, `${idx + 1}. ${exp.cleanVendor}`, M + 5, y + 7.5, 9, P.ink, 'bold', 'left', 'body', hasCustomFonts);
      renderText(pdf, formatINR(exp.amount), W - M - 5, y + 7.5, 9, P.ink, 'bold', 'right', 'body', hasCustomFonts);
      renderText(
        pdf,
        `${format(new Date(exp.date), 'd MMM yyyy')} · ${getCategoryConfig(exp.resolvedCategory).label}`,
        M + 5,
        y + 12.5,
        7.5,
        P.muted,
        'normal',
        'left',
        'body',
        hasCustomFonts
      );

      try {
        const resolvedImg = await mediaStorage.resolveImageAsDataUrl(exp.receiptImage);
        if (!resolvedImg) throw new Error('Unresolved receipt image');
        pdf.addImage(resolvedImg, 'JPEG', M + 5, y + 15.5, 60, 60);
      } catch {
        renderText(pdf, '[Receipt image unavailable]', M + 5, y + 30, 8, P.muted, 'normal', 'left', 'body', hasCustomFonts);
      }

      y += 86;
    }
  }

  // ===== FOOTERS & BOOKMARKS ON ALL PAGES =====
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    setDraw(pdf, P.border);
    pdf.setLineWidth(0.2);
    pdf.line(M, H - 13, W - M, H - 13);
    renderText(
      pdf,
      `Generated ${generatedAt}  ·  ${docId}  ·  Integrity ${integrityCode}`,
      M,
      H - 8,
      6.8,
      P.muted,
      'normal',
      'left',
      'body',
      hasCustomFonts
    );
    renderText(
      pdf,
      `Page ${i} of ${totalPages}`,
      W - M,
      H - 8,
      6.8,
      P.muted,
      'bold',
      'right',
      'body',
      hasCustomFonts
    );
  }

  if (totalPages > 1 && pdf.outline) {
    try {
      const root = pdf.outline.add(null, claimNo, { pageNumber: 1 });
      sectionBookmarks.forEach((bm) => {
        pdf.outline.add(root, bm.title, { pageNumber: bm.page });
      });
    } catch {
      // Outline optional
    }
  }

  // ===== SAVE / SHARE =====
  const fileName = `buxman-claim-${claimNo.toLowerCase()}.pdf`;
  if (Capacitor.isNativePlatform()) {
    const data = pdf.output('datauristring').split(',')[1];
    const res = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    await Share.share({
      title: `Claim Statement ${claimNo}`,
      text: options.shareMessage || `Attached is my reimbursement claim statement (${claimNo}).`,
      url: res.uri,
      files: [res.uri],
    });
  } else {
    pdf.save(fileName);
  }

  return { invoiceNo: claimNo, fileName };
};


export async function generateTransactionsPDF(
  expenses: Expense[],
  options?: { title?: string; subtitle?: string; shareMessage?: string }
): Promise<void> {
  const { default: jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const M = 14;
  let y = 18;

  const title = options?.title || 'Transaction Statement';
  const total = expenses.reduce((s, e) => s + (e.type === 'credit' ? -e.amount : e.amount), 0);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(20, 20, 27);
  pdf.text(title, M, y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 100, 115);
  pdf.text(
    `${expenses.length} transactions · Net Total: INR ${total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    M,
    y + 6
  );
  y += 14;

  const drawHeader = () => {
    pdf.setFillColor(245, 245, 248);
    pdf.rect(M, y, pageW - M * 2, 7, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(82, 82, 96);
    pdf.text('DATE', M + 2, y + 4.8);
    pdf.text('MERCHANT', M + 28, y + 4.8);
    pdf.text('CATEGORY', M + 96, y + 4.8);
    pdf.text('AMOUNT', pageW - M - 2, y + 4.8, { align: 'right' });
    y += 9;
  };

  drawHeader();

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);

  for (const exp of expenses) {
    if (y > pageH - 16) {
      pdf.addPage();
      y = 16;
      drawHeader();
    }
    const d = new Date(exp.date);
    const dateStr = isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
    const vendor = (exp.vendor || 'Expense').slice(0, 32);
    const cat = (exp.category || 'Other').slice(0, 18);
    const sign = exp.type === 'credit' ? '+' : '';
    const amtStr = `${sign}INR ${exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    pdf.setTextColor(82, 82, 96);
    pdf.text(dateStr, M + 2, y + 4);
    pdf.setTextColor(20, 20, 27);
    pdf.text(vendor, M + 28, y + 4);
    pdf.setTextColor(100, 100, 115);
    pdf.text(cat, M + 96, y + 4);
    pdf.setTextColor(20, 20, 27);
    pdf.text(amtStr, pageW - M - 2, y + 4, { align: 'right' });

    pdf.setDrawColor(232, 232, 238);
    pdf.line(M, y + 6.5, pageW - M, y + 6.5);
    y += 8;
  }

  const filename = `buxman-transactions-${new Date().toISOString().slice(0, 10)}.pdf`;
  pdf.save(filename);
}
