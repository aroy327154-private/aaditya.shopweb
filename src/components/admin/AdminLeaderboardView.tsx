import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Crown,
  Download,
  Eye,
  Gift,
  KeyRound,
  Medal,
  Package,
  Search,
  ShoppingBag,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../store/StoreContext';
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import { DepositRecord, OrderKind, OrderRecord, UserAccount } from '../../types';
import { LiveAmbientBackdrop } from '../store/LiveAmbientBackdrop';

type LeaderboardCategory = 'deposits' | 'buying' | 'orders' | 'balance' | 'api';
type LeaderboardPeriod = 'all' | '30d' | '7d' | 'today';

interface CategoryBreakdown {
  TG: { count: number; spent: number };
  WhatsApp: { count: number; spent: number };
  AppOTP: { count: number; spent: number };
  Digital: { count: number; spent: number };
  SMM: { count: number; spent: number };
}

interface LeaderboardRow {
  user: UserAccount;
  depositedAmount: number;
  depositCount: number;
  spentAmount: number;
  orderCount: number;
  avgOrderValue: number;
  balance: number;
  apiRequests: number;
  activeApiKeys: number;
  topKind: OrderKind | null;
  lastActivity: string;
  breakdown: CategoryBreakdown;
  userOrders: OrderRecord[];
  userDeposits: DepositRecord[];
}

const CATEGORY_TABS: {
  key: LeaderboardCategory;
  label: string;
  metricLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'deposits', label: 'Top Depositors', metricLabel: 'Total Deposited', icon: Wallet },
  { key: 'buying', label: 'Top Buyers', metricLabel: 'Total Buying', icon: ShoppingBag },
  { key: 'orders', label: 'Most Orders', metricLabel: 'Completed Orders', icon: Package },
  { key: 'balance', label: 'Wallet Leaders', metricLabel: 'Wallet Balance', icon: Award },
  { key: 'api', label: 'Top API Users', metricLabel: 'API Requests', icon: KeyRound },
];

const PERIOD_TABS: { key: LeaderboardPeriod; label: string }[] = [
  { key: 'all', label: 'All Time' },
  { key: '30d', label: '30 Days' },
  { key: '7d', label: '7 Days' },
  { key: 'today', label: 'Today' },
];

const KIND_LABELS: Record<OrderKind, string> = {
  TG: 'Telegram',
  WhatsApp: 'WhatsApp',
  AppOTP: 'App OTP',
  Digital: 'Digital Shop',
  SMM: 'SMM',
};

function parseRecordDate(raw: string | undefined): number {
  if (!raw) return 0;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const parsed = Date.parse(normalized);
  if (!Number.isNaN(parsed)) return parsed;
  const fallback = Date.parse(raw);
  return Number.isNaN(fallback) ? 0 : fallback;
}

function isWithinPeriod(dateStr: string | undefined, period: LeaderboardPeriod, nowMs: number, todayPrefix: string): boolean {
  if (period === 'all') return true;
  if (!dateStr) return false;
  if (period === 'today') {
    return dateStr.startsWith(todayPrefix);
  }
  const ts = parseRecordDate(dateStr);
  if (!ts) return false;
  const days = period === '30d' ? 30 : 7;
  return nowMs - ts <= days * 24 * 60 * 60 * 1000;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

const UserAvatarThumb: React.FC<{
  user: UserAccount;
  sizeClass?: string;
  ringClass?: string;
}> = ({ user, sizeClass = 'w-10 h-10 text-sm', ringClass = 'ring-slate-200' }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [user.avatar]);
  const initial = (user.name || user.username || 'U').trim().charAt(0).toUpperCase() || 'U';
  const hasPhoto = Boolean(user.avatar && !failed);

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 ring-2 ${ringClass} bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-display font-bold flex items-center justify-center shadow-xs`}
    >
      {hasPhoto ? (
        <img
          src={user.avatar}
          alt={user.name || user.username}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
};

export const AdminLeaderboardView: React.FC = () => {
  const { adminData, adjustUserBalance, viewAsUser, showToast } = useStore();

  const [category, setCategory] = useState<LeaderboardCategory>('deposits');
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [query, setQuery] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const [inspectUserId, setInspectUserId] = useState<number | null>(null);
  const [rewardUser, setRewardUser] = useState<UserAccount | null>(null);
  const [rewardAmount, setRewardAmount] = useState('100');
  const [rewardBusy, setRewardBusy] = useState(false);

  const rankedRows = useMemo<LeaderboardRow[]>(() => {
    if (!adminData) return [];

    const nowMs = Date.now();
    const todayPrefix = new Date(nowMs).toISOString().slice(0, 10);

    const depositsByUser = new Map<number, DepositRecord[]>();
    for (const dep of adminData.deposits) {
      const list = depositsByUser.get(dep.userId) || [];
      list.push(dep);
      depositsByUser.set(dep.userId, list);
    }

    const ordersByUser = new Map<number, OrderRecord[]>();
    for (const ord of adminData.orders) {
      const list = ordersByUser.get(ord.userId) || [];
      list.push(ord);
      ordersByUser.set(ord.userId, list);
    }

    const apiStatsByUser = new Map<number, { requests: number; activeKeys: number; lastUsed: string }>();
    for (const key of adminData.apikeys || []) {
      const prev = apiStatsByUser.get(key.owner) || { requests: 0, activeKeys: 0, lastUsed: '' };
      prev.requests += Number(key.totalRequests || 0);
      if (key.status === 'active') prev.activeKeys += 1;
      if (key.lastUsedAt && parseRecordDate(key.lastUsedAt) > parseRecordDate(prev.lastUsed)) {
        prev.lastUsed = key.lastUsedAt;
      }
      apiStatsByUser.set(key.owner, prev);
    }

    const rows: LeaderboardRow[] = adminData.users.map((user) => {
      const allUserDeposits = depositsByUser.get(user.id) || [];
      const periodDeposits = allUserDeposits.filter(
        (d) => d.status === 'success' && !d.isRedeem && isWithinPeriod(d.date, period, nowMs, todayPrefix),
      );
      const depositSumFromLogs = periodDeposits.reduce((sum, d) => sum + Number(d.amount || 0), 0);
      const depositedAmount =
        period === 'all' ? Math.max(Number(user.deposited || 0), depositSumFromLogs) : depositSumFromLogs;

      const allUserOrders = ordersByUser.get(user.id) || [];
      const periodOrders = allUserOrders.filter(
        (o) => o.status !== 'CANCELLED' && isWithinPeriod(o.date, period, nowMs, todayPrefix),
      );

      const breakdown: CategoryBreakdown = {
        TG: { count: 0, spent: 0 },
        WhatsApp: { count: 0, spent: 0 },
        AppOTP: { count: 0, spent: 0 },
        Digital: { count: 0, spent: 0 },
        SMM: { count: 0, spent: 0 },
      };

      let spentAmount = 0;
      for (const ord of periodOrders) {
        const price = Number(ord.price || 0);
        spentAmount += price;
        if (breakdown[ord.kind]) {
          breakdown[ord.kind].count += 1;
          breakdown[ord.kind].spent += price;
        }
      }

      let topKind: OrderKind | null = null;
      let topKindSpent = -1;
      (Object.keys(breakdown) as OrderKind[]).forEach((k) => {
        if (breakdown[k].count > 0 && breakdown[k].spent > topKindSpent) {
          topKindSpent = breakdown[k].spent;
          topKind = k;
        }
      });

      const apiStat = apiStatsByUser.get(user.id) || { requests: 0, activeKeys: 0, lastUsed: '' };

      let latestTs = parseRecordDate(user.joined);
      let lastActivity = user.joined || '';
      for (const o of allUserOrders) {
        const ts = parseRecordDate(o.date);
        if (ts > latestTs) {
          latestTs = ts;
          lastActivity = o.date;
        }
      }
      for (const d of allUserDeposits) {
        const ts = parseRecordDate(d.date);
        if (ts > latestTs) {
          latestTs = ts;
          lastActivity = d.date;
        }
      }
      if (apiStat.lastUsed) {
        const ts = parseRecordDate(apiStat.lastUsed);
        if (ts > latestTs) {
          latestTs = ts;
          lastActivity = apiStat.lastUsed;
        }
      }

      const orderCount = periodOrders.length;
      return {
        user,
        depositedAmount,
        depositCount: periodDeposits.length,
        spentAmount,
        orderCount,
        avgOrderValue: orderCount > 0 ? spentAmount / orderCount : 0,
        balance: Number(user.balance || 0),
        apiRequests: apiStat.requests,
        activeApiKeys: apiStat.activeKeys,
        topKind,
        lastActivity,
        breakdown,
        userOrders: periodOrders.slice().sort((a, b) => parseRecordDate(b.date) - parseRecordDate(a.date)),
        userDeposits: periodDeposits.slice().sort((a, b) => parseRecordDate(b.date) - parseRecordDate(a.date)),
      };
    });

    const metricOf = (r: LeaderboardRow): number => {
      switch (category) {
        case 'deposits':
          return r.depositedAmount;
        case 'buying':
          return r.spentAmount;
        case 'orders':
          return r.orderCount;
        case 'balance':
          return r.balance;
        case 'api':
          return r.apiRequests;
      }
    };

    return rows.sort((a, b) => {
      const diff = metricOf(b) - metricOf(a);
      if (diff !== 0) return diff;
      const spendDiff = b.spentAmount - a.spentAmount;
      if (spendDiff !== 0) return spendDiff;
      const depDiff = b.depositedAmount - a.depositedAmount;
      if (depDiff !== 0) return depDiff;
      return a.user.id - b.user.id;
    });
  }, [adminData, category, period]);

  if (!adminData) return null;

  const getPrimaryValue = (row: LeaderboardRow): number => {
    switch (category) {
      case 'deposits':
        return row.depositedAmount;
      case 'buying':
        return row.spentAmount;
      case 'orders':
        return row.orderCount;
      case 'balance':
        return row.balance;
      case 'api':
        return row.apiRequests;
    }
  };

  const formatPrimaryValue = (row: LeaderboardRow, compact = false): string => {
    const val = getPrimaryValue(row);
    if (category === 'orders') return `${val} order${val === 1 ? '' : 's'}`;
    if (category === 'api') return `${val.toLocaleString('en-IN')} req`;
    return compact ? formatMoneyCompact(val) : formatMoney(val);
  };

  const topMetricMax = Math.max(1, ...rankedRows.map((r) => getPrimaryValue(r)));
  const top3 = rankedRows.slice(0, 3);
  const top10 = rankedRows.slice(0, 10);
  const top10Deposits = top10.reduce((sum, r) => sum + r.depositedAmount, 0);
  const top10Buying = top10.reduce((sum, r) => sum + r.spentAmount, 0);
  const activeBuyersCount = rankedRows.filter((r) => r.orderCount > 0 || r.depositedAmount > 0).length;
  const champion = top3[0] || null;
  const activeCategoryMeta = CATEGORY_TABS.find((t) => t.key === category) || CATEGORY_TABS[0];

  const rankIndexMap = new Map<number, number>();
  rankedRows.forEach((row, idx) => rankIndexMap.set(row.user.id, idx + 1));

  const trimmedQuery = query.trim().toLowerCase();
  const filteredRows = rankedRows.filter((row) => {
    if (onlyActive && getPrimaryValue(row) <= 0) return false;
    if (!trimmedQuery) return true;
    return (
      row.user.name.toLowerCase().includes(trimmedQuery) ||
      row.user.username.toLowerCase().includes(trimmedQuery) ||
      row.user.email.toLowerCase().includes(trimmedQuery) ||
      String(row.user.id).includes(trimmedQuery)
    );
  });

  const inspectedRow = inspectUserId ? rankedRows.find((r) => r.user.id === inspectUserId) || null : null;

  const handleExportCsv = () => {
    const headers = [
      'Rank',
      'User ID',
      'Name',
      'Username',
      'Email',
      'Total Deposited (INR)',
      'Verified Deposits',
      'Total Buying (INR)',
      'Orders',
      'Wallet Balance (INR)',
      'API Requests',
      'Top Category',
    ];
    const csvLines = [
      headers.map(escapeCsvCell).join(','),
      ...filteredRows.map((row) =>
        [
          rankIndexMap.get(row.user.id) || '',
          row.user.id,
          row.user.name,
          row.user.username ? `@${row.user.username}` : '',
          row.user.email,
          row.depositedAmount.toFixed(2),
          row.depositCount,
          row.spentAmount.toFixed(2),
          row.orderCount,
          row.balance.toFixed(2),
          row.apiRequests,
          row.topKind ? KIND_LABELS[row.topKind] : '-',
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `leaderboard-${category}-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Leaderboard CSV downloaded');
  };

  const handleSubmitReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardUser) return;
    const numeric = Number(rewardAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast('Enter a valid positive bonus amount', 'err');
      return;
    }
    setRewardBusy(true);
    try {
      await adjustUserBalance(rewardUser.id, `+${numeric}`);
      setRewardUser(null);
      setRewardAmount('100');
    } finally {
      setRewardBusy(false);
    }
  };

  // Arrange podium visually as [2nd, 1st, 3rd] on desktop while preserving 1st-first reading on mobile
  const podiumEntries: { row: LeaderboardRow; rank: 1 | 2 | 3; orderClass: string }[] = [];
  if (top3[1]) podiumEntries.push({ row: top3[1], rank: 2, orderClass: 'order-2 lg:order-1 lg:mt-6' });
  if (top3[0]) podiumEntries.push({ row: top3[0], rank: 1, orderClass: 'order-1 lg:order-2' });
  if (top3[2]) podiumEntries.push({ row: top3[2], rank: 3, orderClass: 'order-3 lg:order-3 lg:mt-8' });

  return (
    <div className="space-y-6">
      {/* Executive Leaderboard Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#04120e] text-white p-6 sm:p-7 shadow-[0_24px_48px_-24px_rgba(4,18,14,0.72)] border border-emerald-500/20">
        <LiveAmbientBackdrop variant="hero" className="absolute inset-0 w-full h-full" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              User Leaderboard
            </h1>
            <p className="text-sm text-emerald-100/75">
              Live rankings of your top depositors, highest buyers, bulk order leaders, wallet holders, and Reseller API users.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 backdrop-blur-md text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <div className="text-xs text-emerald-200/70">Current #1 ({activeCategoryMeta.label})</div>
            <div className="font-display text-lg font-bold text-white mt-1 truncate">
              {champion ? champion.user.name : 'No users yet'}
            </div>
            <div className="text-xs text-emerald-300 font-mono tabular-nums mt-0.5">
              {champion ? formatPrimaryValue(champion) : '—'}
            </div>
          </div>

          <div>
            <div className="text-xs text-emerald-200/70">Top 10 Deposits</div>
            <div className="font-display text-lg font-bold text-white mt-1 font-mono tabular-nums">
              {formatMoneyCompact(top10Deposits)}
            </div>
            <div className="text-xs text-emerald-100/65 mt-0.5">
              {PERIOD_TABS.find((p) => p.key === period)?.label}
            </div>
          </div>

          <div>
            <div className="text-xs text-emerald-200/70">Top 10 Buying Volume</div>
            <div className="font-display text-lg font-bold text-white mt-1 font-mono tabular-nums">
              {formatMoneyCompact(top10Buying)}
            </div>
            <div className="text-xs text-emerald-100/65 mt-0.5">
              Across TG, WA, OTP, Digital &amp; SMM
            </div>
          </div>

          <div>
            <div className="text-xs text-emerald-200/70">Active Transacting Users</div>
            <div className="font-display text-lg font-bold text-white mt-1 font-mono tabular-nums">
              {activeBuyersCount} / {adminData.users.length}
            </div>
            <div className="text-xs text-emerald-100/65 mt-0.5">
              With deposits or purchases
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar: Ranking Categories + Timeframe */}
      <div className="admin-card rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar">
          {CATEGORY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start xl:self-auto">
          {PERIOD_TABS.map((p) => {
            const active = period === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top 3 Champions Podium */}
      {podiumEntries.length > 0 && (
        <section aria-label="Top 3 Ranked Users" className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {podiumEntries.map(({ row, rank, orderClass }) => {
            const isFirst = rank === 1;
            const isSecond = rank === 2;
            const ringClass = isFirst
              ? 'ring-amber-400'
              : isSecond
                ? 'ring-slate-300'
                : 'ring-orange-300';
            const cardFrame = isFirst
              ? 'bg-gradient-to-b from-amber-50/85 via-white to-white border-amber-300/80 shadow-[0_20px_38px_-22px_rgba(217,119,6,0.45)]'
              : 'admin-card';
            const rankTextColor = isFirst
              ? 'text-amber-700'
              : isSecond
                ? 'text-slate-600'
                : 'text-orange-700';

            return (
              <div
                key={row.user.id}
                className={`${orderClass} ${cardFrame} rounded-2xl border p-5 flex flex-col gap-4 transition-all`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className={`inline-flex items-center gap-1.5 text-xs font-bold ${rankTextColor}`}>
                    {isFirst ? (
                      <Crown className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Medal className={`w-4 h-4 ${isSecond ? 'text-slate-400' : 'text-orange-500'}`} />
                    )}
                    <span className="font-mono tabular-nums">Rank #{rank}</span>
                  </div>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">ID #{row.user.id}</span>
                </div>

                <div className="flex items-center gap-3.5 min-w-0">
                  <UserAvatarThumb
                    user={row.user}
                    sizeClass={isFirst ? 'w-14 h-14 text-lg' : 'w-12 h-12 text-base'}
                    ringClass={ringClass}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-bold text-base text-slate-900 truncate">
                      {row.user.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {row.user.username ? `@${row.user.username}` : row.user.email}
                      {row.topKind ? ` · ${KIND_LABELS[row.topKind]}` : ''}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <div className="text-xs text-slate-500">{activeCategoryMeta.metricLabel}</div>
                  <div className="font-display text-2xl font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                    {formatPrimaryValue(row)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                    <span>Dep {formatMoneyCompact(row.depositedAmount)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Buy {formatMoneyCompact(row.spentAmount)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{row.orderCount} orders</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRewardUser(row.user);
                      setRewardAmount('100');
                    }}
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Reward Bonus
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectUserId(row.user.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Ranked Table */}
      <section className="admin-card rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Full Rankings · {activeCategoryMeta.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filteredRows.length} of {rankedRows.length} users
              {category === 'balance' || category === 'api'
                ? ' · Wallet balance & API usage reflect live totals'
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyActive}
                onChange={(e) => setOnlyActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Hide zero-activity
            </label>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, @user, email, ID..."
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="font-display font-semibold text-slate-900">No ranked users match your filters</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Try switching the timeframe to All Time or clearing your search query.
            </p>
            {(query || onlyActive || period !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOnlyActive(false);
                  setPeriod('all');
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Rank</th>
                  <th className="py-3 px-4 whitespace-nowrap">User</th>
                  <th className="py-3 px-4 whitespace-nowrap">{activeCategoryMeta.metricLabel}</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Deposited</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Total Buying</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Orders</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Wallet</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => {
                  const rank = rankIndexMap.get(row.user.id) || 0;
                  const val = getPrimaryValue(row);
                  const barPct = val > 0 ? Math.max(4, Math.round((val / topMetricMax) * 100)) : 0;

                  return (
                    <tr
                      key={row.user.id}
                      className="hover:bg-emerald-50/40 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums">
                        <span
                          className={`font-bold ${
                            rank === 1
                              ? 'text-amber-600'
                              : rank === 2
                                ? 'text-slate-600'
                                : rank === 3
                                  ? 'text-orange-600'
                                  : 'text-slate-400'
                          }`}
                        >
                          #{rank}
                        </span>
                      </td>

                      <td className="py-3 px-4 min-w-[220px]">
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatarThumb
                            user={row.user}
                            sizeClass="w-9 h-9 text-xs"
                            ringClass={rank <= 3 ? 'ring-amber-300' : 'ring-slate-200'}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate max-w-[190px]">
                              {row.user.name}
                            </div>
                            <div className="text-xs text-slate-500 truncate max-w-[210px]">
                              {row.user.username ? `@${row.user.username}` : row.user.email}
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">#{row.user.id}</span>
                              {row.user.banned && <span className="text-red-600 font-medium"> · Banned</span>}
                              {row.user.frozen && !row.user.banned && (
                                <span className="text-amber-600 font-medium"> · Frozen</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 min-w-[170px]">
                        <div className="font-mono tabular-nums font-bold text-emerald-700 text-xs sm:text-sm">
                          {formatPrimaryValue(row)}
                        </div>
                        <div className="mt-1.5 h-1.5 w-full max-w-[140px] rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {formatMoney(row.depositedAmount)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.depositCount} txn{row.depositCount === 1 ? '' : 's'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {formatMoney(row.spentAmount)}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {row.topKind ? KIND_LABELS[row.topKind] : 'No buys'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">{row.orderCount}</div>
                        <div className="text-[11px] text-slate-400">
                          {row.orderCount > 0 ? `Avg ${formatMoneyCompact(row.avgOrderValue)}` : '—'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right font-mono tabular-nums">
                        <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {formatMoney(row.balance)}
                        </div>
                        {row.apiRequests > 0 && (
                          <div className="text-[11px] text-indigo-600">
                            {row.apiRequests.toLocaleString('en-IN')} API
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setRewardUser(row.user);
                              setRewardAmount('100');
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            title="Credit leaderboard bonus"
                          >
                            <Gift className="w-3.5 h-3.5" />
                            Reward
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectUserId(row.user.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            onClick={() => void viewAsUser(row.user.id)}
                            className="min-h-[34px] w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center transition-colors cursor-pointer"
                            title="View storefront as this user"
                            aria-label={`View as ${row.user.name}`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Reward Bonus Modal */}
      <AnimatePresence>
        {rewardUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !rewardBusy && setRewardUser(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Gift className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-display font-bold text-slate-900">Send Leaderboard Bonus</h3>
                </div>
                <button
                  type="button"
                  disabled={rewardBusy}
                  onClick={() => setRewardUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close bonus modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={(e) => void handleSubmitReward(e)} className="p-5 space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <UserAvatarThumb user={rewardUser} sizeClass="w-10 h-10 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-900 truncate">{rewardUser.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {rewardUser.email} · Current Balance{' '}
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatMoney(rewardUser.balance)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Bonus Amount to Credit (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={rewardAmount}
                    onChange={(e) => setRewardAmount(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:border-emerald-500"
                    placeholder="100"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[50, 100, 250, 500, 1000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRewardAmount(String(preset))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                          rewardAmount === String(preset)
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        +₹{preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={rewardBusy}
                    onClick={() => setRewardUser(null)}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={rewardBusy}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {rewardBusy ? 'Crediting…' : `Credit +₹${rewardAmount || 0}`}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* User Activity Breakdown Inspector Modal */}
      <AnimatePresence>
        {inspectedRow && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setInspectUserId(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[86vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatarThumb user={inspectedRow.user} sizeClass="w-11 h-11 text-sm" ringClass="ring-emerald-300" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-slate-900 truncate">
                      {inspectedRow.user.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      Rank #{rankIndexMap.get(inspectedRow.user.id)} ·{' '}
                      {inspectedRow.user.username ? `@${inspectedRow.user.username}` : inspectedRow.user.email} · ID #
                      {inspectedRow.user.id}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectUserId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close user inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5">
                {/* Key Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[11px] text-slate-500">Total Deposited</div>
                    <div className="font-mono tabular-nums font-bold text-base text-slate-900 mt-0.5">
                      {formatMoney(inspectedRow.depositedAmount)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[11px] text-slate-500">Total Buying</div>
                    <div className="font-mono tabular-nums font-bold text-base text-emerald-700 mt-0.5">
                      {formatMoney(inspectedRow.spentAmount)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[11px] text-slate-500">Wallet Balance</div>
                    <div className="font-mono tabular-nums font-bold text-base text-slate-900 mt-0.5">
                      {formatMoney(inspectedRow.balance)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[11px] text-slate-500">API Requests</div>
                    <div className="font-mono tabular-nums font-bold text-base text-indigo-700 mt-0.5">
                      {inspectedRow.apiRequests.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Buying Breakdown by Service */}
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 mb-2.5">
                    Buying Breakdown ({PERIOD_TABS.find((p) => p.key === period)?.label})
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(Object.keys(inspectedRow.breakdown) as OrderKind[]).map((kind) => {
                      const stat = inspectedRow.breakdown[kind];
                      return (
                        <div key={kind} className="rounded-xl border border-slate-200/80 p-3 bg-white">
                          <div className="text-[11px] text-slate-500">{KIND_LABELS[kind]}</div>
                          <div className="font-mono tabular-nums font-bold text-sm text-slate-900 mt-1">
                            {formatMoneyCompact(stat.spent)}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                            {stat.count} order{stat.count === 1 ? '' : 's'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recent Purchases */}
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 mb-2">
                    Recent Orders ({inspectedRow.userOrders.length})
                  </h4>
                  {inspectedRow.userOrders.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3">No orders in this timeframe.</div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                      {inspectedRow.userOrders.slice(0, 6).map((ord) => (
                        <div key={ord.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {KIND_LABELS[ord.kind]} · {ord.name || ord.country || ord.id}
                            </div>
                            <div className="text-slate-400 font-mono tabular-nums">
                              {ord.date} · {ord.status}
                            </div>
                          </div>
                          <div className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                            {formatMoney(ord.price)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Verified Deposits */}
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 mb-2">
                    Recent Verified Deposits ({inspectedRow.userDeposits.length})
                  </h4>
                  {inspectedRow.userDeposits.length === 0 ? (
                    <div className="text-xs text-slate-500 py-3">No verified deposits in this timeframe.</div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                      {inspectedRow.userDeposits.slice(0, 5).map((dep) => (
                        <div key={dep.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {dep.method} · UTR {dep.utr}
                            </div>
                            <div className="text-slate-400 font-mono tabular-nums">{dep.date}</div>
                          </div>
                          <div className="font-mono tabular-nums font-bold text-emerald-700 shrink-0">
                            +{formatMoney(dep.amount)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const u = inspectedRow.user;
                    setInspectUserId(null);
                    void viewAsUser(u.id);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View as User
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const u = inspectedRow.user;
                      setInspectUserId(null);
                      setRewardUser(u);
                      setRewardAmount('100');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Reward Bonus
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectUserId(null)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Close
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
