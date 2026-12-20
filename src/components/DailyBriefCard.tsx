import { RefreshCw, Square, Volume2 } from 'lucide-react';
import type { DailyDigestBrief } from '../types';

interface DailyBriefCardProps {
  digest: DailyDigestBrief | null;
  isGenerating: boolean;
  isSpeaking: boolean;
  urgentCount: number;
  deadlineCount: number;
  noiseCount: number;
  summarizedCount: number;
  totalCount: number;
  onGenerateDigest: () => void;
  onToggleSpeak: () => void;
  onFilterQuick: (filter: 'urgent' | 'deadlines' | 'noise') => void;
}

export function DailyBriefCard({
  digest,
  isGenerating,
  isSpeaking,
  urgentCount,
  deadlineCount,
  noiseCount,
  summarizedCount,
  totalCount,
  onGenerateDigest,
  onToggleSpeak,
  onFilterQuick,
}: DailyBriefCardProps) {
  return (
    <section className="px-4 py-4 bg-white dark:bg-[#121826] border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
            Daily brief ·{' '}
            <span className="font-mono tabular-nums">
              {summarizedCount}/{totalCount}
            </span>{' '}
            summarized
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-950 dark:text-white leading-snug">
            {digest ? digest.headline : 'Get your quick campus briefing'}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {digest && (
            <button
              type="button"
              onClick={onToggleSpeak}
              aria-label={isSpeaking ? 'Stop audio briefing' : 'Listen to daily briefing'}
              title={isSpeaking ? 'Stop reading' : 'Listen to briefing'}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                isSpeaking
                  ? 'border-blue-700 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:border-blue-500 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onGenerateDigest}
            disabled={isGenerating || summarizedCount === 0}
            aria-label="Refresh daily briefing"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{digest ? 'Update' : 'Brief me'}</span>
          </button>
        </div>
      </div>

      {digest ? (
        <div className="mt-2.5 space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {digest.overview}
          </p>

          {digest.topPriorities.length > 0 && (
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {digest.topPriorities.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-400 shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {digest.scheduleChanges.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Schedule &amp; room updates
              </p>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {digest.scheduleChanges.map((change, idx) => (
                  <li key={idx}>• {change}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {summarizedCount > 0
            ? 'Tap Brief me to combine all summarized notices into a single morning overview you can read or listen to.'
            : 'Summarize your fetched college emails below to build your daily briefing.'}
        </p>
      )}

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onFilterQuick('urgent')}
          className="text-left rounded-xl px-2.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <span className="block font-mono text-lg font-bold tabular-nums text-red-700 dark:text-red-400">
            {urgentCount}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Urgent</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterQuick('deadlines')}
          className="text-left rounded-xl px-2.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <span className="block font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {deadlineCount}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Deadlines</span>
        </button>

        <button
          type="button"
          onClick={() => onFilterQuick('noise')}
          className="text-left rounded-xl px-2.5 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <span className="block font-mono text-lg font-bold tabular-nums text-slate-700 dark:text-slate-300">
            {noiseCount}
          </span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">Noise</span>
        </button>
      </div>
    </section>
  );
}
