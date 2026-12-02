import { useTranslation } from 'react-i18next';
import { Bell, HardHat, LayoutDashboard, LogIn, LogOut, MessageCircle, Moon, Store, Sun, User } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useTheme } from '../context/ThemeContext';
import { getDashboardPathForRole } from './ProtectedRoute';

export const Navbar = () => {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useSocket();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const profileLink =
    user?.role === 'worker'
      ? '/worker/profile'
      : user?.role === 'hirer'
        ? '/hirer/profile'
        : '/admin/workers';

  const navLinkClass = ({ isActive }) =>
    `hidden md:inline-flex items-center px-3 py-2 rounded-full text-sm font-semibold transition-colors ${
      isActive
        ? 'text-[#141414] bg-[#FFCA20]/25 dark:text-[#FFCA20] dark:bg-[#FFCA20]/15'
        : 'text-neutral-700 hover:text-[#141414] hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-800'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md transition-colors dark:border-neutral-800 dark:bg-[#0D0E12]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full bg-[#FFCA20] px-3.5 py-1.5 text-[#141414] shadow-sm transition-transform duration-200 group-hover:scale-[1.03]">
            <HardHat className="h-5 w-5" />
            <span className="font-display text-base font-extrabold tracking-tight sm:text-lg">
              {t('brand')}
            </span>
          </span>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {!isAuthenticated && (
            <>
              <NavLink to="/about" className={navLinkClass}>
                About Us
              </NavLink>
              <NavLink to="/how-it-works" className={navLinkClass}>
                How It Works
              </NavLink>
              <NavLink to="/shops" className={navLinkClass}>
                Nearby Shops
              </NavLink>
              <NavLink to="/contact" className={navLinkClass}>
                Contact
              </NavLink>
            </>
          )}

          {isAuthenticated ? (
            <>
              <Link
                to="/shops"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-semibold text-neutral-800 transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Store className="h-4 w-4 text-[#CA8A04] dark:text-[#FFCA20]" />
                <span className="hidden lg:inline">Shops</span>
              </Link>
              <Link
                to="/chat"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-semibold text-neutral-800 transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <MessageCircle className="h-4 w-4 text-[#CA8A04] dark:text-[#FFCA20]" />
                <span className="hidden lg:inline">Chat</span>
              </Link>
              <Link
                to={getDashboardPathForRole(user.role)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-semibold text-neutral-800 transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <LayoutDashboard className="h-4 w-4 text-[#CA8A04] dark:text-[#FFCA20]" />
                <span className="hidden md:inline">{t('nav.dashboard')}</span>
              </Link>
              <Link
                to={profileLink}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-sm font-semibold text-neutral-800 transition hover:border-[#FFCA20] hover:bg-[#FFFBEB] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <User className="h-4 w-4 text-[#CA8A04] dark:text-[#FFCA20]" />
                <span className="hidden md:inline">
                  {user.role === 'admin' ? t('nav.verification') : t('nav.profile')}
                </span>
              </Link>
              <Link
                to="/notifications"
                className="relative inline-flex min-h-[42px] items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-800 transition hover:border-[#FFCA20] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4 text-[#CA8A04] dark:text-[#FFCA20]" />
                {unreadCount > 0 && (
                  <span className="ml-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
            </>
          ) : (
            <Link to="/login" className="btn-dark min-h-[42px] px-5 py-2 text-sm">
              <LogIn className="h-4 w-4" />
              <span>Login / Sign Up</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#FFCA20]" />
            ) : (
              <Moon className="h-4 w-4 text-neutral-800" />
            )}
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden lg:inline">{t('nav.logout')}</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
};
