import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Lock, MoreVertical, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle' | 'row';
}

export function PWAInstallButton({ variant = 'subtle' }: PWAInstallButtonProps) {
  const env = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (env.isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (env.isInstallable) {
      await env.install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'row') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white font-medium text-sm transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Add to Home Screen</span>
          </span>
          <Download className="w-4 h-4 shrink-0" />
        </button>
        {showGuide && <InstallGuideModal env={env} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  if (variant === 'primary') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>Add to Phone</span>
        </button>
        {showGuide && <InstallGuideModal env={env} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        <span>Add app</span>
      </button>
      {showGuide && <InstallGuideModal env={env} onClose={() => setShowGuide(false)} />}
    </>
  );
}

type InstallEnv = ReturnType<typeof usePWAInstall>;

function InstallGuideModal({ env, onClose }: { env: InstallEnv; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const displayHost = typeof window !== 'undefined' ? window.location.host : 'your-app-url';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const title = env.isIOS
    ? 'Add to iPhone Home Screen'
    : env.isInIframe || env.isInAppBrowser
      ? 'Open in Chrome to add app'
      : 'Add to Android Home Screen';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Add CampusBrief to your phone"
    >
      <div
        className="animate-sheet-up w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="min-h-[40px] min-w-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {(env.isInIframe || env.isInAppBrowser) && !env.isIOS && (
          <div className="mt-3 rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            {env.isInIframe
              ? 'This page is open inside a preview window, where browser install menus are hidden. Open the link directly in Chrome first.'
              : 'Embedded browsers (like Gmail, WhatsApp, or Instagram) hide the Install option. Copy the link below and open it in Chrome.'}
          </div>
        )}

        {!env.isIOS && !env.isSamsungBrowser && (
          <div className="mt-4">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Where to find the menu (in Chrome&apos;s top bar, outside this website):
            </p>
            <div
              className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2"
              aria-hidden="true"
            >
              <div className="flex-1 min-w-0 flex items-center gap-1.5 rounded-full bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700">
                <Lock className="w-3 h-3 shrink-0" />
                <span className="truncate">{displayHost}</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0 ring-4 ring-blue-200 dark:ring-blue-900/70">
                <MoreVertical className="w-4 h-4" />
              </div>
            </div>
          </div>
        )}

        {env.isIOS ? (
          <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>1. Open this link in <strong>Safari</strong> on your iPhone.</li>
            <li>2. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar (outside the website).</li>
            <li>3. Scroll down and select <strong>Add to Home Screen</strong>.</li>
          </ol>
        ) : env.isInIframe || env.isInAppBrowser ? (
          <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>1. Tap <strong>Copy app link</strong> below.</li>
            <li>2. Open the <strong>Chrome</strong> app on your phone and paste the link in the address bar.</li>
            <li>3. Tap Chrome&apos;s <strong>⋮</strong> menu next to the address bar → <strong>Add to Home screen</strong> / <strong>Install app</strong>.</li>
          </ol>
        ) : env.isSamsungBrowser ? (
          <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>1. Tap the <strong>≡ Menu</strong> button at the bottom-right of Samsung Internet.</li>
            <li>2. Tap <strong>Add page to</strong>.</li>
            <li>3. Choose <strong>Home screen</strong> (or <strong>Apps screen</strong>).</li>
          </ol>
        ) : env.isFirefox ? (
          <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>1. Tap Firefox&apos;s <strong>⋮</strong> menu next to the address bar (outside the website).</li>
            <li>2. Select <strong>Install</strong> or <strong>Add to Home screen</strong>.</li>
          </ol>
        ) : (
          <ol className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <li>1. Look at <strong>Chrome&apos;s own address bar</strong> at the top of your phone screen (not inside the website).</li>
            <li>2. Tap the <strong>⋮</strong> button on the far right next to the URL, as shown above.</li>
            <li>3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          </ol>
        )}

        <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          This adds CampusBrief as a full-screen web app — it does <strong>not</strong> download an <code>.apk</code> file. If you want an actual <code>.apk</code>, paste the copied link into <strong>pwabuilder.com</strong> → Package for Stores → Android.
        </div>

        {appUrl && (
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Link copied' : 'Copy app link'}</span>
            </button>
            {env.isInIframe && (
              <a
                href={appUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open tab</span>
              </a>
            )}
          </div>
        )}

        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Once installed, CampusBrief opens full-screen from your home screen and keeps cached summaries readable offline.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
