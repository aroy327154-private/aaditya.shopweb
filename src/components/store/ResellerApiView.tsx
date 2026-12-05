import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  RotateCw,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../../store/StoreContext';
import { formatMoney } from '../../lib/format';
import { LiveAmbientBackdrop } from './LiveAmbientBackdrop';

const ResellerStarEmblem: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const outer = size === 'lg' ? 'w-24 h-24' : 'w-16 h-16';
  const inner = size === 'lg' ? 'w-14 h-14' : 'w-9 h-9';
  return (
    <div className={`relative ${outer} flex items-center justify-center shrink-0`}>
      <div
        className="premium-ring-spin absolute inset-0 rounded-full opacity-85"
        style={{
          background:
            'conic-gradient(from 0deg, rgba(168,85,247,0.95), rgba(56,189,248,0.95), rgba(236,72,153,0.95), rgba(99,102,241,0.95), rgba(168,85,247,0.95))',
          filter: 'blur(8px)',
        }}
      />
      <div className="absolute inset-1 rounded-full bg-gradient-to-br from-[#20104a] via-[#171c4d] to-[#0a2342] border border-white/25 shadow-inner" />
      <div className="premium-star-float relative z-10 flex items-center justify-center">
        <svg viewBox="0 0 64 64" className={`${inner} drop-shadow-[0_0_16px_rgba(168,85,247,0.85)]`} aria-hidden="true">
          <defs>
            <linearGradient id="resellerStarGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f5d0fe" />
              <stop offset="35%" stopColor="#a855f7" />
              <stop offset="70%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
          </defs>
          <path
            d="M32 5l7.9 16.4L58 24l-13.1 12.6 3.2 18L32 45.9 15.9 54.6l3.2-18L6 24l18.1-2.6L32 5z"
            fill="url(#resellerStarGrad)"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
};

interface LiveCountryRow {
  id?: number | string;
  country_code: string;
  name: string;
  flag: string;
  price: number;
  stock: number;
}

interface LiveAccountRow {
  account_id: string;
  price: number;
  premium: boolean;
  premium_until?: string;
  spam_block: boolean;
  twofa: boolean;
  email?: string;
  channels?: number;
  groups?: number;
  admins?: number;
  origin?: string;
  last_seen?: string;
}

interface LiveAppRow {
  code: string;
  name: string;
  stock?: number;
  min_price?: number | null;
}

function daysRemaining(isoDate: string): number {
  const end = Date.parse(`${isoDate}T23:59:59Z`);
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, Math.ceil((end - Date.now()) / (24 * 60 * 60 * 1000)));
}

const CodeCard: React.FC<{
  title: string;
  code: string;
  onCopy: (text: string) => void;
}> = ({ title, code, onCopy }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-950 text-slate-100 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-mono truncate">{title}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-4 text-xs sm:text-[13px] leading-relaxed font-mono overflow-x-auto text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const ResellerApiView: React.FC = () => {
  const {
    userState,
    currentUser,
    isViewAs,
    navigateStore,
    showToast,
    confirmAction,
    buyResellerApiKey,
    generateResellerApiKey,
    renewResellerApiKey,
    rotateResellerApiKey,
  } = useStore();

  const [activeTab, setActiveTab] = useState<'catalog' | 'endpoints' | 'examples'>('catalog');
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [keyLabel, setKeyLabel] = useState('');
  const [buyingKey, setBuyingKey] = useState(false);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [renewingId, setRenewingId] = useState<number | null>(null);
  const [rotatingId, setRotatingId] = useState<number | null>(null);
  const [showGenerateAnother, setShowGenerateAnother] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  // Live Catalog Tester State
  const [catalogServer, setCatalogServer] = useState<1 | 2 | 3>(1);
  const [catalogCountries, setCatalogCountries] = useState<LiveCountryRow[]>([]);
  const [catalogApps, setCatalogApps] = useState<LiveAppRow[]>([]);
  const [selectedApp, setSelectedApp] = useState<string>('ig');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [selectedS1Country, setSelectedS1Country] = useState<string | null>(null);
  const [s1Accounts, setS1Accounts] = useState<LiveAccountRow[]>([]);
  const [s1AccountsLoading, setS1AccountsLoading] = useState(false);
  const [s1AccountsError, setS1AccountsError] = useState<string | null>(null);
  const [selectedKeyId, setSelectedKeyId] = useState<number | null>(null);

  const apiCfg = userState?.resellerApi || {
    enabled: true,
    monthlyPrice: 399,
    durationDays: 30,
    rateLimitPerMin: 120,
  };
  const userKeys = useMemo(() => userState?.userApiKeys || [], [userState?.userApiKeys]);

  const benefits = userState?.pricingBenefits;
  const isResellerUnlocked = Boolean(currentUser?.isResellerActive || benefits?.isResellerActive);
  const resellerExpires = currentUser?.resellerExpires ?? benefits?.resellerExpires ?? null;
  const resellerDaysLeft = resellerExpires ? daysRemaining(resellerExpires) : null;

  const activeKey = useMemo(() => {
    if (selectedKeyId) {
      const found = userKeys.find((k) => k.id === selectedKeyId);
      if (found) return found;
    }
    const valid = userKeys.find((k) => k.status === 'active' && daysRemaining(k.expires) > 0);
    return valid || userKeys[0] || null;
  }, [userKeys, selectedKeyId]);

  const isKeyUsable = Boolean(activeKey && activeKey.status === 'active' && daysRemaining(activeKey.expires) > 0);

  const baseUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin;
    }
    return 'https://your-domain.com';
  }, []);

  const snippetKey = activeKey && revealedIds[activeKey.id] ? activeKey.fullKey : 'ats_your_key_here';

  const copyToClipboard = useCallback(
    (text: string, msg = 'Copied to clipboard') => {
      navigator.clipboard?.writeText(text);
      showToast(msg);
    },
    [showToast],
  );

  const loadLiveCatalog = useCallback(
    async (srvNo: 1 | 2 | 3, appOverride?: string) => {
      if (!activeKey?.fullKey || !isKeyUsable) return;
      setCatalogLoading(true);
      setCatalogError(null);
      setSelectedS1Country(null);
      setS1Accounts([]);
      try {
        let appCode = appOverride || selectedApp;
        if (srvNo === 3 && catalogApps.length === 0) {
          const appRes = await fetch('/v1/apps', {
            headers: { 'X-API-Key': activeKey.fullKey, Accept: 'application/json' },
          });
          const appJson = (await appRes.json().catch(() => ({}))) as {
            success?: boolean;
            apps?: LiveAppRow[];
            error?: string;
          };
          if (!appRes.ok || appJson.success === false) {
            throw new Error(appJson.error || `HTTP ${appRes.status}`);
          }
          const list = appJson.apps || [];
          setCatalogApps(list);
          if (list.length > 0 && !list.some((a) => a.code === appCode)) {
            appCode = list[0].code;
            setSelectedApp(appCode);
          }
        }

        const qs = srvNo === 3 ? `?server=3&service=${encodeURIComponent(appCode)}` : `?server=${srvNo}`;
        const res = await fetch(`/v1/countries${qs}`, {
          headers: { 'X-API-Key': activeKey.fullKey, Accept: 'application/json' },
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          countries?: LiveCountryRow[];
          error?: string;
        };
        if (!res.ok || data.success === false) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        setCatalogCountries(data.countries || []);
      } catch (err) {
        setCatalogCountries([]);
        setCatalogError(err instanceof Error ? err.message : 'Unable to load live catalog');
      } finally {
        setCatalogLoading(false);
      }
    },
    [activeKey?.fullKey, isKeyUsable, selectedApp, catalogApps.length],
  );

  const loadS1Accounts = useCallback(
    async (countryCode: string) => {
      if (!activeKey?.fullKey || !isKeyUsable) return;
      setSelectedS1Country(countryCode);
      setS1AccountsLoading(true);
      setS1AccountsError(null);
      try {
        const res = await fetch(
          `/v1/accounts?server=1&country_code=${encodeURIComponent(countryCode)}&limit=20`,
          { headers: { 'X-API-Key': activeKey.fullKey, Accept: 'application/json' } },
        );
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          accounts?: LiveAccountRow[];
          error?: string;
        };
        if (!res.ok || data.success === false) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        setS1Accounts(data.accounts || []);
      } catch (err) {
        setS1Accounts([]);
        setS1AccountsError(err instanceof Error ? err.message : 'Unable to load accounts');
      } finally {
        setS1AccountsLoading(false);
      }
    },
    [activeKey?.fullKey, isKeyUsable],
  );

  useEffect(() => {
    if (activeTab === 'catalog' && isKeyUsable) {
      void loadLiveCatalog(catalogServer);
    }
  }, [activeTab, catalogServer, isKeyUsable, loadLiveCatalog]);

  if (!currentUser) return null;

  const filteredCountries = catalogCountries.filter((c) => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.country_code.toLowerCase().includes(q) ||
      String(c.id ?? '').toLowerCase().includes(q)
    );
  });

  const handleUnlockReseller = async () => {
    if (isViewAs) {
      showToast('Exit Admin preview to unlock Reseller Pass', 'err');
      return;
    }
    if (currentUser.balance < apiCfg.monthlyPrice) {
      showToast(`Add at least ${formatMoney(apiCfg.monthlyPrice - currentUser.balance)} to your wallet first`, 'err');
      navigateStore('deposit');
      return;
    }
    confirmAction({
      title: 'Unlock Reseller Pass?',
      message: `${formatMoney(apiCfg.monthlyPrice)} will be deducted from your wallet for ${apiCfg.durationDays} days. All owner margins will be removed across Telegram, WhatsApp, All App OTP & SMM services, plus you can generate your own Reseller API keys anytime.`,
      confirmLabel: `Unlock · ${formatMoney(apiCfg.monthlyPrice)}`,
      onConfirm: async () => {
        setBuyingKey(true);
        const unlocked = await buyResellerApiKey();
        setBuyingKey(false);
        if (unlocked) {
          setShowCelebration(true);
        }
      },
    });
  };

  const handleGenerateKey = async () => {
    if (isViewAs) {
      showToast('Exit Admin preview to generate an API key', 'err');
      return;
    }
    setGeneratingKey(true);
    const created = await generateResellerApiKey(keyLabel.trim() || 'Reseller API Key');
    setGeneratingKey(false);
    if (created) {
      setKeyLabel('');
      setShowGenerateAnother(false);
    }
  };

  const handleRenewKey = (keyId: number) => {
    if (isViewAs) {
      showToast('Exit Admin preview to renew an API key', 'err');
      return;
    }
    if (currentUser.balance < apiCfg.monthlyPrice) {
      showToast(`Insufficient balance. Need ${formatMoney(apiCfg.monthlyPrice)} to renew.`, 'err');
      navigateStore('deposit');
      return;
    }
    confirmAction({
      title: `Renew API Key (+${apiCfg.durationDays} Days)?`,
      message: `${formatMoney(apiCfg.monthlyPrice)} will be deducted from your wallet and ${apiCfg.durationDays} days will be added to your key validity.`,
      confirmLabel: `Renew · ${formatMoney(apiCfg.monthlyPrice)}`,
      onConfirm: async () => {
        setRenewingId(keyId);
        await renewResellerApiKey(keyId);
        setRenewingId(null);
      },
    });
  };

  const handleRotateKey = (keyId: number) => {
    if (isViewAs) {
      showToast('Exit Admin preview to rotate key', 'err');
      return;
    }
    confirmAction({
      title: 'Rotate API Secret Key?',
      message: 'Your old ats_ key will stop working immediately and a new secret key will be generated. Remaining validity days stay intact.',
      confirmLabel: 'Rotate Secret',
      danger: true,
      onConfirm: async () => {
        setRotatingId(keyId);
        const next = await rotateResellerApiKey(keyId);
        setRotatingId(null);
        if (next) {
          setRevealedIds((prev) => ({ ...prev, [keyId]: true }));
        }
      },
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigateStore('profile')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Account
        </button>
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          Wallet: <strong className="font-mono text-blue-700 dark:text-sky-400">{formatMoney(currentUser.balance)}</strong>
        </div>
      </div>

      {/* Obsidian & Molten Champagne Gold Live Reseller Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative rounded-3xl overflow-hidden border border-amber-400/35 bg-slate-950 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.55)] text-white"
      >
        <LiveAmbientBackdrop variant="premium" className="absolute inset-0 w-full h-full" />
        <div className="relative z-10 px-6 py-7 sm:px-8 sm:py-9 bg-gradient-to-br from-black/72 via-zinc-950/55 to-black/72 backdrop-blur-[2px]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 max-w-2xl">
              <ResellerStarEmblem size="lg" />
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>{isResellerUnlocked ? 'Reseller Unlocked' : 'Reseller VIP Pass · Zero Margin'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-300">
                    {isResellerUnlocked
                      ? resellerExpires
                        ? `${resellerDaysLeft} days left (until ${resellerExpires})`
                        : 'Lifetime Reseller'
                      : `${apiCfg.rateLimitPerMin} req/min API`}
                  </span>
                </div>

                <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight text-balance">
                  {isResellerUnlocked ? (
                    <>
                      All Features Unlocked &amp;{' '}
                      <span className="text-amber-300">0% Owner Margin</span>
                    </>
                  ) : (
                    <>
                      Unlock Wholesale Pricing &amp;{' '}
                      <span className="text-amber-300">Reseller API Access</span>
                    </>
                  )}
                </h1>

                <p className="text-sm sm:text-[15px] text-slate-300/90 leading-relaxed">
                  {isResellerUnlocked
                    ? 'Owner margin has been completely removed across your storefront & API. Enjoy direct wholesale provider rates on every order with instant automatic wallet sync.'
                    : 'Activate Reseller Pass to remove owner margin on Telegram, WhatsApp, All App OTP & SMM services — plus generate your own Reseller API keys anytime.'}
                </p>

                {isResellerUnlocked && (
                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowCelebration(true)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/14 hover:bg-white/22 border border-amber-300/30 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      View Unlocked Perks
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateStore('store')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-400 hover:brightness-105 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-slate-950" />
                      Shop at 0% Margin
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-black/60 border border-amber-400/25 backdrop-blur-md p-4 sm:p-5 min-w-[250px] shrink-0 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-amber-200/90">
                <span>{isResellerUnlocked ? 'Active Reseller Plan' : 'Monthly Reseller Pass'}</span>
                <span className="font-mono text-emerald-300">0% Margin</span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl font-extrabold text-white tabular-nums">
                  {formatMoney(apiCfg.monthlyPrice)}
                </span>
                <span className="text-xs font-medium text-indigo-200/75">/ {apiCfg.durationDays} days</span>
              </div>

              <div className="text-xs text-indigo-100/80 space-y-1">
                <div>TG {benefits?.storeServer1Margin ?? 10}% → {benefits?.effectiveServer1Margin ?? 0}% · WA {benefits?.storeServer2Margin ?? 15}% → {benefits?.effectiveServer2Margin ?? 0}%</div>
                <div>All App OTP {benefits?.storeServer3Margin ?? 12}% → {benefits?.effectiveServer3Margin ?? 0}% · SMM Wholesale Off</div>
              </div>

              <div className="pt-1 flex flex-col gap-2">
                {!isResellerUnlocked ? (
                  currentUser.balance >= apiCfg.monthlyPrice ? (
                    <button
                      type="button"
                      disabled={buyingKey || !apiCfg.enabled}
                      onClick={handleUnlockReseller}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-500 to-sky-500 hover:brightness-110 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-violet-600/35 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      <Crown className="w-4 h-4" />
                      {buyingKey ? 'Unlocking…' : `Unlock Reseller · ${formatMoney(apiCfg.monthlyPrice)}`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigateStore('deposit')}
                      className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-indigo-50 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Wallet className="w-4 h-4 text-violet-700" />
                      Add Funds (Need {formatMoney(apiCfg.monthlyPrice)})
                    </button>
                  )
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(baseUrl, 'Base URL copied')}
                      className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/18 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5 text-sky-300" />
                      Copy URL
                    </button>
                    {apiCfg.enabled && resellerExpires && (
                      <button
                        type="button"
                        disabled={renewingId === -1}
                        onClick={() => {
                          if (activeKey) {
                            handleRenewKey(activeKey.id);
                          } else {
                            handleUnlockReseller();
                          }
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-sky-500 hover:brightness-110 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Extend +{apiCfg.durationDays}d
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Telegram-Premium-Style Unlocked Features Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            title: 'Telegram Accounts',
            accent: 'text-sky-600 dark:text-sky-400',
            badge: `${benefits?.storeServer1Margin ?? 10}% → ${benefits?.effectiveServer1Margin ?? 0}%`,
            desc: isResellerUnlocked
              ? 'Owner margin removed! Buy ready accounts directly at wholesale provider cost.'
              : 'Remove store margin completely and buy Server 1 TG accounts at wholesale rate.',
          },
          {
            title: 'WhatsApp & App OTP',
            accent: 'text-emerald-600 dark:text-emerald-400',
            badge: `0% Owner Margin`,
            desc: isResellerUnlocked
              ? 'Server 2 WhatsApp & Server 3 1000+ apps unlocked with zero owner markup.'
              : 'Direct wholesale pricing across WhatsApp & 1000+ global apps with auto-refund.',
          },
          {
            title: 'SMM Services',
            accent: 'text-violet-600 dark:text-violet-400',
            badge: `${Math.max(15, benefits?.smmDiscountPct || 0)}% Wholesale Off`,
            desc: isResellerUnlocked
              ? 'Automatic reseller discount applied live across all SMM social growth services.'
              : 'Instant wholesale pricing on Telegram, Instagram & YouTube SMM growth packages.',
          },
          {
            title: 'Reseller API v1.6',
            accent: 'text-fuchsia-600 dark:text-fuchsia-400',
            badge: `${apiCfg.rateLimitPerMin} req/min`,
            desc: isResellerUnlocked
              ? 'Generate your own secret ats_ API keys anytime below for bots & websites.'
              : 'Connect Python, Telethon & clone bots directly to your wallet balance.',
          },
        ].map((perk, idx) => (
          <motion.div
            key={perk.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="glass-card rounded-2xl p-4 sm:p-5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <span className={perk.accent}>{perk.title}</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {perk.badge}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{perk.desc}</p>
          </motion.div>
        ))}
      </div>

      {/* Reseller API Key Management — Manual Generate API Key (Never Auto-Generated) */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 via-indigo-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-violet-600/25 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {!isResellerUnlocked
                  ? 'Unlock Reseller Pass First'
                  : userKeys.length > 0
                    ? 'Your Reseller API Keys'
                    : 'Generate Your Reseller API Key'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {!isResellerUnlocked
                  ? 'API keys unlock right after you activate Reseller Pass (never auto-generated until you click Generate)'
                  : `API orders debit from your wallet (${formatMoney(currentUser.balance)} available) · Up to 5 keys included free`}
              </p>
            </div>
          </div>

          {isResellerUnlocked && userKeys.length > 0 && userKeys.length < 5 && (
            <button
              type="button"
              onClick={() => setShowGenerateAnother((v) => !v)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-sky-600 hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              Generate API Key (Free)
            </button>
          )}
        </div>

        {/* Locked State: Purchase Gate */}
        {!isResellerUnlocked && (
          <div className="rounded-2xl border border-violet-200/80 dark:border-violet-500/30 bg-gradient-to-br from-violet-50/80 via-white/80 to-sky-50/70 dark:from-violet-950/50 dark:via-slate-900/80 dark:to-sky-950/50 p-5 space-y-4">
            {!apiCfg.enabled ? (
              <div className="flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
                <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Self-Service Reseller Purchase Paused</div>
                  <p className="text-xs text-amber-800/90 dark:text-amber-200/80 mt-0.5">
                    Contact admin via Support to activate Reseller status on your account.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                      Become a Verified Reseller · {formatMoney(apiCfg.monthlyPrice)} / {apiCfg.durationDays} Days
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Removes owner margin on all services immediately and unlocks the Generate API Key button below.
                    </p>
                  </div>
                  {currentUser.balance >= apiCfg.monthlyPrice ? (
                    <button
                      type="button"
                      disabled={buyingKey}
                      onClick={handleUnlockReseller}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 via-violet-600 to-sky-600 hover:brightness-110 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-md shadow-violet-600/25"
                    >
                      <Zap className="w-4 h-4" />
                      {buyingKey ? 'Unlocking…' : `Unlock Reseller · ${formatMoney(apiCfg.monthlyPrice)}`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigateStore('deposit')}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Wallet className="w-4 h-4" />
                      Add Funds (Need {formatMoney(apiCfg.monthlyPrice)})
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                    0% owner margin across store &amp; API
                  </span>
                  <span>·</span>
                  <span>Generate API key manually anytime</span>
                  <span>·</span>
                  <span>{apiCfg.rateLimitPerMin} requests/min</span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Unlocked State: Manual Generate API Key Box (shown when 0 keys OR when clicking Generate Extra) */}
        {isResellerUnlocked && (userKeys.length === 0 || showGenerateAnother) && (
          <div className="rounded-2xl border border-violet-200/85 dark:border-violet-500/35 bg-gradient-to-br from-violet-50/85 via-white/85 to-sky-50/75 dark:from-violet-950/55 dark:via-slate-900/85 dark:to-sky-950/50 p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4 items-end">
              <div>
                <label
                  htmlFor="reseller-key-label"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  API Key Label (optional)
                </label>
                <input
                  id="reseller-key-label"
                  type="text"
                  maxLength={50}
                  value={keyLabel}
                  onChange={(e) => setKeyLabel(e.target.value)}
                  placeholder="e.g. My Telegram Bot / Clone #1"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 text-sm text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={generatingKey}
                onClick={() => void handleGenerateKey()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-sky-600 hover:brightness-110 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-md shadow-violet-600/25 transition-all"
              >
                <KeyRound className="w-4 h-4" />
                {generatingKey ? 'Generating Key…' : 'Generate API Key Now'}
              </button>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Your key will be cryptographically generated with your active Reseller validity ({resellerExpires ? `until ${resellerExpires}` : 'Lifetime'}) and copied to your clipboard immediately.
            </div>
          </div>
        )}

        {/* Active / Existing Keys List */}
        {userKeys.length > 0 && (
          <div className="space-y-3">
            {userKeys.map((k) => {
              const left = daysRemaining(k.expires);
              const expired = left === 0;
              const isRevealed = Boolean(revealedIds[k.id]);
              const isSelected = activeKey?.id === k.id;
              return (
                <div
                  key={k.id}
                  onClick={() => setSelectedKeyId(k.id)}
                  className={`rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-emerald-300 dark:border-emerald-500/45 bg-white/95 dark:bg-slate-900/90 shadow-sm'
                      : 'border-slate-200/80 dark:border-slate-700/75 bg-white/70 dark:bg-slate-900/70 hover:bg-white/90 dark:hover:bg-slate-900/85'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <span>{k.label || 'Reseller API Key'}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            k.status === 'suspended'
                              ? 'text-red-600 dark:text-red-400'
                              : expired
                                ? 'text-amber-600'
                                : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {k.status === 'suspended'
                            ? 'Suspended'
                            : expired
                              ? 'Expired'
                              : `Active (${left} days left)`}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        Expires {k.expires} · {(k.totalRequests || 0).toLocaleString('en-IN')} calls
                        {k.lastUsedAt ? ` · Last used ${k.lastUsedAt}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {apiCfg.enabled && k.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={renewingId === k.id}
                          onClick={() => handleRenewKey(k.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {renewingId === k.id
                            ? 'Renewing…'
                            : `Extend +${apiCfg.durationDays}d (${formatMoney(apiCfg.monthlyPrice)})`}
                        </button>
                      )}
                      {k.status !== 'suspended' && (
                        <button
                          type="button"
                          disabled={rotatingId === k.id}
                          onClick={() => handleRotateKey(k.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/85 hover:bg-slate-200 disabled:opacity-60 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          {rotatingId === k.id ? 'Rotating…' : 'Rotate'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Base URL + Secret Key Copy Row */}
                  <div
                    className="mt-3.5 grid md:grid-cols-2 gap-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/75 px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">API Base URL</div>
                        <div className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate">{baseUrl}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(baseUrl, 'Base URL copied')}
                        className="p-2 rounded-lg hover:bg-slate-200/70 text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
                        title="Copy Base URL"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/75 px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">X-API-Key Secret</div>
                        <div className="font-mono text-xs text-slate-900 dark:text-slate-100 truncate">
                          {isRevealed ? k.fullKey : `${k.prefix}••••••••••••••••`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRevealedIds((prev) => ({ ...prev, [k.id]: !prev[k.id] }))}
                          className="p-2 rounded-lg hover:bg-slate-200/70 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title={isRevealed ? 'Hide key' : 'Show key'}
                        >
                          {isRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(k.fullKey, 'API key copied')}
                          className="p-2 rounded-lg hover:bg-emerald-100 text-emerald-700 dark:text-emerald-400 cursor-pointer"
                          title="Copy API key"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Segmented Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl glass-card overflow-x-auto">
        {(
          [
            { id: 'catalog', label: 'Live Catalog', icon: Globe },
            { id: 'endpoints', label: 'Endpoints & Quick Start', icon: Server },
            { id: 'examples', label: 'Code Examples & Clone Bots', icon: Code2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-emerald-500 text-white dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE CATALOG */}
      {activeTab === 'catalog' && (
        <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Live API Catalog Preview</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time prices &amp; stock fetched directly through your `/v1/*` endpoints. Click any Server 1 country to view individual TG accounts.
              </p>
            </div>
            {isKeyUsable && (
              <button
                type="button"
                disabled={catalogLoading}
                onClick={() => void loadLiveCatalog(catalogServer)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/85 text-slate-700 dark:text-slate-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${catalogLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { no: 1 as const, label: 'Server 1 · TG Accounts' },
                { no: 2 as const, label: 'Server 2 · WhatsApp OTP' },
                { no: 3 as const, label: 'Server 3 · All Apps' },
              ]
            ).map((s) => (
              <button
                key={s.no}
                type="button"
                onClick={() => setCatalogServer(s.no)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  catalogServer === s.no
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {!isKeyUsable ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600/80 bg-white/70 dark:bg-slate-900/70 p-8 text-center space-y-3">
              <Lock className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="font-display font-bold text-slate-900 dark:text-slate-100">Active Reseller API Key Required</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Activate your Reseller API Pass above ({formatMoney(apiCfg.monthlyPrice)} / {apiCfg.durationDays} days) to inspect the live API catalog and start making automated `/v1/*` requests.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {catalogServer === 3 && catalogApps.length > 0 && (
                  <select
                    value={selectedApp}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSelectedApp(next);
                      void loadLiveCatalog(3, next);
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {catalogApps.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.name} ({a.code})
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter country name or code…"
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 text-xs focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              {catalogLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="w-7 h-7 rounded-full border-2 border-emerald-200 dark:border-emerald-500/35 border-t-emerald-600 animate-spin" />
                  <span>Fetching live `/v1/countries`…</span>
                </div>
              ) : catalogError ? (
                <div className="rounded-2xl border border-red-200 dark:border-red-500/35 bg-red-50/80 dark:bg-red-500/15 p-4 text-xs text-red-700 dark:text-red-400 font-medium">
                  {catalogError}
                </div>
              ) : filteredCountries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600/80 bg-white/60 dark:bg-slate-900/65 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No stock available right now for this selection.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                    {filteredCountries.length} countries available · live INR reseller rates
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {filteredCountries.slice(0, 60).map((c) => {
                      const clickable = catalogServer === 1;
                      const active = clickable && selectedS1Country === c.country_code;
                      return (
                        <button
                          key={`${c.country_code}-${c.id ?? ''}`}
                          type="button"
                          onClick={() => {
                            if (clickable) void loadS1Accounts(c.country_code);
                          }}
                          className={`text-left rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-all ${
                            clickable ? 'cursor-pointer' : 'cursor-default'
                          } ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-500/15'
                              : 'border-slate-200/80 dark:border-slate-700/75 bg-white/90 dark:bg-slate-900/90 hover:border-emerald-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xl shrink-0">{c.flag || '🌐'}</span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{c.name}</div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {c.country_code}
                                {c.id !== undefined ? ` · id ${c.id}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                              {formatMoney(c.price)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{c.stock} stock</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Server 1 Individual Accounts Drill-Down */}
                  {catalogServer === 1 && selectedS1Country && (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>Server 1 · {selectedS1Country} Live Accounts (`/v1/accounts`)</span>
                        <span className="text-slate-500 dark:text-slate-400">Lowest price first</span>
                      </div>
                      {s1AccountsLoading ? (
                        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">Loading accounts…</div>
                      ) : s1AccountsError ? (
                        <div className="text-xs text-red-600 dark:text-red-400">{s1AccountsError}</div>
                      ) : s1Accounts.length === 0 ? (
                        <div className="text-xs text-slate-500 dark:text-slate-400">No individual accounts available right now.</div>
                      ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {s1Accounts.map((a) => (
                            <div
                              key={a.account_id}
                              className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 p-3 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  #{a.account_id}
                                </span>
                                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                  {formatMoney(a.price)}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                {a.twofa ? '2FA On' : 'No 2FA'} · {a.spam_block ? 'Spam Block' : 'Spam Free'}
                                {a.premium ? ' · Premium' : ''}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400">
                                {a.origin || selectedS1Country}
                                {a.channels ? ` · ${a.channels} ch` : ''}
                                {a.groups ? ` · ${a.groups} grp` : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: ENDPOINTS & QUICK START */}
      {activeTab === 'endpoints' && (
        <div className="space-y-5">
          {/* Quick Start Steps */}
          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Quick Start — 4 Steps</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                {
                  step: '1',
                  title: 'Get API Key + Base URL',
                  desc: `Activate your key above and use ${baseUrl} with header X-API-Key.`,
                },
                {
                  step: '2',
                  title: 'Check Wallet Balance',
                  desc: 'GET /v1/balance returns your live INR wallet balance used for API orders.',
                },
                {
                  step: '3',
                  title: 'Buy Account or Number',
                  desc: 'POST /v1/buy with server (1, 2, or 3) + country. Live price is verified automatically before purchase.',
                },
                {
                  step: '4',
                  title: 'Poll OTP / Login Code',
                  desc: 'GET /v1/order/{id} every 4–6 seconds until status becomes DONE.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-700/75 bg-white/85 dark:bg-slate-900/85 p-4 flex items-start gap-3"
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                    {item.step}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Endpoint Reference Table */}
          <div className="glass-card rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-700/75 flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Complete Endpoint Reference</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">Header: X-API-Key</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-700/75 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Path</th>
                    <th className="py-3 px-4">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white/80 dark:bg-slate-900/80">
                  {[
                    ['GET', '/health', 'Service health check (no auth required)'],
                    ['GET', '/v1/balance', 'Current website wallet balance (INR) & key expiry'],
                    ['GET', '/v1/services', 'Available servers (1 TG, 2 WhatsApp, 3 All App OTP)'],
                    ['GET', '/v1/countries?server=1', 'Server 1 Telegram countries + live INR price + stock'],
                    ['GET', '/v1/accounts?server=1&country_code=IN', 'Server 1 individual TG accounts with filters'],
                    ['GET', '/v1/countries?server=2', 'Server 2 WhatsApp countries + price + stock'],
                    ['GET', '/v1/apps', 'Server 3 complete apps list (tg, ig, go, wa, fb…)'],
                    ['GET', '/v1/countries?server=3&service=ig', 'Server 3 countries for specific app code'],
                    ['POST', '/v1/buy', 'Purchase TG account or OTP number from wallet'],
                    ['GET', '/v1/order/{order_id}', 'Poll status + OTP / Telegram login code'],
                    ['GET', '/v1/orders?limit=20', 'Your recent API & store orders'],
                    ['POST', '/v1/cancel/{order_id}', 'Cancel + auto-refund (Server 2 & 3 only; S1 non-refundable)'],
                    ['POST', '/v1/retry/{order_id}', 'Request new SMS on same number (Server 2 & 3)'],
                    ['GET', '/v1/session?order_id=T-xxxx', 'Server 1 Telethon StringSession for bought account'],
                  ].map(([method, path, desc]) => (
                    <tr key={path} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs font-bold">
                        <span className={method === 'POST' ? 'text-sky-700 dark:text-sky-300' : 'text-emerald-700 dark:text-emerald-400'}>
                          {method}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">{path}</td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Buy Body + HTTP Errors */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">POST /v1/buy Fields</h3>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">server</code> — 1 (TG), 2 (WhatsApp), or 3 (All App OTP)</div>
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">country_code</code> — ISO code for Server 1 (e.g. IN, US, ID)</div>
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">item_id</code> — Optional specific account ID from `/v1/accounts`</div>
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">country</code> — Country ID from `/v1/countries` for Server 2 &amp; 3</div>
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">service</code> — App code from `/v1/apps` for Server 3 (e.g. ig, go)</div>
                <div><code className="font-mono font-bold text-slate-900 dark:text-slate-100">max_price</code> — Optional max INR price cap you are ready to pay</div>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-slate-100">HTTP Status Codes</h3>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono">
                <div><strong className="text-slate-900 dark:text-slate-100">401</strong> Invalid / missing key</div>
                <div><strong className="text-slate-900 dark:text-slate-100">402</strong> Low wallet balance</div>
                <div><strong className="text-slate-900 dark:text-slate-100">403</strong> Suspended / expired key</div>
                <div><strong className="text-slate-900 dark:text-slate-100">400</strong> Out of stock / bad param</div>
                <div><strong className="text-slate-900 dark:text-slate-100">404</strong> Order not found</div>
                <div><strong className="text-slate-900 dark:text-slate-100">429</strong> Rate limit / buy busy</div>
                <div><strong className="text-slate-900 dark:text-slate-100">502</strong> Upstream provider error</div>
                <div><strong className="text-slate-900 dark:text-slate-100">503</strong> Server not configured</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CODE EXAMPLES & CLONE BOTS */}
      {activeTab === 'examples' && (
        <div className="space-y-5">
          <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-emerald-600" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">Clone Bots &amp; Reseller Setup</h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Plug your Base URL (<code className="font-mono text-slate-900 dark:text-slate-100">{baseUrl}</code>) and your{' '}
              <code className="font-mono text-slate-900 dark:text-slate-100">ats_...</code> API key directly into your Telegram bot or clone bot
              Server 1, Server 2, and Server 3 settings. Every purchase automatically deducts from your website wallet balance and enforces strict order ownership.
            </p>
            <div className="grid sm:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-700/75 p-3.5">
                <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">Separate Key Per Bot</div>
                Each key gets its own {apiCfg.rateLimitPerMin} req/min limit and request tracking.
              </div>
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-700/75 p-3.5">
                <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">Server 1 No Refund</div>
                TG account buys are final once delivered. Server 2 &amp; 3 OTP cancel gives full auto-refund.
              </div>
              <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-700/75 p-3.5">
                <div className="font-bold text-slate-900 dark:text-slate-100 mb-1">Telethon Session Ready</div>
                Call <code className="font-mono">GET /v1/session?order_id=T-...</code> to fetch cached StringSession.
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <CodeCard
              title="cURL · Check Balance & Buy Server 1 TG Account"
              onCopy={(t) => copyToClipboard(t, 'cURL snippet copied')}
              code={`# 1. Check INR Wallet Balance
curl -X GET "${baseUrl}/v1/balance" \\
  -H "X-API-Key: ${snippetKey}"

# 2. Buy Server 1 Telegram Account (India)
curl -X POST "${baseUrl}/v1/buy" \\
  -H "X-API-Key: ${snippetKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"server": 1, "country_code": "IN"}'

# 3. Buy Server 2 WhatsApp OTP (country id from /v1/countries?server=2)
curl -X POST "${baseUrl}/v1/buy" \\
  -H "X-API-Key: ${snippetKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"server": 2, "country": 22}'

# 4. Buy Server 3 Instagram OTP
curl -X POST "${baseUrl}/v1/buy" \\
  -H "X-API-Key: ${snippetKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"server": 3, "service": "ig", "country": 22}'`}
            />

            <CodeCard
              title="Python 3 · Async Telethon / Bot Client (httpx)"
              onCopy={(t) => copyToClipboard(t, 'Python client copied')}
              code={`import asyncio
import httpx

API_BASE = "${baseUrl}"
API_KEY  = "${snippetKey}"  # Keep in .env in production

class ResellerAPI:
    def __init__(self):
        self.client = httpx.AsyncClient(
            base_url=API_BASE,
            headers={"X-API-Key": API_KEY},
            timeout=25,
        )

    async def balance(self):
        return (await self.client.get("/v1/balance")).json()

    async def buy(self, **payload):
        # Example: buy(server=1, country_code="IN") or buy(server=2, country=22)
        return (await self.client.post("/v1/buy", json=payload)).json()

    async def wait_code(self, order_id: str, timeout: int = 300, interval: int = 5):
        elapsed = 0
        while elapsed < timeout:
            st = (await self.client.get(f"/v1/order/{order_id}")).json()
            if st.get("status") == "DONE":
                return st.get("code")
            if st.get("status") == "CANCELLED":
                raise RuntimeError("Order cancelled")
            await asyncio.sleep(interval)
            elapsed += interval
        raise TimeoutError("OTP timeout")`}
            />
          </div>
        </div>
      )}

      {/* Telegram-Premium-Style "Reseller Unlocked" Celebration Modal */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowCelebration(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg rounded-3xl overflow-hidden border border-violet-400/45 shadow-[0_32px_80px_-20px_rgba(139,92,246,0.65)] text-white"
            >
              <LiveAmbientBackdrop variant="premium" className="absolute inset-0 w-full h-full" />
              <div className="relative z-10 p-6 sm:p-8 bg-gradient-to-b from-[#13082e]/70 via-[#150d35]/75 to-[#0b1024]/92 backdrop-blur-xs space-y-6">
                <button
                  type="button"
                  onClick={() => setShowCelebration(false)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Close celebration"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="flex flex-col items-center text-center space-y-3 pt-2">
                  <motion.div
                    initial={{ scale: 0.5, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  >
                    <ResellerStarEmblem size="lg" />
                  </motion.div>
                  <div className="text-xs font-bold tracking-wide text-fuchsia-300">
                    RESELLER PASS ACTIVE · {resellerExpires ? `VALID UNTIL ${resellerExpires}` : 'LIFETIME ACCESS'}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                    Reseller Unlocked
                  </h2>
                  <p className="text-xs sm:text-sm text-indigo-100/85 max-w-md">
                    Owner margin has been removed across all store services and Reseller API. You now buy at direct wholesale provider rates.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {[
                    {
                      title: '0% Owner Margin on Telegram Accounts',
                      sub: 'Direct Server 1 wholesale pricing with instant session & 2FA delivery',
                    },
                    {
                      title: '0% Owner Margin on WhatsApp & 1000+ App OTP',
                      sub: 'Server 2 & Server 3 wholesale rates with automatic cancel refunds',
                    },
                    {
                      title: 'Wholesale Off on SMM Services',
                      sub: 'Automatic reseller pricing applied across all SMM social growth packages',
                    },
                    {
                      title: 'Manual Reseller API Key Generator Unlocked',
                      sub: 'Generate up to 5 secret ats_ API keys anytime with zero extra fee',
                    },
                  ].map((item, idx) => (
                    <motion.div
                      key={item.title}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + idx * 0.06, duration: 0.22 }}
                      className="flex items-start gap-3 rounded-2xl bg-white/8 border border-white/12 px-4 py-3"
                    >
                      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-fuchsia-500 to-sky-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white leading-snug">{item.title}</div>
                        <div className="text-xs text-indigo-200/80 mt-0.5">{item.sub}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  {userKeys.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowCelebration(false);
                        void handleGenerateKey();
                      }}
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-500 to-sky-500 hover:brightness-110 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-violet-600/35 cursor-pointer whitespace-nowrap"
                    >
                      <KeyRound className="w-4 h-4" />
                      Generate API Key Now
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowCelebration(false);
                      navigateStore('store');
                    }}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white/95 hover:bg-white text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4 text-violet-700" />
                    Shop Wholesale Store
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
