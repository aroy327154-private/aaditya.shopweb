import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Boxes,
  CreditCard,
  Gift,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Plug,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Sun,
  Trophy,
  Users,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useStore } from '../../store/StoreContext';
import { AdminPage } from '../../types';
import { BRAND_LOGO_SRC } from '../store/PromoVideoCard';

interface NavGroup {
  label: string;
  items: { key: AdminPage; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
      { key: 'users', label: 'Users', icon: Users },
      { key: 'orders', label: 'Orders', icon: Package },
      { key: 'deposits', label: 'Deposits', icon: Wallet },
      { key: 'tickets', label: 'Support Tickets', icon: MessageSquare },
      { key: 'stats', label: 'Statistics', icon: BarChart3 },
    ],
  },
  {
    label: 'Catalog & Stock',
    items: [
      { key: 'stock', label: 'Stock', icon: Boxes },
      { key: 'digital', label: 'Digital Shop', icon: ShoppingBag },
      { key: 'smm', label: 'Social Media Service', icon: Share2 },
      { key: 'redeem', label: 'Redeem Codes', icon: Gift },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { key: 'payments', label: 'Payment Methods', icon: CreditCard },
      { key: 'serverapis', label: 'Server APIs', icon: Plug },
      { key: 'apikeys', label: 'API Keys', icon: KeyRound },
      { key: 'broadcast', label: 'Broadcast', icon: Megaphone },
      { key: 'admins', label: 'Manage Admins', icon: ShieldCheck },
      { key: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_PAGES = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { adminPage, navigateAdmin, adminSession, logoutAdmin, setMode, adminData, theme, toggleTheme } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDark = theme === 'dark';

  const pendingCount = (adminData?.deposits || []).filter((d) => d.status === 'pending').length;
  const openTicketsCount = (adminData?.tickets || []).filter((t) => t.status === 'open').length;
  const isMaintenance = Boolean(adminData?.settings?.maintenanceMode);
  const activeTitle = ALL_PAGES.find((p) => p.key === adminPage)?.label || 'Dashboard';

  const handleNav = (key: AdminPage) => {
    navigateAdmin(key);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#040d0b] via-[#071914] to-[#050d0c] text-slate-200 border-r border-emerald-500/15">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 px-2 rounded-xl bg-black/90 ring-1 ring-amber-400/40 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={BRAND_LOGO_SRC}
              alt="AadityaTG Store"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-amber-300/85 font-semibold truncate">Admin · {adminSession}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1.5 text-[11px] font-semibold text-emerald-200/45">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = adminPage === item.key;
                const badgeCount =
                  item.key === 'deposits' ? pendingCount : item.key === 'tickets' ? openTicketsCount : 0;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-sm flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold shadow-[0_10px_22px_-8px_rgba(16,185,129,0.65)]'
                        : 'text-slate-300/80 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                          active ? 'bg-white/20 text-white' : 'bg-amber-400/15 text-amber-300'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => setMode('store')}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl text-sm text-slate-300 hover:text-white hover:bg-white/8 flex items-center gap-2.5 transition-colors"
        >
          <Store className="w-4 h-4 text-emerald-400" />
          <span>Open Storefront</span>
        </button>
        <button
          type="button"
          onClick={logoutAdmin}
          className="w-full min-h-[40px] px-3 py-2 rounded-xl text-sm text-red-400 hover:text-red-300 hover:bg-red-950/40 flex items-center gap-2.5 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell min-h-screen bg-gradient-to-br from-[#f2f7f5] via-slate-50 to-[#eef6f2] dark:from-[#040712] dark:via-[#070d1e] dark:to-[#041217] text-slate-900 dark:text-slate-100 flex transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 left-0 z-30 shadow-xl">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: -264 }}
              animate={{ x: 0 }}
              exit={{ x: -264 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 h-full shadow-2xl"
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 admin-glass-header px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">Admin Console</span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-display font-bold text-slate-900 dark:text-white truncate">{activeTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              title={isDark ? 'Switch to White Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to White Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              )}
              <span className="hidden sm:inline">{isDark ? 'White' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateAdmin('settings')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isMaintenance
                  ? 'bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700/70'
                  : 'bg-emerald-50/80 dark:bg-emerald-950/50 hover:bg-emerald-100/80 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/60'
              }`}
              title="Manage Maintenance Mode"
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {isMaintenance ? 'Maintenance ON' : 'Store Live'}
              </span>
            </button>
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => navigateAdmin('deposits')}
                className="hidden md:inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-700/70 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {pendingCount} Pending Deposit{pendingCount > 1 ? 's' : ''}
              </button>
            )}
            {openTicketsCount > 0 && (
              <button
                type="button"
                onClick={() => navigateAdmin('tickets')}
                className="hidden md:inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700/70 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                {openTicketsCount} Open Ticket{openTicketsCount > 1 ? 's' : ''}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('store')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
            >
              <Activity className="w-4 h-4 text-emerald-400 dark:text-slate-950 hidden sm:inline" />
              View Storefront
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <motion.div
            key={adminPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};
