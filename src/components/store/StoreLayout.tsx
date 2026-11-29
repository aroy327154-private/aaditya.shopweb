import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Home, ShoppingBag, Wallet, ClipboardList, User, ArrowLeft, Plus, Send, Sun, Moon } from 'lucide-react';
import { useStore } from '../../store/StoreContext';
import { StorePage } from '../../types';
import { LiveAmbientBackdrop } from './LiveAmbientBackdrop';
import { SnowfallOverlay } from './SnowfallOverlay';

interface StoreLayoutProps {
  children: React.ReactNode;
}

const NAV_ITEMS: {
  key: 'home' | 'store' | 'wallet' | 'orders' | 'profile';
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { key: 'home', label: 'Home', icon: Home },
  { key: 'store', label: 'Store', icon: ShoppingBag },
  { key: 'wallet', label: 'Wallet', icon: Wallet },
  { key: 'orders', label: 'Orders', icon: ClipboardList },
  { key: 'profile', label: 'Account', icon: User },
];

const ACTIVE_MAP: Record<StorePage, 'home' | 'store' | 'wallet' | 'orders' | 'profile'> = {
  landing: 'home',
  login: 'home',
  register: 'home',
  home: 'home',
  store: 'store',
  countries: 'store',
  buy: 'store',
  digital: 'store',
  smm: 'store',
  wallet: 'wallet',
  deposit: 'wallet',
  redeem: 'home',
  orders: 'orders',
  'order-result': 'orders',
  profile: 'profile',
  'reseller-api': 'profile',
  support: 'profile',
  'new-ticket': 'profile',
  'ticket-chat': 'profile',
};

export const StoreLayout: React.FC<StoreLayoutProps> = ({ children }) => {
  const { storePage, navigateStore, currentUser, isViewAs, exitViewAs, theme, toggleTheme } = useStore();
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [currentUser?.avatar]);

  const activeTab = ACTIVE_MAP[storePage] || 'home';
  const isDark = theme === 'dark';
  const hasAvatar = Boolean(currentUser?.avatar && !avatarFailed);
  const userInitial = (currentUser?.name || currentUser?.email || 'A')[0].toUpperCase();

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 pb-28 md:pb-12 flex flex-col">
      <LiveAmbientBackdrop variant="ambient" theme={theme} className="fixed inset-0 -z-10" />
      <SnowfallOverlay tone={isDark ? 'dark' : 'light'} className="fixed inset-0 z-20" />

      {isViewAs && currentUser && (
        <div className="bg-slate-900/95 dark:bg-emerald-950/95 backdrop-blur-md text-white text-xs py-2 px-4 border-b border-white/10">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <span className="truncate">
              Viewing storefront as <strong className="font-semibold">{currentUser.name}</strong> ({currentUser.email})
            </span>
            <button
              type="button"
              onClick={exitViewAs}
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Admin
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => navigateStore('home')}
            className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white flex items-center justify-center shadow-md shadow-teal-600/30 group-hover:scale-[1.04] transition-transform">
              <Send className="w-4 h-4 -translate-x-[0.5px] translate-y-[0.5px]" />
            </span>
            <span>
              AadityaTg<span className="text-brand-gradient">.Store</span>
            </span>
          </button>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateStore(item.key)}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute left-0 right-0 -bottom-[1px] h-[2.5px] rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle + Top Profile Avatar Button + Desktop Add Funds */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to White Mode' : 'Switch to Dark Mode'}
              title={isDark ? 'Switch to White Mode' : 'Switch to Dark Mode'}
              className="min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/85 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-amber-300 inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 shadow-xs active:scale-[0.96] transition-all cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-amber-300" />
                  <span className="hidden sm:inline text-slate-200">White</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-indigo-600" />
                  <span className="hidden sm:inline text-slate-700">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateStore('profile')}
              aria-label="Open Profile"
              title={currentUser?.name ? `${currentUser.name} — Profile` : 'Profile'}
              className={`min-h-[40px] pl-1 pr-2.5 sm:pr-3 rounded-xl border inline-flex items-center gap-2 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? 'border-emerald-400/80 dark:border-emerald-400/70 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                  : 'border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-800/85 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
              }`}
            >
              <span className="w-8 h-8 rounded-lg overflow-hidden bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white flex items-center justify-center font-display text-xs font-bold shrink-0 shadow-xs">
                {hasAvatar ? (
                  <img
                    src={currentUser!.avatar}
                    alt={currentUser?.name || 'Profile photo'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </span>
              <span className="text-xs font-semibold max-w-[80px] truncate">Profile</span>
            </button>

            <button
              type="button"
              onClick={() => navigateStore('deposit')}
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl btn-premium text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Funds
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8">{children}</main>

      {/* Floating Liquid-Glass Mobile Bottom Dock */}
      <div className="md:hidden fixed dock-safe-bottom inset-x-3.5 sm:inset-x-6 z-40 pointer-events-none flex justify-center">
        <nav
          aria-label="Mobile navigation"
          className="pointer-events-auto w-full max-w-[430px] h-[74px] px-2 rounded-[26px] glass-dock ring-1 ring-slate-200/60 dark:ring-slate-700/60 grid grid-cols-5 items-center gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateStore(item.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-[58px] rounded-[20px] flex flex-col items-center justify-center gap-1 transition-colors select-none cursor-pointer active:scale-[0.94] ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-dock-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="absolute inset-0 rounded-[20px] bg-gradient-to-br from-emerald-500/15 via-teal-500/12 to-cyan-500/15 dark:from-emerald-400/20 dark:via-teal-400/15 dark:to-cyan-400/20 ring-1 ring-teal-500/30 dark:ring-emerald-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  />
                )}
                {item.key === 'profile' && hasAvatar ? (
                  <img
                    src={currentUser!.avatar}
                    alt={currentUser?.name || 'Account'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className={`relative z-10 w-[23px] h-[23px] rounded-full object-cover ring-1 ${
                      isActive ? 'ring-emerald-500 scale-105' : 'ring-slate-300 dark:ring-slate-600'
                    }`}
                  />
                ) : (
                  <Icon
                    className={`relative z-10 w-[23px] h-[23px] transition-transform duration-200 ${
                      isActive ? '-translate-y-[1px] scale-105 text-emerald-600 dark:text-emerald-300' : ''
                    }`}
                    strokeWidth={isActive ? 2.25 : 1.85}
                  />
                )}
                <span
                  className={`relative z-10 text-[11.5px] leading-none tracking-tight whitespace-nowrap ${
                    isActive ? 'font-bold text-emerald-800 dark:text-emerald-200' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
