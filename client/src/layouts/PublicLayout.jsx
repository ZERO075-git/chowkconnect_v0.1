import { HardHat } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';
import { InstallPwaBanner } from '../components/InstallPwaBanner';
import { Navbar } from '../components/Navbar';
import { OfflineBanner } from '../hooks/useOnlineStatus';

export const PublicLayout = () => {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col">
      <OfflineBanner />
      <InstallPwaBanner />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-neutral-800 bg-[#141414] py-10 text-sm text-neutral-400">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FFCA20] px-3 py-1 text-xs font-extrabold text-[#141414]">
              <HardHat className="h-4 w-4" />
              {t('brand')}
            </span>
            <p className="text-xs text-neutral-400">
              © {new Date().getFullYear()} {t('brand')} — Verified Daily-Wage Worker Marketplace
            </p>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-semibold text-neutral-300">
            <Link to="/about" className="transition hover:text-[#FFCA20]">
              {t('nav.about')}
            </Link>
            <Link to="/how-it-works" className="transition hover:text-[#FFCA20]">
              {t('nav.howItWorks')}
            </Link>
            <Link to="/contact" className="transition hover:text-[#FFCA20]">
              {t('nav.contact')}
            </Link>
            <Link to="/privacy" className="transition hover:text-[#FFCA20]">
              {t('nav.privacy')}
            </Link>
            <Link to="/terms" className="transition hover:text-[#FFCA20]">
              {t('nav.terms')}
            </Link>
            <Link to="/settings" className="transition hover:text-[#FFCA20]">
              {t('nav.settings')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
