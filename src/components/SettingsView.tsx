import { useState } from 'react';
import type { User } from 'firebase/auth';
import { LogOut, Moon, Plus, Sun, Trash2, X } from 'lucide-react';
import type { AppPreferences, DigestWindow } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: User | null;
  preferences: AppPreferences;
  cachedSummaryCount: number;
  onUpdatePreferences: (next: AppPreferences) => void;
  onClearCache: () => void;
  onSignOut: () => void;
}

const WINDOWS: Array<{ id: DigestWindow; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '3d', label: '3 days' },
  { id: '7d', label: '7 days' },
  { id: 'unread', label: 'Unread' },
  { id: 'all', label: 'Recent 30' },
];

export function SettingsView({
  user,
  preferences,
  cachedSummaryCount,
  onUpdatePreferences,
  onClearCache,
  onSignOut,
}: SettingsViewProps) {
  const [keywordInput, setKeywordInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const addKeyword = () => {
    const clean = keywordInput.trim().toLowerCase();
    if (!clean || preferences.priorityKeywords.includes(clean)) {
      setKeywordInput('');
      return;
    }
    onUpdatePreferences({
      ...preferences,
      priorityKeywords: [...preferences.priorityKeywords, clean],
    });
    setKeywordInput('');
  };

  const removeKeyword = (word: string) => {
    onUpdatePreferences({
      ...preferences,
      priorityKeywords: preferences.priorityKeywords.filter((k) => k !== word),
    });
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-8">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize how CampusBrief reads and prioritizes your college mail.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user?.displayName || 'Connected account'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user?.email || 'Gmail connected'} · Read-only access
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Inbox window &amp; filtering
        </h2>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Default mail fetch window
            </label>
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-fit">
              {WINDOWS.map((win) => (
                <button
                  key={win.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, digestWindow: win.id })}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    preferences.digestWindow === win.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {win.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="gmail-query-filter"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Optional Gmail filter (e.g. from:college.edu or label:College)
            </label>
            <input
              id="gmail-query-filter"
              type="text"
              value={preferences.gmailQueryFilter}
              onChange={(e) => onUpdatePreferences({ ...preferences, gmailQueryFilter: e.target.value })}
              placeholder="Leave blank to fetch all inbox mail"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Hide low-priority newsletters by default
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You can still switch to All mail anytime in the Digest tab.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.hideNoiseByDefault}
              onClick={() =>
                onUpdatePreferences({
                  ...preferences,
                  hideNoiseByDefault: !preferences.hideNoiseByDefault,
                })
              }
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                preferences.hideNoiseByDefault ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                  preferences.hideNoiseByDefault ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Course &amp; priority keywords
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Emails matching these terms get flagged as higher priority during summarization.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-5 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addKeyword();
                }
              }}
              placeholder="Add course code or word (e.g. CS301, hostel)"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={addKeyword}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-white cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {preferences.priorityKeywords.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => removeKeyword(word)}
                aria-label={`Remove keyword ${word}`}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <span>{word}</span>
                <X className="w-3 h-3 text-slate-500" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark mode.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                ...preferences,
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {preferences.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{preferences.theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <PWAInstallButton variant="row" />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Local summary cache
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono tabular-nums">{cachedSummaryCount}</span> summarized emails stored offline on this device.
            </p>
          </div>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={cachedSummaryCount === 0}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear cache</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearCache();
                  setConfirmClear(false);
                }}
                className="min-h-[38px] px-3 rounded-lg bg-red-700 hover:bg-red-800 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm clear
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
