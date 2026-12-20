import { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CalendarPlus,
  Check,
  ExternalLink,
  FileText,
  Mail,
  Paperclip,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { EmailMessage, EmailSummary } from '../types';
import { formatBytes } from '../lib/format';
import { downloadDeadlineIcs } from '../lib/ics';

interface EmailDetailPaneProps {
  email: EmailMessage | null;
  summary?: EmailSummary;
  isSaved: boolean;
  isMuted: boolean;
  isSummarizing: boolean;
  completedActions: Set<string>;
  onClose?: () => void;
  onToggleSave: () => void;
  onToggleMuteSender: () => void;
  onToggleAction: (actionKey: string) => void;
  onSummarizeOne: (email: EmailMessage) => void;
  onSpeakText?: (text: string) => void;
}

export function EmailDetailPane({
  email,
  summary,
  isSaved,
  isMuted,
  isSummarizing,
  completedActions,
  onClose,
  onToggleSave,
  onToggleMuteSender,
  onToggleAction,
  onSummarizeOne,
  onSpeakText,
}: EmailDetailPaneProps) {
  const [viewMode, setViewMode] = useState<'summary' | 'original'>('summary');
  const [calendarToast, setCalendarToast] = useState<string | null>(null);

  if (!email) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center text-slate-500 dark:text-slate-400">
        <Mail className="w-8 h-8 mb-3 opacity-50" />
        <p className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
          Select an email to read its brief
        </p>
        <p className="mt-1 text-xs max-w-xs leading-relaxed">
          Tap any college message to view key takeaways, required actions, and extracted deadlines.
        </p>
      </div>
    );
  }

  const formattedDate = new Date(email.timestamp).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const handleAddDeadline = (idx: number) => {
    const deadline = summary?.deadlines?.[idx];
    if (!deadline) return;
    const ok = downloadDeadlineIcs(deadline, email.subject, email.senderName);
    setCalendarToast(
      ok
        ? `Calendar file downloaded for "${deadline.title}".`
        : 'This deadline has no exact calendar date to export.'
    );
    setTimeout(() => setCalendarToast(null), 3200);
  };

  const sandboxedHtml = email.bodyHtml
    ? `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.55;color:#1e293b;margin:16px;word-break:break-word;}img{max-width:100%;height:auto;}table{max-width:100%;}a{color:#1d4ed8;}</style></head><body>${email.bodyHtml}</body></html>`
    : '';

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#121826]">
      <div className="shrink-0 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        {onClose && <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-3 lg:hidden" />}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-200">{email.senderName}</span>
              {email.senderEmail && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{email.senderEmail}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] tabular-nums">{formattedDate}</span>
            </div>

            <h2 className="mt-1.5 font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug">
              {email.subject}
            </h2>

            {summary && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span
                  className={
                    summary.urgency === 'High'
                      ? 'text-red-700 dark:text-red-400 font-semibold'
                      : summary.isNoise
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-blue-700 dark:text-blue-400 font-medium'
                  }
                >
                  {summary.urgency === 'High'
                    ? 'Urgent priority'
                    : summary.isNoise
                      ? 'Filtered noise'
                      : `${summary.urgency} priority`}
                </span>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                <span className="text-slate-600 dark:text-slate-300">{summary.category}</span>
                {summary.urgencyReason && (
                  <>
                    <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{summary.urgencyReason}</span>
                  </>
                )}
              </div>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close email detail"
              className="min-h-[44px] min-w-[44px] -mt-1 -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90">
            <button
              type="button"
              onClick={() => setViewMode('summary')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'summary'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Summary
            </button>
            <button
              type="button"
              onClick={() => setViewMode('original')}
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'original'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Original Mail
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {summary && onSpeakText && (
              <button
                type="button"
                onClick={() =>
                  onSpeakText(
                    `${email.subject}. ${summary.summary} ${
                      summary.deadlines.length > 0
                        ? `Deadlines: ${summary.deadlines.map((d) => `${d.title}, ${d.displayDate}`).join('. ')}`
                        : ''
                    }`
                  )
                }
                aria-label="Read summary aloud"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Listen to summary"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleSave}
              aria-label={isSaved ? 'Remove from saved' : 'Save email'}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bookmark
                className={`w-4 h-4 ${isSaved ? 'fill-blue-700 text-blue-700 dark:fill-blue-400 dark:text-blue-400' : ''}`}
              />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMuteSender}
              aria-label={isMuted ? 'Unmute sender' : 'Mute noisy sender'}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              title="Locally hides future emails from this sender"
            >
              <VolumeX className={`w-4 h-4 ${isMuted ? 'text-amber-600 dark:text-amber-400' : ''}`} />
              <span>{isMuted ? 'Unmute' : 'Mute sender'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-20 lg:pb-8">
        {calendarToast && (
          <div className="rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-4 py-2.5 text-xs font-medium text-blue-900 dark:text-blue-200">
            {calendarToast}
          </div>
        )}

        {viewMode === 'summary' ? (
          <>
            {!summary ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-6 text-center">
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  This email hasn&apos;t been summarized yet
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
                  Generate a concise summary with extracted deadlines, required actions, and key details.
                </p>
                <button
                  type="button"
                  onClick={() => onSummarizeOne(email)}
                  disabled={isSummarizing}
                  className="mt-4 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isSummarizing ? 'animate-spin' : ''}`} />
                  <span>{isSummarizing ? 'Summarizing…' : 'Summarize email'}</span>
                </button>
              </div>
            ) : (
              <>
                <section>
                  <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    Executive summary
                  </h3>
                  <p className="text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed">
                    {summary.summary}
                  </p>
                </section>

                {summary.keyPoints.length > 0 && (
                  <section className="pt-5 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                      Key points
                    </h3>
                    <ul className="space-y-2.5">
                      {summary.keyPoints.map((point, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" aria-hidden="true" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {summary.actionItems.length > 0 && (
                  <section className="pt-5 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                      Action checklist (no reply needed)
                    </h3>
                    <div className="space-y-2">
                      {summary.actionItems.map((item, idx) => {
                        const key = `${email.id}::action::${idx}`;
                        const done = completedActions.has(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => onToggleAction(key)}
                            className="w-full min-h-[44px] flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors cursor-pointer"
                          >
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                done
                                  ? 'bg-blue-700 border-blue-700 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {done && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <span
                                className={`block text-sm leading-snug ${
                                  done
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {item.text}
                              </span>
                              {item.dueDate && (
                                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                  Due: {item.dueDate}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {summary.deadlines.length > 0 && (
                  <section className="pt-5 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                      Extracted dates &amp; deadlines
                    </h3>
                    <div className="space-y-2.5">
                      {summary.deadlines.map((deadline, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {deadline.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                              {deadline.displayDate}
                              {deadline.location ? ` · ${deadline.location}` : ''}
                            </p>
                          </div>
                          {deadline.isoDate && (
                            <button
                              type="button"
                              onClick={() => handleAddDeadline(idx)}
                              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <CalendarPlus className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                              <span>Add to Calendar</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {summary.links.length > 0 && (
                  <section className="pt-5 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">
                      Links mentioned
                    </h3>
                    <div className="space-y-2">
                      {summary.links.map((link, i) => (
                        <a
                          key={i}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-800 text-sm text-blue-700 dark:text-blue-400 font-medium transition-colors"
                        >
                          <span className="truncate">{link.label}</span>
                          <ExternalLink className="w-4 h-4 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </section>
                )}

                <div className="pt-2 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                  <span>Summarized from Gmail · read-only</span>
                  <button
                    type="button"
                    onClick={() => onSummarizeOne(email)}
                    disabled={isSummarizing}
                    className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSummarizing ? 'animate-spin' : ''}`} />
                    <span>Re-summarize</span>
                  </button>
                </div>
              </>
            )}

            {email.attachments.length > 0 && (
              <section className="pt-5 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-display text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Attachments ({email.attachments.length})</span>
                </h3>
                <div className="space-y-2">
                  {email.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800"
                    >
                      <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <FileText className="w-4 h-4 shrink-0 text-slate-500" />
                        <span className="truncate">{att.filename}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                        {formatBytes(att.size)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div>
            {sandboxedHtml ? (
              <iframe
                title={`Original message: ${email.subject}`}
                sandbox=""
                srcDoc={sandboxedHtml}
                className="w-full min-h-[460px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
              />
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {email.bodyText || 'No message body available.'}
              </pre>
            )}
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Rendered safely in read-only mode with scripts disabled.</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
