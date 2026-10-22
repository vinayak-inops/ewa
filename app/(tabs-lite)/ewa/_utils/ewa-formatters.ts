export type WithdrawalTransaction = {
  id: string;
  reference: string;
  appliedDate: string;
  amount: string;
  numericAmount: number;
  createdAt: string;
  workflowState?: unknown;
  reason?: string;
};

export function hasDataObject(value: unknown) {
  return Boolean(value && typeof value === 'object' && Object.keys(value as Record<string, unknown>).length > 0);
}

export function decodeJwtPayload(token: string) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join('')
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function formatCurrency(value?: unknown) {
  const numericValue =
    typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (Number.isNaN(numericValue)) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numericValue);
}

export function formatAppliedDate(value?: unknown) {
  if (typeof value !== 'string' || value.trim() === '') return 'Date not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const hours = date.getHours();
  const minutes = date.getMinutes();
  if (value.includes('T') || hours !== 0 || minutes !== 0) {
    const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  }
  return dateStr;
}

export function isMongoIdOrUuid(val?: unknown): boolean {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!s) return false;
  // If it contains "..." or truncated pattern (like 8528e9d5-3a0d-4...)
  if (s.includes('...')) return true;
  // UUID with dashes (e.g., 8528e9d5-3a0d-45f9-90bc-05041a8685e1 or prefix 8528e9d5-3a0d-4)
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}/i.test(s)) return true;
  // Standard UUID format
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/i.test(s)) return true;
  // MongoDB ObjectId: 24 hex chars
  if (/^[0-9a-fA-F]{24}$/i.test(s)) return true;
  // 32-char hex string (raw UUID)
  if (/^[0-9a-fA-F]{32}$/i.test(s)) return true;
  // Long hex strings (12+ continuous hex characters)
  if (/^[0-9a-fA-F]{12,}$/i.test(s)) return true;
  // Generic id prefixes
  if (/^(withdrawal|req|id)[-_][0-9a-fA-F-]+$/i.test(s)) return true;
  return false;
}

export function truncateReference(value?: unknown, maxLength = 15) {
  if (isMongoIdOrUuid(value)) return 'Withdrawal to Bank';
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  if (!text || text === 'null' || text === 'undefined') return 'Withdrawal to Bank';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function resolveTransactionTitle(item?: Record<string, any> | null): string {
  if (!item) return 'Withdrawal to Bank';

  // 1. If user entered a meaningful reason (e.g. "Medical expenses", "Rent", etc.), use it!
  if (typeof item.reason === 'string') {
    const trimmed = item.reason.trim();
    if (
      trimmed.length > 0 &&
      !isMongoIdOrUuid(trimmed) &&
      trimmed.toLowerCase() !== 'null' &&
      trimmed.toLowerCase() !== 'undefined'
    ) {
      return trimmed;
    }
  }

  // 2. If a clean, human-readable reference / application code exists (e.g. "WR-2026-001"):
  const candidateKeys = ['applicationNo', 'referenceNumber', 'referenceNo', 'transactionId', 'transactionID'];
  for (const key of candidateKeys) {
    const val = item[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (
        trimmed.length > 0 &&
        !isMongoIdOrUuid(trimmed) &&
        trimmed.toLowerCase() !== 'null' &&
        trimmed.toLowerCase() !== 'undefined'
      ) {
        return trimmed;
      }
    }
  }

  // 3. Fallback: PhonePe standard withdrawal description
  return 'Withdrawal to Bank';
}

export function parseNumericValue(value?: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string' && value.trim() !== '') {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : 0;
  }
  return 0;
}

export function formatAxisAmount(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0';
  return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatChartDate(value?: unknown) {
  if (typeof value !== 'string' || value.trim() === '') return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function normalizeWorkflowState(value?: unknown) {
  if (typeof value === 'string') return value.toUpperCase();
  if (value && typeof value === 'object' && 'value' in (value as Record<string, unknown>)) {
    const raw = (value as Record<string, unknown>).value;
    return typeof raw === 'string' ? raw.toUpperCase() : '';
  }
  return '';
}
