import { useState } from 'react';
import { CalendarPlus, Filter, Mail, Moon, ShieldCheck, Sun, Volume2 } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const HERO_IMAGE = '/src/assets/images/campus_mail_hero_1797750652545.jpg';

const FEATURES = [
  {
    icon: Mail,
    title: 'Daily Campus Brief',
    description: 'Turns dozens of long college circulars and professor notices into a quick morning summary.',
  },
  {
    icon: CalendarPlus,
    title: 'Deadline Extraction',
    description: 'Pulls exam dates, submission windows, and room changes with one-tap calendar downloads.',
  },
  {
    icon: Filter,
    title: 'Noise Filtering',
    description: 'Separates urgent academic mail from bulk club promos and lets you mute noisy lists locally.',
  },
  {
    icon: Volume2,
    title: 'Audio Readout',
    description: 'Listen to your daily digest hands-free on your walk or commute to class.',
  },
];

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
  theme,
  onToggleTheme,
}: SignedOutLandingProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            CampusBrief
          </span>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <PWAInstallButton variant="subtle" />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400 tracking-tight mb-3">
              Read-only Gmail companion · Installable Android app
            </p>

            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.1] [text-wrap:balance]">
              Every college email, distilled into what matters today.
            </h1>

            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Connect your Gmail inbox with read-only permission. CampusBrief summarizes long notices, highlights exams and assignment deadlines, filters out promo clutter, and works offline on your phone — with zero reply bloat.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting Gmail…' : 'Sign in with Google'}
                  </span>
                </div>
              </button>

              <PWAInstallButton variant="primary" />
            </div>

            {notice && (
              <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                {notice}
              </div>
            )}

            <div className="mt-6 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
              <span>
                Requests read-only Gmail access only. CampusBrief never sends replies, edits labels, or deletes your messages.
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
              {!imageError ? (
                <img
                  src={HERO_IMAGE}
                  alt="Android smartphone beside an open study notebook on a sunlit university desk"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-blue-50 dark:from-slate-900 dark:to-slate-800">
                  <Mail className="w-10 h-10 text-blue-700 dark:text-blue-400 mb-3" />
                  <p className="font-display text-lg font-semibold text-slate-800 dark:text-slate-100">
                    CampusBrief
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Calm morning summaries for college mail
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <section className="mt-14 pt-10 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title}>
                <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400 mb-3" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {feature.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
