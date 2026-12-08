// GA4 Analytics helper function
import { GAEventName, GAEventParams } from '@/types/magnet';
import { DESTINATIONS } from '@/config/destinations';

export interface UtmAttribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  landing_path?: string;
}

const UTM_STORAGE_KEY = 'kalpriti_utm_attribution';
const UTM_KEYS: (keyof UtmAttribution)[] = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
];
const BLOCKED_PII_KEYS = new Set(['name', 'email', 'phone', 'company', 'message']);

declare global {
  interface Window {
    gtag?: (
      command: 'event' | 'config' | 'js',
      action: string | Date,
      params?: Record<string, unknown>
    ) => void;
    dataLayer?: unknown[];
  }
}

export function captureUtmAttribution(): UtmAttribution {
  if (typeof window === 'undefined') return {};

  let stored: UtmAttribution = {};
  try {
    const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) as UtmAttribution;
  } catch {
    // Ignore storage access errors
  }

  const params = new URLSearchParams(window.location.search);
  const incoming: UtmAttribution = {};
  let hasIncomingUtm = false;

  for (const key of UTM_KEYS) {
    const val = params.get(key);
    if (val && val.trim()) {
      incoming[key] = val.trim();
      hasIncomingUtm = true;
    }
  }

  const merged: UtmAttribution = hasIncomingUtm
    ? {
        ...stored,
        ...incoming,
        landing_path: stored.landing_path || window.location.pathname,
      }
    : {
        ...stored,
        landing_path: stored.landing_path || window.location.pathname,
      };

  try {
    window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage access errors
  }

  return merged;
}

export function getStoredUtmAttribution(): UtmAttribution {
  if (typeof window === 'undefined') return {};
  return captureUtmAttribution();
}

export function appendUtmParams(targetUrl: string): string {
  if (typeof window === 'undefined') return targetUrl;
  const utms = getStoredUtmAttribution();
  try {
    const url = new URL(targetUrl, window.location.origin);
    for (const key of UTM_KEYS) {
      const val = utms[key];
      if (val && !url.searchParams.has(key)) {
        url.searchParams.set(key, val);
      }
    }
    return url.toString();
  } catch {
    return targetUrl;
  }
}

const recentEvents = new Map<string, number>();

export function trackEvent(name: GAEventName, params: GAEventParams = {}) {
  if (typeof window === 'undefined') return;

  const utms = getStoredUtmAttribution();
  const cleanParams: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(params)) {
    if (BLOCKED_PII_KEYS.has(key.toLowerCase())) continue;
    if (value !== undefined && value !== '') {
      cleanParams[key] = value;
    }
  }

  for (const key of UTM_KEYS) {
    const val = utms[key];
    if (val && cleanParams[key] === undefined) {
      cleanParams[key] = val;
    }
  }

  const dedupeKey = `${name}:${JSON.stringify(cleanParams)}`;
  const now = Date.now();
  const prev = recentEvents.get(dedupeKey);
  if (prev && now - prev < 400) return;
  recentEvents.set(dedupeKey, now);

  // If gtag is initialized and GA measurement ID is present
  if (typeof window.gtag === 'function' && DESTINATIONS.gaMeasurementId) {
    window.gtag('event', name, cleanParams);
  } else {
    // In dev mode or when GA measurement ID is held, log to console for debugging and testing verification
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[GA4 Event: ${name}]`, cleanParams);
    }
  }
}
