import type { AppPreferences, DailyDigestBrief, EmailMessage, EmailSummary } from '../types';

const KEYS = {
  summaries: 'campusbrief_summaries_v1',
  digest: 'campusbrief_digest_v1',
  savedIds: 'campusbrief_saved_v1',
  completedActions: 'campusbrief_done_actions_v1',
  completedDeadlines: 'campusbrief_done_deadlines_v1',
  mutedSenders: 'campusbrief_muted_senders_v1',
  preferences: 'campusbrief_prefs_v1',
  cachedEmails: 'campusbrief_offline_emails_v1',
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  digestWindow: '3d',
  priorityKeywords: ['exam', 'midsem', 'assignment', 'placement', 'attendance', 'scholarship'],
  gmailQueryFilter: '',
  hideNoiseByDefault: false,
  theme: 'light',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSummaries(): Record<string, EmailSummary> {
  return readJson<Record<string, EmailSummary>>(KEYS.summaries, {});
}

export function saveSummaries(summaries: Record<string, EmailSummary>): void {
  writeJson(KEYS.summaries, summaries);
}

export function loadDigest(): DailyDigestBrief | null {
  return readJson<DailyDigestBrief | null>(KEYS.digest, null);
}

export function saveDigest(digest: DailyDigestBrief | null): void {
  writeJson(KEYS.digest, digest);
}

export function loadSavedIds(): string[] {
  return readJson<string[]>(KEYS.savedIds, []);
}

export function saveSavedIds(ids: string[]): void {
  writeJson(KEYS.savedIds, ids);
}

export function loadCompletedActions(): string[] {
  return readJson<string[]>(KEYS.completedActions, []);
}

export function saveCompletedActions(keys: string[]): void {
  writeJson(KEYS.completedActions, keys);
}

export function loadCompletedDeadlines(): string[] {
  return readJson<string[]>(KEYS.completedDeadlines, []);
}

export function saveCompletedDeadlines(keys: string[]): void {
  writeJson(KEYS.completedDeadlines, keys);
}

export function loadMutedSenders(): string[] {
  return readJson<string[]>(KEYS.mutedSenders, []);
}

export function saveMutedSenders(senders: string[]): void {
  writeJson(KEYS.mutedSenders, senders);
}

export function loadPreferences(): AppPreferences {
  const stored = readJson<Partial<AppPreferences>>(KEYS.preferences, {});
  return {
    ...DEFAULT_PREFERENCES,
    ...stored,
    priorityKeywords: Array.isArray(stored.priorityKeywords)
      ? stored.priorityKeywords
      : DEFAULT_PREFERENCES.priorityKeywords,
  };
}

export function savePreferences(prefs: AppPreferences): void {
  writeJson(KEYS.preferences, prefs);
}

export function loadCachedEmails(): EmailMessage[] {
  return readJson<EmailMessage[]>(KEYS.cachedEmails, []);
}

export function saveCachedEmails(emails: EmailMessage[]): void {
  // Strip raw HTML bodies from offline cache to keep localStorage lightweight
  const compact = emails.slice(0, 40).map((e) => ({
    ...e,
    bodyHtml: '',
    bodyText: e.bodyText.slice(0, 3000),
  }));
  writeJson(KEYS.cachedEmails, compact);
}

export function clearAllSummaryCache(): void {
  localStorage.removeItem(KEYS.summaries);
  localStorage.removeItem(KEYS.digest);
  localStorage.removeItem(KEYS.cachedEmails);
}
