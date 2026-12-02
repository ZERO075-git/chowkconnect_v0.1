import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon, Sun, Volume2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export const SettingsPage = () => {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const [voiceEnabled, setVoiceEnabled] = useState(
    () => window.localStorage.getItem('cc_voice') !== 'off'
  );

  const toggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    window.localStorage.setItem('cc_voice', next ? 'on' : 'off');
    toast.info(next ? 'Voice prompts enabled' : 'Voice prompts disabled');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="card space-y-6 p-6 sm:p-8">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {t('nav.settings')}
        </h1>

        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            {theme === 'dark' ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-brand-700" />
            )}
            <div>
              <h2 className="font-bold">Appearance</h2>
              <p className="text-xs text-slate-500">Persistent light or dark mode</p>
            </div>
          </div>
          <button type="button" onClick={toggleTheme} className="btn-secondary px-4 py-2 text-xs">
            {theme === 'dark' ? t('nav.lightMode') : t('nav.darkMode')}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Volume2 className="h-5 w-5 text-brand-700" />
            <div>
              <h2 className="font-bold">Voice Prompts</h2>
              <p className="text-xs text-slate-500">Spoken instructions in English</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleVoice}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              voiceEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {voiceEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </div>
    </div>
  );
};
