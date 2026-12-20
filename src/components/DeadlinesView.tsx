import { useState } from 'react';
import { Calendar, CalendarPlus, Check, Download } from 'lucide-react';
import type { AggregatedDeadline } from '../types';
import { getDeadlineGroup } from '../lib/format';
import { downloadAllDeadlinesIcs, downloadDeadlineIcs } from '../lib/ics';

interface DeadlinesViewProps {
  deadlines: AggregatedDeadline[];
  completedDeadlines: Set<string>;
  onToggleDeadline: (uid: string) => void;
  onOpenEmail: (emailId: string) => void;
}

const GROUP_ORDER: Array<{ key: ReturnType<typeof getDeadlineGroup>; label: string }> = [
  { key: 'overdue', label: 'Past due' },
  { key: 'today', label: 'Due today' },
  { key: 'week', label: 'Next 7 days' },
  { key: 'later', label: 'Upcoming' },
  { key: 'undated', label: 'Date mentioned' },
];

export function DeadlinesView({
  deadlines,
  completedDeadlines,
  onToggleDeadline,
  onOpenEmail,
}: DeadlinesViewProps) {
  const [showCompleted, setShowCompleted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const visible = deadlines.filter((d) => showCompleted || !completedDeadlines.has(d.uid));
  const pendingExportable = deadlines.filter((d) => !completedDeadlines.has(d.uid) && d.isoDate);

  const handleExportAll = () => {
    const count = downloadAllDeadlinesIcs(pendingExportable);
    setToast(
      count > 0
        ? `Downloaded ${count} deadline${count === 1 ? '' : 's'} as campusbrief-deadlines.ics.`
        : 'No upcoming deadlines with exact dates to export.'
    );
    setTimeout(() => setToast(null), 3200);
  };

  const handleExportOne = (deadline: AggregatedDeadline) => {
    const ok = downloadDeadlineIcs(deadline, deadline.emailSubject, deadline.senderName);
    setToast(
      ok
        ? `Saved "${deadline.title}" calendar reminder.`
        : 'Exact date unavailable for calendar export.'
    );
    setTimeout(() => setToast(null), 3000);
  };

  const grouped = GROUP_ORDER.map((group) => ({
    ...group,
    items: visible.filter((d) => getDeadlineGroup(d.isoDate) === group.key),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Deadlines
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Extracted from your summarized college emails.{' '}
            <span className="font-mono tabular-nums">
              {deadlines.filter((d) => !completedDeadlines.has(d.uid)).length}
            </span>{' '}
            remaining.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            {showCompleted ? 'Hide completed' : 'Show completed'}
          </button>

          {pendingExportable.length > 0 && (
            <button
              type="button"
              onClick={handleExportAll}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export all (.ics)</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="mt-4 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-4 py-2.5 text-xs font-medium text-blue-900 dark:text-blue-200">
          {toast}
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="mt-14 text-center py-10">
          <Calendar className="w-9 h-9 mx-auto text-slate-400 dark:text-slate-500 mb-3" />
          <p className="font-display text-base font-semibold text-slate-800 dark:text-slate-200">
            No deadlines to show
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {deadlines.length > 0
              ? 'All tracked deadlines are checked off.'
              : 'Summarize your college emails in Digest to pull out exam dates, assignments, and form deadlines automatically.'}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {grouped.map((group) => (
            <section key={group.key}>
              <h2
                className={`font-display text-xs font-semibold mb-3 flex items-center gap-2 ${
                  group.key === 'overdue'
                    ? 'text-red-700 dark:text-red-400'
                    : group.key === 'today'
                      ? 'text-blue-700 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>{group.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{group.items.length}</span>
              </h2>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121826] overflow-hidden">
                {group.items.map((deadline) => {
                  const done = completedDeadlines.has(deadline.uid);
                  return (
                    <div
                      key={deadline.uid}
                      className="flex items-start gap-3 p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleDeadline(deadline.uid)}
                        aria-label={done ? 'Mark deadline incomplete' : 'Mark deadline complete'}
                        className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          done
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onOpenEmail(deadline.emailId)}
                          className="text-left group cursor-pointer w-full"
                        >
                          <p
                            className={`text-sm font-semibold leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors ${
                              done
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {deadline.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                            {deadline.displayDate}
                            {deadline.location ? ` · ${deadline.location}` : ''}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                            {deadline.category} · {deadline.senderName} · {deadline.emailSubject}
                          </p>
                        </button>
                      </div>

                      {deadline.isoDate && (
                        <button
                          type="button"
                          onClick={() => handleExportOne(deadline)}
                          aria-label={`Download calendar event for ${deadline.title}`}
                          title="Add to Android / Google Calendar"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                        >
                          <CalendarPlus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
