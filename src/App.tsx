import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bookmark,
  CalendarClock,
  Inbox,
  Loader2,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type {
  ActiveTab,
  AggregatedDeadline,
  AppPreferences,
  DailyDigestBrief,
  DigestWindow,
  EmailCategory,
  EmailMessage,
  EmailSummary,
} from './types';
import { clearAccessToken, googleSignIn, initAuth, logout } from './lib/auth';
import { AuthExpiredError, fetchGmailMessages } from './lib/gmail';
import {
  clearAllSummaryCache,
  loadCachedEmails,
  loadCompletedActions,
  loadCompletedDeadlines,
  loadDigest,
  loadMutedSenders,
  loadPreferences,
  loadSavedIds,
  loadSummaries,
  saveCachedEmails,
  saveCompletedActions,
  saveCompletedDeadlines,
  saveDigest,
  saveMutedSenders,
  savePreferences,
  saveSavedIds,
  saveSummaries,
} from './lib/storage';
import { SignedOutLanding } from './components/SignedOutLanding';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { DailyBriefCard } from './components/DailyBriefCard';
import { EmailRow } from './components/EmailRow';
import { EmailDetailPane } from './components/EmailDetailPane';
import { DeadlinesView } from './components/DeadlinesView';
import { SavedView } from './components/SavedView';
import { SettingsView } from './components/SettingsView';

type FeedFilter = 'all' | 'urgent' | 'deadlines' | 'noise' | EmailCategory;

const WINDOW_LABELS: Record<DigestWindow, string> = {
  today: 'Today',
  '3d': 'Last 3 days',
  '7d': 'Last 7 days',
  unread: 'Unread',
  all: 'Recent 30',
};

const QUICK_FILTERS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'All mail' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'deadlines', label: 'With deadlines' },
  { id: 'Exam', label: 'Exams' },
  { id: 'Assignment', label: 'Assignments' },
  { id: 'Schedule', label: 'Schedule' },
  { id: 'Placement', label: 'Placement' },
  { id: 'Event', label: 'Events' },
  { id: 'Scholarship', label: 'Scholarships' },
  { id: 'noise', label: 'Filtered noise' },
];

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [emails, setEmails] = useState<EmailMessage[]>(() => loadCachedEmails());
  const [summaries, setSummaries] = useState<Record<string, EmailSummary>>(() => loadSummaries());
  const [digest, setDigest] = useState<DailyDigestBrief | null>(() => loadDigest());
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [completedActions, setCompletedActions] = useState<string[]>(() => loadCompletedActions());
  const [completedDeadlines, setCompletedDeadlines] = useState<string[]>(() => loadCompletedDeadlines());
  const [mutedSenders, setMutedSenders] = useState<string[]>(() => loadMutedSenders());

  const [activeTab, setActiveTab] = useState<ActiveTab>('digest');
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [isFetchingMail, setIsFetchingMail] = useState(false);
  const [mailError, setMailError] = useState<string | null>(null);
  const [summarizingIds, setSummarizingIds] = useState<Set<string>>(new Set());
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [isGeneratingDigest, setIsGeneratingDigest] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const hasAutoFetchedRef = useRef(false);
  const summariesRef = useRef(summaries);
  summariesRef.current = summaries;

  // Apply light/dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preferences.theme === 'dark' ? '#0B0F17' : '#1D4ED8');
    }
  }, [preferences.theme]);

  // Cancel speech on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const savedIdSet = useMemo(() => new Set(savedIds), [savedIds]);
  const completedActionSet = useMemo(() => new Set(completedActions), [completedActions]);
  const completedDeadlineSet = useMemo(() => new Set(completedDeadlines), [completedDeadlines]);
  const mutedSenderSet = useMemo(
    () => new Set(mutedSenders.map((s) => s.toLowerCase())),
    [mutedSenders]
  );

  const handleUpdatePreferences = useCallback((next: AppPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setPreferences((prev) => {
      const next: AppPreferences = { ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' };
      savePreferences(next);
      return next;
    });
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Gmail session expired. Please sign in again to sync new emails.');
  }, []);

  const summarizeBatch = useCallback(
    async (targetEmails: EmailMessage[], keywords: string[]) => {
      if (targetEmails.length === 0) return;
      setSummaryError(null);

      const chunkSize = 8;
      for (let i = 0; i < targetEmails.length; i += chunkSize) {
        const chunk = targetEmails.slice(i, i + chunkSize);
        const ids = chunk.map((e) => e.id);
        setSummarizingIds((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.add(id));
          return next;
        });

        try {
          const res = await fetch('/api/summarize/batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              todayDate: new Date().toISOString().slice(0, 10),
              priorityKeywords: keywords,
              emails: chunk.map((e) => ({
                id: e.id,
                subject: e.subject,
                from: e.from,
                date: e.date,
                bodyText: e.bodyText,
                attachments: e.attachments.map((a) => ({ filename: a.filename, size: a.size })),
              })),
            }),
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || 'Could not summarize emails.');
          }

          const incoming: EmailSummary[] = Array.isArray(data?.summaries) ? data.summaries : [];
          if (incoming.length > 0) {
            setSummaries((prev) => {
              const next = { ...prev };
              for (const s of incoming) {
                next[s.id] = s;
              }
              saveSummaries(next);
              return next;
            });
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Summarization failed.';
          setSummaryError(message);
          setSummarizingIds((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => next.delete(id));
            return next;
          });
          break;
        } finally {
          setSummarizingIds((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => next.delete(id));
            return next;
          });
        }
      }
    },
    []
  );

  const syncMailbox = useCallback(
    async (
      activeToken: string,
      windowOverride?: DigestWindow,
      filterOverride?: string,
      autoSummarizeFirst = true
    ) => {
      const targetWindow = windowOverride ?? preferences.digestWindow;
      const targetFilter = filterOverride ?? preferences.gmailQueryFilter;

      setIsFetchingMail(true);
      setMailError(null);
      setSummaryError(null);

      try {
        const fetched = await fetchGmailMessages(activeToken, targetWindow, targetFilter, 30);
        setEmails(fetched);
        saveCachedEmails(fetched);

        if (fetched.length > 0 && !selectedEmailId) {
          setSelectedEmailId(fetched[0].id);
        }

        if (autoSummarizeFirst && fetched.length > 0) {
          const unsummarized = fetched.filter((e) => !summariesRef.current[e.id]).slice(0, 8);
          if (unsummarized.length > 0) {
            void summarizeBatch(unsummarized, preferences.priorityKeywords);
          }
        }
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          handleAuthExpired();
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to fetch emails from Gmail.';
        setMailError(message);
      } finally {
        setIsFetchingMail(false);
      }
    },
    [
      preferences.digestWindow,
      preferences.gmailQueryFilter,
      preferences.priorityKeywords,
      selectedEmailId,
      summarizeBatch,
      handleAuthExpired,
    ]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!needsAuth && token && !hasAutoFetchedRef.current) {
      hasAutoFetchedRef.current = true;
      void syncMailbox(token);
    }
  }, [needsAuth, token, syncMailbox]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        hasAutoFetchedRef.current = true;
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        void syncMailbox(result.accessToken);
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    hasAutoFetchedRef.current = false;
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setSelectedEmailId(null);
    setMobileDetailOpen(false);
  };

  const handleToggleSave = (emailId: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(emailId) ? prev.filter((id) => id !== emailId) : [emailId, ...prev];
      saveSavedIds(next);
      return next;
    });
  };

  const handleToggleAction = (key: string) => {
    setCompletedActions((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      saveCompletedActions(next);
      return next;
    });
  };

  const handleToggleDeadline = (uid: string) => {
    setCompletedDeadlines((prev) => {
      const next = prev.includes(uid) ? prev.filter((k) => k !== uid) : [...prev, uid];
      saveCompletedDeadlines(next);
      return next;
    });
  };

  const handleToggleMuteSender = (senderEmail: string) => {
    const clean = senderEmail.trim().toLowerCase();
    if (!clean) return;
    setMutedSenders((prev) => {
      const next = prev.includes(clean) ? prev.filter((s) => s !== clean) : [...prev, clean];
      saveMutedSenders(next);
      return next;
    });
  };

  const handleClearCache = () => {
    clearAllSummaryCache();
    setSummaries({});
    setDigest(null);
    setSummaryError(null);
    if (token) {
      void syncMailbox(token, undefined, undefined, false);
    }
  };

  const handleSummarizeRemaining = () => {
    const pending = emails.filter((e) => !summaries[e.id]);
    if (pending.length > 0) {
      void summarizeBatch(pending.slice(0, 16), preferences.priorityKeywords);
    }
  };

  const handleGenerateDigest = async () => {
    const items = emails
      .map((e) => {
        const s = summaries[e.id];
        if (!s) return null;
        return {
          subject: e.subject,
          senderName: e.senderName,
          category: s.category,
          urgency: s.urgency,
          isNoise: s.isNoise,
          tldr: s.tldr,
          deadlines: s.deadlines,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (items.length === 0) return;

    setIsGeneratingDigest(true);
    setSummaryError(null);
    try {
      const res = await fetch('/api/summarize/digest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          windowLabel: WINDOW_LABELS[preferences.digestWindow],
          items,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not generate daily briefing.');
      }
      if (data?.digest) {
        const full: DailyDigestBrief = {
          ...data.digest,
          dateWindow: preferences.digestWindow,
        };
        setDigest(full);
        saveDigest(full);
      }
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Could not build briefing.');
    } finally {
      setIsGeneratingDigest(false);
    }
  };

  const speakText = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  const handleToggleSpeakDigest = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    if (!digest) return;
    const text = [
      digest.headline,
      digest.overview,
      digest.topPriorities.length > 0 ? `Top priorities: ${digest.topPriorities.join('. ')}` : '',
      digest.scheduleChanges.length > 0 ? `Schedule updates: ${digest.scheduleChanges.join('. ')}` : '',
    ]
      .filter(Boolean)
      .join('. ');
    speakText(text);
  };

  const unsummarizedCount = useMemo(
    () => emails.filter((e) => !summaries[e.id]).length,
    [emails, summaries]
  );

  const urgentCount = useMemo(
    () => emails.filter((e) => summaries[e.id]?.urgency === 'High').length,
    [emails, summaries]
  );

  const noiseCount = useMemo(
    () =>
      emails.filter(
        (e) =>
          summaries[e.id]?.isNoise || mutedSenderSet.has(e.senderEmail.toLowerCase())
      ).length,
    [emails, summaries, mutedSenderSet]
  );

  const aggregatedDeadlines = useMemo<AggregatedDeadline[]>(() => {
    const list: AggregatedDeadline[] = [];
    for (const email of emails) {
      const s = summaries[email.id];
      if (!s || !Array.isArray(s.deadlines)) continue;
      s.deadlines.forEach((d, idx) => {
        list.push({
          ...d,
          uid: `${email.id}::deadline::${idx}`,
          emailId: email.id,
          emailSubject: email.subject,
          senderName: email.senderName,
          category: s.category,
          urgency: s.urgency,
        });
      });
    }
    return list.sort((a, b) => {
      if (a.isoDate && b.isoDate) return a.isoDate.localeCompare(b.isoDate);
      if (a.isoDate) return -1;
      if (b.isoDate) return 1;
      return 0;
    });
  }, [emails, summaries]);

  const pendingDeadlineCount = useMemo(
    () => aggregatedDeadlines.filter((d) => !completedDeadlineSet.has(d.uid)).length,
    [aggregatedDeadlines, completedDeadlineSet]
  );

  const filteredEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return emails.filter((email) => {
      const s = summaries[email.id];
      const isMuted = mutedSenderSet.has(email.senderEmail.toLowerCase());

      if (q) {
        const haystack = [
          email.subject,
          email.senderName,
          email.senderEmail,
          s?.tldr ?? '',
          s?.summary ?? '',
          s?.category ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (feedFilter === 'noise') {
        return Boolean(s?.isNoise || isMuted);
      }
      if (feedFilter === 'urgent') {
        return s?.urgency === 'High';
      }
      if (feedFilter === 'deadlines') {
        return Boolean(s && s.deadlines.length > 0);
      }
      if (feedFilter === 'all') {
        if (preferences.hideNoiseByDefault && !q && (s?.isNoise || isMuted)) {
          return false;
        }
        return true;
      }
      return s?.category === feedFilter;
    });
  }, [emails, summaries, searchQuery, feedFilter, mutedSenderSet, preferences.hideNoiseByDefault]);

  const savedEmails = useMemo(
    () => emails.filter((e) => savedIdSet.has(e.id)),
    [emails, savedIdSet]
  );

  const selectedEmail = useMemo(
    () => emails.find((e) => e.id === selectedEmailId) ?? null,
    [emails, selectedEmailId]
  );

  const openEmail = (email: EmailMessage) => {
    setSelectedEmailId(email.id);
    setMobileDetailOpen(true);
    setActiveTab('digest');
  };

  const handleOpenEmailById = (emailId: string) => {
    setSelectedEmailId(emailId);
    setActiveTab('digest');
    setMobileDetailOpen(true);
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0F17] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-700 dark:text-blue-400" />
          <span>Loading CampusBrief…</span>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        theme={preferences.theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  const navItems: Array<{ id: ActiveTab; label: string; icon: typeof Inbox; count?: number }> = [
    { id: 'digest', label: 'Digest', icon: Inbox },
    { id: 'deadlines', label: 'Deadlines', icon: CalendarClock, count: pendingDeadlineCount || undefined },
    { id: 'saved', label: 'Saved', icon: Bookmark, count: savedIds.length || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] h-screen sticky top-0">
        <div className="px-5 h-16 flex items-center border-b border-slate-100 dark:border-slate-800/80">
          <span className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
            CampusBrief
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
          <PWAInstallButton variant="row" />
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {preferences.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top App Bar (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between gap-3 bg-white/95 dark:bg-[#0F1522]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0">
            CampusBrief
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="subtle" />
            <button
              type="button"
              onClick={() => token && void syncMailbox(token)}
              disabled={isFetchingMail || !token}
              aria-label="Refresh college mail"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isFetchingMail ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <OfflineBanner />

        <main className="flex-1 min-w-0">
          {activeTab === 'digest' && (
            <div className="lg:grid lg:grid-cols-12 lg:h-screen lg:overflow-hidden">
              {/* Feed column */}
              <div className="lg:col-span-5 xl:col-span-5 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col lg:h-screen bg-[#F7F8FA] dark:bg-[#0B0F17]">
                {/* Desktop Feed Toolbar */}
                <div className="shrink-0 bg-white dark:bg-[#121826] border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl overflow-x-auto max-w-full">
                      {(['today', '3d', '7d', 'unread'] as DigestWindow[]).map((win) => (
                        <button
                          key={win}
                          type="button"
                          onClick={() => {
                            handleUpdatePreferences({ ...preferences, digestWindow: win });
                            if (token) void syncMailbox(token, win);
                          }}
                          className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            preferences.digestWindow === win
                              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {win === '3d' ? '3 days' : win === '7d' ? '7 days' : win === 'today' ? 'Today' : 'Unread'}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => token && void syncMailbox(token)}
                      disabled={isFetchingMail || !token}
                      aria-label="Sync Gmail inbox"
                      className="hidden lg:inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-4 h-4 ${isFetchingMail ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search notices, courses, senders…"
                      className="w-full min-h-[40px] pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1">
                    {QUICK_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFeedFilter(f.id)}
                        className={`min-h-[32px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          feedFilter === f.id
                            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                            : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scrollable Briefing + Feed */}
                <div className="flex-1 overflow-y-auto pb-20 lg:pb-0">
                  <DailyBriefCard
                    digest={digest}
                    isGenerating={isGeneratingDigest}
                    isSpeaking={isSpeaking}
                    urgentCount={urgentCount}
                    deadlineCount={pendingDeadlineCount}
                    noiseCount={noiseCount}
                    summarizedCount={emails.length - unsummarizedCount}
                    totalCount={emails.length}
                    onGenerateDigest={handleGenerateDigest}
                    onToggleSpeak={handleToggleSpeakDigest}
                    onFilterQuick={(quick) => setFeedFilter((prev) => (prev === quick ? 'all' : quick))}
                  />

                  {(mailError || summaryError) && (
                    <div className="m-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-4 py-3 text-xs text-red-800 dark:text-red-200 flex items-start justify-between gap-3">
                      <span>{mailError || summaryError}</span>
                      {mailError && token && (
                        <button
                          type="button"
                          onClick={() => void syncMailbox(token)}
                          className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  )}

                  {unsummarizedCount > 0 && summarizingIds.size === 0 && (
                    <div className="px-4 py-2.5 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/60 flex items-center justify-between gap-3">
                      <span className="text-xs text-blue-900 dark:text-blue-200">
                        <span className="font-mono font-semibold tabular-nums">{unsummarizedCount}</span>{' '}
                        email{unsummarizedCount === 1 ? '' : 's'} not summarized yet.
                      </span>
                      <button
                        type="button"
                        onClick={handleSummarizeRemaining}
                        className="min-h-[34px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Summarize</span>
                      </button>
                    </div>
                  )}

                  {summarizingIds.size > 0 && (
                    <div className="px-4 py-2.5 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/60 flex items-center gap-2 text-xs text-blue-900 dark:text-blue-200">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>
                        Summarizing <span className="font-mono tabular-nums">{summarizingIds.size}</span> college email{summarizingIds.size === 1 ? '' : 's'}…
                      </span>
                    </div>
                  )}

                  {isFetchingMail && emails.length === 0 ? (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <div key={n} className="p-4 bg-white dark:bg-[#121826] space-y-2.5 animate-pulse">
                          <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                          <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                          <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                        </div>
                      ))}
                    </div>
                  ) : filteredEmails.length === 0 ? (
                    <div className="px-6 py-14 text-center">
                      <Inbox className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500 mb-3" />
                      <p className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {emails.length === 0
                          ? `No emails found for ${WINDOW_LABELS[preferences.digestWindow].toLowerCase()}`
                          : 'No emails match this filter'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                        {emails.length === 0
                          ? 'Try expanding the date window or clearing your optional Gmail filter in Settings.'
                          : 'Switch to All mail or clear your search query to see every fetched notice.'}
                      </p>
                      {emails.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setFeedFilter('all');
                            setSearchQuery('');
                          }}
                          className="mt-4 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                        >
                          Show all mail
                        </button>
                      )}
                    </div>
                  ) : (
                    <div>
                      {filteredEmails.map((email) => (
                        <EmailRow
                          key={email.id}
                          email={email}
                          summary={summaries[email.id]}
                          isSelected={selectedEmailId === email.id}
                          isSaved={savedIdSet.has(email.id)}
                          isMuted={mutedSenderSet.has(email.senderEmail.toLowerCase())}
                          isSummarizing={summarizingIds.has(email.id)}
                          onSelect={() => openEmail(email)}
                          onToggleSave={() => handleToggleSave(email.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Desktop Right Reading Pane */}
              <div className="hidden lg:block lg:col-span-7 xl:col-span-7 lg:h-screen lg:overflow-hidden bg-white dark:bg-[#121826]">
                <EmailDetailPane
                  email={selectedEmail}
                  summary={selectedEmail ? summaries[selectedEmail.id] : undefined}
                  isSaved={selectedEmail ? savedIdSet.has(selectedEmail.id) : false}
                  isMuted={
                    selectedEmail
                      ? mutedSenderSet.has(selectedEmail.senderEmail.toLowerCase())
                      : false
                  }
                  isSummarizing={selectedEmail ? summarizingIds.has(selectedEmail.id) : false}
                  completedActions={completedActionSet}
                  onToggleSave={() => selectedEmail && handleToggleSave(selectedEmail.id)}
                  onToggleMuteSender={() =>
                    selectedEmail && handleToggleMuteSender(selectedEmail.senderEmail)
                  }
                  onToggleAction={handleToggleAction}
                  onSummarizeOne={(e) => void summarizeBatch([e], preferences.priorityKeywords)}
                  onSpeakText={speakText}
                />
              </div>
            </div>
          )}

          {activeTab === 'deadlines' && (
            <DeadlinesView
              deadlines={aggregatedDeadlines}
              completedDeadlines={completedDeadlineSet}
              onToggleDeadline={handleToggleDeadline}
              onOpenEmail={handleOpenEmailById}
            />
          )}

          {activeTab === 'saved' && (
            <SavedView
              savedEmails={savedEmails}
              summaries={summaries}
              savedIds={savedIdSet}
              mutedSenders={mutedSenders}
              selectedEmailId={selectedEmailId}
              summarizingIds={summarizingIds}
              onSelectEmail={openEmail}
              onToggleSave={handleToggleSave}
              onUnmuteSender={handleToggleMuteSender}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={user}
              preferences={preferences}
              cachedSummaryCount={Object.keys(summaries).length}
              onUpdatePreferences={handleUpdatePreferences}
              onClearCache={handleClearCache}
              onSignOut={handleSignOut}
            />
          )}
        </main>

        {/* Mobile Full-Height Email Detail Sheet */}
        {mobileDetailOpen && selectedEmail && (
          <div className="lg:hidden fixed inset-0 z-50 bg-white dark:bg-[#121826] animate-sheet-up flex flex-col">
            <EmailDetailPane
              email={selectedEmail}
              summary={summaries[selectedEmail.id]}
              isSaved={savedIdSet.has(selectedEmail.id)}
              isMuted={mutedSenderSet.has(selectedEmail.senderEmail.toLowerCase())}
              isSummarizing={summarizingIds.has(selectedEmail.id)}
              completedActions={completedActionSet}
              onClose={() => setMobileDetailOpen(false)}
              onToggleSave={() => handleToggleSave(selectedEmail.id)}
              onToggleMuteSender={() => handleToggleMuteSender(selectedEmail.senderEmail)}
              onToggleAction={handleToggleAction}
              onSummarizeOne={(e) => void summarizeBatch([e], preferences.priorityKeywords)}
              onSpeakText={speakText}
            />
          </div>
        )}

        {/* Fixed Mobile Bottom Navigation Bar (64px) */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0F1522]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-4 items-center"
          aria-label="Bottom navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileDetailOpen(false);
                  setActiveTab(item.id);
                }}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium tracking-tight leading-none mt-0.5">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
