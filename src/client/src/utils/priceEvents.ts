import type { PriceEventType } from '../types.js';

const RECORD_DROP_EVENTS: PriceEventType[] = [
  'RECORD_DROP',
  'UNCONFIRMED_RECORD_DROP',
  'NEW_HISTORICAL_LOW',
  'AT_HISTORICAL_LOW'
];

export function isRecordDropEvent(e?: PriceEventType | null): boolean {
  return Boolean(e && RECORD_DROP_EVENTS.includes(e));
}

export function formatObservedAgo(iso?: string | null): string | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toISOString().slice(0, 10);
}
