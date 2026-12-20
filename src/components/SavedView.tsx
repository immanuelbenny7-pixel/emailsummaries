import { Bookmark, Volume2, VolumeX } from 'lucide-react';
import type { EmailMessage, EmailSummary } from '../types';
import { EmailRow } from './EmailRow';

interface SavedViewProps {
  savedEmails: EmailMessage[];
  summaries: Record<string, EmailSummary>;
  savedIds: Set<string>;
  mutedSenders: string[];
  selectedEmailId: string | null;
  summarizingIds: Set<string>;
  onSelectEmail: (email: EmailMessage) => void;
  onToggleSave: (emailId: string) => void;
  onUnmuteSender: (senderEmail: string) => void;
}

export function SavedView({
  savedEmails,
  summaries,
  savedIds,
  mutedSenders,
  selectedEmailId,
  summarizingIds,
  onSelectEmail,
  onToggleSave,
  onUnmuteSender,
}: SavedViewProps) {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-10">
      <section>
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Saved notices
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Keep hall tickets, syllabus updates, and important circulars close for quick reference.
          </p>
        </div>

        {savedEmails.length === 0 ? (
          <div className="py-12 text-center">
            <Bookmark className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500 mb-3" />
            <p className="font-display text-base font-semibold text-slate-800 dark:text-slate-200">
              No saved emails yet
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Tap the bookmark icon on any college notice to pin it here, even offline.
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
            {savedEmails.map((email) => (
              <EmailRow
                key={email.id}
                email={email}
                summary={summaries[email.id]}
                isSelected={selectedEmailId === email.id}
                isSaved={savedIds.has(email.id)}
                isMuted={mutedSenders.includes(email.senderEmail.toLowerCase())}
                isSummarizing={summarizingIds.has(email.id)}
                onSelect={() => onSelectEmail(email)}
                onToggleSave={() => onToggleSave(email.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Muted senders
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Muted mailing lists stay hidden from your main feed locally without modifying Gmail.
          </p>
        </div>

        {mutedSenders.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <VolumeX className="w-4 h-4 shrink-0" />
            <span>No senders muted. Open any noisy email and tap Mute sender.</span>
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
            {mutedSenders.map((sender) => (
              <div key={sender} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm text-slate-700 dark:text-slate-300 truncate">{sender}</span>
                <button
                  type="button"
                  onClick={() => onUnmuteSender(sender)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Unmute</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
