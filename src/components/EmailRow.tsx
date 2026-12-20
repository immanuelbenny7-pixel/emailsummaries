import { Bookmark, Calendar, Paperclip, VolumeX } from 'lucide-react';
import type { EmailMessage, EmailSummary } from '../types';
import { formatRelativeTime, getSenderInitials } from '../lib/format';

interface EmailRowProps {
  email: EmailMessage;
  summary?: EmailSummary;
  isSelected: boolean;
  isSaved: boolean;
  isMuted: boolean;
  isSummarizing: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
}

export function EmailRow({
  email,
  summary,
  isSelected,
  isSaved,
  isMuted,
  isSummarizing,
  onSelect,
  onToggleSave,
}: EmailRowProps) {
  const urgencyColor =
    summary?.urgency === 'High'
      ? 'text-red-700 dark:text-red-400 font-semibold'
      : summary?.urgency === 'Low' || summary?.isNoise
        ? 'text-slate-400 dark:text-slate-500'
        : 'text-slate-600 dark:text-slate-400';

  const firstDeadline = summary?.deadlines?.[0];
  const dimmed = Boolean(isMuted || (summary?.isNoise && summary?.urgency === 'Low'));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group w-full text-left px-4 py-3.5 transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800/80 ${
        isSelected
          ? 'bg-blue-50/80 dark:bg-blue-950/35'
          : 'bg-white dark:bg-[#121826] hover:bg-slate-50 dark:hover:bg-slate-800/50'
      } ${dimmed && !isSelected ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-xs font-semibold font-display mt-0.5 ${
            summary?.urgency === 'High'
              ? 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
          }`}
          aria-hidden="true"
        >
          {getSenderInitials(email.senderName)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
              {email.senderName}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {formatRelativeTime(email.timestamp)}
            </span>
          </div>

          <h3
            className={`mt-0.5 text-sm leading-snug line-clamp-2 ${
              email.isUnread
                ? 'font-semibold text-slate-950 dark:text-white'
                : 'font-medium text-slate-800 dark:text-slate-200'
            }`}
          >
            {email.subject}
          </h3>

          {isSummarizing && !summary ? (
            <div className="mt-2 h-3.5 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
              {summary ? summary.tldr : email.snippet}
            </p>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
              {summary ? (
                <>
                  <span className={urgencyColor}>
                    {summary.urgency === 'High'
                      ? 'Urgent'
                      : summary.isNoise
                        ? 'Low priority'
                        : summary.urgency}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{summary.category}</span>
                </>
              ) : (
                <span>Not summarized yet</span>
              )}

              {firstDeadline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 font-medium">
                    <Calendar className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-[160px]">{firstDeadline.displayDate}</span>
                  </span>
                </>
              )}

              {email.attachments.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <Paperclip className="w-3 h-3 shrink-0" />
                    <span className="tabular-nums">{email.attachments.length}</span>
                  </span>
                </>
              )}

              {isMuted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <VolumeX className="w-3 h-3 shrink-0" />
                    <span>Muted</span>
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave();
              }}
              aria-label={isSaved ? 'Remove bookmark' : 'Save email'}
              className="min-h-[36px] min-w-[36px] -my-2 -mr-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Bookmark
                className={`w-4 h-4 ${isSaved ? 'fill-blue-700 text-blue-700 dark:fill-blue-400 dark:text-blue-400' : ''}`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
