import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Copy,
  CreditCard,
  Crown,
  Download,
  Gift,
  ImagePlus,
  KeyRound,
  LogOut,
  MessageSquare,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  User as UserIcon,
  Wallet as WalletIcon,
  Zap,
} from 'lucide-react';
import { useStore } from '../../store/StoreContext';
import { formatMoney, formatMoneyCompact } from '../../lib/format';
import { SupportTicket, TicketMessage } from '../../types';
import { LiveAmbientBackdrop } from './LiveAmbientBackdrop';

export const DepositView: React.FC = () => {
  const { userState, navigateStore, submitDeposit, showToast } = useStore();
  const [method, setMethod] = useState<'upi' | 'fampay' | 'bharatpe' | 'usdt'>('upi');
  const [amount, setAmount] = useState<string>('500');
  const [utr, setUtr] = useState<string>('');
  const [screenshot, setScreenshot] = useState<string>('');
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [compressingShot, setCompressingShot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [generatedQr, setGeneratedQr] = useState<string>('');
  const shotInputRef = useRef<HTMLInputElement | null>(null);

  const p = userState?.payments;
  const usdtRate = userState?.settings.usdtRate || 92;
  const isFampayAuto = Boolean(userState?.imapAutoVerifyEnabled);
  const isBharatpeAuto = Boolean(userState?.bharatpeAutoVerifyEnabled);

  const enabledMethods = useMemo(() => {
    const normalizeRange = (rawMin: number | undefined, rawMax: number | undefined, dMin: number, dMax: number) => {
      const min = Number.isFinite(Number(rawMin)) && Number(rawMin) >= 1 ? Number(rawMin) : dMin;
      const max = Number.isFinite(Number(rawMax)) && Number(rawMax) >= min ? Number(rawMax) : Math.max(min, dMax);
      return { min, max };
    };
    const manualRange = normalizeRange(p?.manualMin, p?.manualMax, 10, 50000);
    const fampayRange = normalizeRange(p?.fampayMin, p?.fampayMax, 10, 50000);
    const bharatpeRange = normalizeRange(p?.bharatpeMin, p?.bharatpeMax, 10, 50000);
    const usdtRange = normalizeRange(p?.usdtMin, p?.usdtMax, 100, 500000);

    const parsedAmt = parseFloat(amount) || 0;

    const all = [
      {
        id: 'upi' as const,
        title: 'UPI Manual',
        sub: 'Any UPI app · Admin verification',
        min: manualRange.min,
        max: manualRange.max,
        icon: WalletIcon,
        enabled: Boolean(p?.manualEnabled),
        customQr: p?.manualQr || '',
        qrPayload: p?.manualUpi
          ? `upi://pay?pa=${encodeURIComponent(p.manualUpi)}&pn=${encodeURIComponent(p.manualName || 'AadityaTg.Store')}&am=${encodeURIComponent(String(parsedAmt))}&cu=INR`
          : '',
      },
      {
        id: 'fampay' as const,
        title: 'Fampay UPI',
        sub: isFampayAuto ? 'Instant Auto UTR Verification' : 'Submit UTR / Payment ID',
        min: fampayRange.min,
        max: fampayRange.max,
        icon: Zap,
        enabled: Boolean(p?.fampayEnabled),
        customQr: p?.fampayQr || '',
        qrPayload: p?.fampayUpi
          ? `upi://pay?pa=${encodeURIComponent(p.fampayUpi)}&pn=${encodeURIComponent(p.fampayName || 'AadityaTg.Store')}&am=${encodeURIComponent(String(parsedAmt))}&cu=INR`
          : '',
      },
      {
        id: 'bharatpe' as const,
        title: 'BharatPe UPI',
        sub: isBharatpeAuto ? 'Instant Auto UTR Verification' : 'Submit UTR for verification',
        min: bharatpeRange.min,
        max: bharatpeRange.max,
        icon: Smartphone,
        enabled: Boolean(p?.bharatpeEnabled),
        customQr: p?.bharatpeQr || '',
        qrPayload: p?.bharatpeUpi
          ? `upi://pay?pa=${encodeURIComponent(p.bharatpeUpi)}&pn=${encodeURIComponent('AadityaTg.Store')}&am=${encodeURIComponent(String(parsedAmt))}&cu=INR`
          : '',
      },
      {
        id: 'usdt' as const,
        title: 'USDT (TRC20)',
        sub: `Rate ₹${usdtRate} / USDT · Admin verify`,
        min: usdtRange.min,
        max: usdtRange.max,
        icon: CreditCard,
        enabled: Boolean(p?.usdtEnabled),
        customQr: p?.usdtQr || '',
        qrPayload: p?.usdtAddr || '',
      },
    ];
    return all.filter((m) => m.enabled);
  }, [p, usdtRate, amount, isFampayAuto, isBharatpeAuto]);

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.some((m) => m.id === method)) {
      setMethod(enabledMethods[0].id);
    }
  }, [enabledMethods, method]);

  const activeMethod = enabledMethods.find((m) => m.id === method) || enabledMethods[0];
  const isSelectedAutoMethod =
    (activeMethod?.id === 'fampay' && isFampayAuto) ||
    (activeMethod?.id === 'bharatpe' && isBharatpeAuto);

  const amountPresets = useMemo(() => {
    if (!activeMethod) return ['100', '500', '1000', '2000'];
    const base = [100, 500, 1000, 2000, 5000].filter(
      (val) => val >= activeMethod.min && val <= activeMethod.max,
    );
    if (base.length >= 2) return base.slice(0, 4).map(String);
    const dynamic = Array.from(
      new Set([
        activeMethod.min,
        Math.min(activeMethod.max, Math.round(activeMethod.min * 2)),
        Math.min(activeMethod.max, Math.round(activeMethod.min * 5)),
        activeMethod.max,
      ]),
    )
      .filter((val) => val >= activeMethod.min && val <= activeMethod.max)
      .sort((a, b) => a - b)
      .slice(0, 4);
    return dynamic.map(String);
  }, [activeMethod]);

  const handleSelectMethod = (m: (typeof enabledMethods)[number]) => {
    setMethod(m.id);
    const current = parseFloat(amount) || 0;
    if (current < m.min) setAmount(String(m.min));
    else if (current > m.max) setAmount(String(m.max));
  };

  useEffect(() => {
    let active = true;
    if (!activeMethod || activeMethod.customQr || !activeMethod.qrPayload) {
      setGeneratedQr('');
      return () => {
        active = false;
      };
    }
    QRCode.toDataURL(activeMethod.qrPayload, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setGeneratedQr(url);
      })
      .catch(() => {
        if (active) setGeneratedQr('');
      });
    return () => {
      active = false;
    };
  }, [activeMethod]);

  const activeQrSrc = activeMethod?.customQr || generatedQr;

  const copyDetail = (val: string, label: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    showToast(`${label} copied`);
  };

  const handleDownloadQr = () => {
    if (!activeQrSrc || !activeMethod) return;
    const link = document.createElement('a');
    link.href = activeQrSrc;
    link.download = `${activeMethod.id}-payment-qr.png`;
    link.click();
  };

  const handleScreenshotPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, or WebP)', 'err');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Image is too large (max 10 MB)', 'err');
      return;
    }
    setCompressingShot(true);
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        setCompressingShot(false);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxSide = 900;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxSide || h > maxSide) {
            const ratio = Math.min(maxSide / w, maxSide / h);
            w = Math.max(1, Math.round(w * ratio));
            h = Math.max(1, Math.round(h * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const compressed = canvas.toDataURL('image/jpeg', 0.78);
            setScreenshot(compressed);
            setScreenshotName(file.name);
          } else {
            setScreenshot(rawDataUrl);
            setScreenshotName(file.name);
          }
        } catch {
          showToast('Could not process screenshot image', 'err');
        } finally {
          setCompressingShot(false);
        }
      };
      img.onerror = () => {
        setCompressingShot(false);
        showToast('Could not read image file', 'err');
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      setCompressingShot(false);
      showToast('Could not read image file', 'err');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod) return;
    const num = parseFloat(amount) || 0;
    if (num < activeMethod.min) {
      showToast(`Minimum deposit for ${activeMethod.title} is ${formatMoneyCompact(activeMethod.min)}`, 'err');
      return;
    }
    if (num > activeMethod.max) {
      showToast(`Maximum deposit for ${activeMethod.title} is ${formatMoneyCompact(activeMethod.max)}`, 'err');
      return;
    }
    setSubmitting(true);
    const ok = await submitDeposit(
      activeMethod.title,
      num,
      utr,
      screenshot || undefined,
    );
    setSubmitting(false);
    if (ok) {
      navigateStore('wallet');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigateStore('wallet')}
          className="w-11 h-11 rounded-xl glass-card glass-card-interactive flex items-center justify-center shrink-0"
          aria-label="Back to wallet"
        >
          <ArrowLeft className="w-5 h-5 text-slate-700 dark:text-slate-300" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Add Funds</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Scan QR or copy payment ID and submit your UTR / TXID</p>
        </div>
      </div>

      {enabledMethods.length === 0 ? (
        <div className="glass-card rounded-2xl p-8 text-center space-y-4">
          <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            No payment methods are active right now
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Deposits are temporarily paused by the store admin. You can redeem a gift code or reach out to support.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigateStore('redeem')}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm"
            >
              Redeem Code
            </button>
            <button
              type="button"
              onClick={() => navigateStore('support')}
              className="min-h-[42px] px-5 py-2 rounded-xl glass-card hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold"
            >
              Contact Support
            </button>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-12 gap-5">
          <div className="md:col-span-5 space-y-2.5">
            {enabledMethods.map((m) => {
              const Icon = m.icon;
              const isSelected = activeMethod?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSelectMethod(m)}
                  className={`w-full rounded-2xl p-4 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-br from-blue-50/90 via-white/85 to-cyan-50/75 dark:from-blue-950/70 dark:via-slate-900/90 dark:to-indigo-950/70 backdrop-blur-xl border border-blue-500/80 shadow-[0_14px_30px_-14px_rgba(37,99,235,0.35)]'
                      : 'glass-card glass-card-interactive'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm'
                        : 'bg-slate-900/5 dark:bg-slate-800/75 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">{m.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">{m.sub}</div>
                    <div className="text-[11px] font-mono text-blue-700/90 dark:text-sky-400 mt-1 tabular-nums">
                      Min {formatMoneyCompact(m.min)} · Max {formatMoneyCompact(m.max)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="md:col-span-7 glass-card rounded-2xl p-6 space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Amount (₹)</label>
                {activeMethod && (
                  <span className="text-xs font-mono text-blue-700 dark:text-sky-400 tabular-nums">
                    Min {formatMoneyCompact(activeMethod.min)} · Max {formatMoneyCompact(activeMethod.max)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {amountPresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(preset)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer ${
                      amount === preset
                        ? 'btn-premium text-white'
                        : 'bg-white/75 dark:bg-slate-900/75 border border-white/90 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
                  setAmount(clean === '' ? '' : clean.replace(/^0+(?=\d)/, ''));
                }}
                placeholder={`Enter amount (${formatMoneyCompact(activeMethod?.min ?? 10)} – ${formatMoneyCompact(activeMethod?.max ?? 50000)})`}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl glass-input border border-slate-200/90 dark:border-slate-700/75 text-sm font-mono focus:outline-none"
              />
            </div>

            {activeQrSrc && (
              <div className="rounded-2xl border border-white/90 bg-white/55 dark:bg-slate-900/60 backdrop-blur-md p-4 flex flex-col items-center text-center gap-3 shadow-2xs">
                <div className="bg-white dark:bg-slate-900/85 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/75 shadow-xs">
                  <img
                    src={activeQrSrc}
                    alt={`${activeMethod?.title} QR Code`}
                    className="w-44 h-44 object-contain"
                  />
                </div>
                <div className="flex items-center justify-between w-full gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {activeMethod?.customQr
                      ? 'Scan QR code to pay'
                      : 'Auto-generated QR for selected amount'}
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-100 dark:hover:bg-slate-700/85 text-slate-700 dark:text-slate-300 font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save QR
                  </button>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-white/85 bg-white/60 dark:bg-slate-900/65 backdrop-blur-md p-4 space-y-2.5 text-sm">
              {activeMethod?.id === 'upi' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">UPI ID</span>
                    <button
                      type="button"
                      onClick={() => copyDetail(p?.manualUpi || '', 'UPI ID')}
                      className="font-mono font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 hover:text-emerald-700"
                    >
                      {p?.manualUpi || 'Not configured in Admin'}
                      {p?.manualUpi && <Copy className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Beneficiary</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{p?.manualName || '—'}</span>
                  </div>
                </>
              )}

              {activeMethod?.id === 'fampay' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Fampay UPI</span>
                    <button
                      type="button"
                      onClick={() => copyDetail(p?.fampayUpi || '', 'Fampay UPI')}
                      className="font-mono font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 hover:text-emerald-700"
                    >
                      {p?.fampayUpi || 'Not configured in Admin'}
                      {p?.fampayUpi && <Copy className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Display Name</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{p?.fampayName || '—'}</span>
                  </div>
                </>
              )}

              {activeMethod?.id === 'bharatpe' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">BharatPe UPI</span>
                    <button
                      type="button"
                      onClick={() => copyDetail(p?.bharatpeUpi || '', 'BharatPe UPI')}
                      className="font-mono font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 hover:text-emerald-700"
                    >
                      {p?.bharatpeUpi || 'Not configured'}
                      {p?.bharatpeUpi && <Copy className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>Merchant ID</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{p?.bharatpeMid || '—'}</span>
                  </div>
                </>
              )}

              {activeMethod?.id === 'usdt' && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">Address ({p?.usdtNet || 'TRC20'})</span>
                    <button
                      type="button"
                      onClick={() => copyDetail(p?.usdtAddr || '', 'USDT Address')}
                      className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate inline-flex items-center gap-1.5 hover:text-emerald-700"
                    >
                      {p?.usdtAddr || 'Not set'}
                      {p?.usdtAddr && <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Estimated USDT</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {((parseFloat(amount) || 0) / usdtRate).toFixed(2)} USDT
                    </span>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {activeMethod?.id === 'usdt'
                  ? 'Transaction Hash (TXID)'
                  : activeMethod?.id === 'fampay'
                    ? 'FamPay UTR / Payment ID'
                    : 'UTR / 12-Digit Reference Number'}
              </label>
              <input
                type="text"
                required
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder={
                  activeMethod?.id === 'usdt'
                    ? '0x...'
                    : activeMethod?.id === 'fampay'
                      ? 'Enter 12-digit UTR or FamPay Payment ID (e.g. FMP...)'
                      : 'Enter 12-digit UTR number'
                }
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl glass-input border border-slate-200/90 dark:border-slate-700/75 text-sm font-mono focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Screenshot <span className="text-xs font-normal text-slate-400">(Proof of payment)</span>
              </label>
              <input
                ref={shotInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleScreenshotPick}
                className="hidden"
              />
              {screenshot ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-500/15 p-3 flex items-center gap-3">
                  <img
                    src={screenshot}
                    alt="Payment screenshot preview"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {screenshotName || 'Payment screenshot attached'}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                      Ready to submit with your UTR
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => shotInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/85 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScreenshot('');
                        setScreenshotName('');
                        if (shotInputRef.current) shotInputRef.current.value = '';
                      }}
                      className="p-1.5 rounded-lg bg-white dark:bg-slate-900/85 border border-red-200 dark:border-red-500/35 hover:bg-red-50 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 cursor-pointer"
                      aria-label="Remove screenshot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={compressingShot}
                  onClick={() => shotInputRef.current?.click()}
                  className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-600/80 hover:border-emerald-500 bg-white/70 dark:bg-slate-900/70 hover:bg-emerald-50/40 text-slate-600 dark:text-slate-300 hover:text-emerald-800 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-emerald-600" />
                  <span>{compressingShot ? 'Processing screenshot…' : 'Upload Payment Screenshot'}</span>
                </button>
              )}
            </div>

            {activeMethod?.id === 'fampay' && isFampayAuto ? (
              <div className="rounded-xl bg-emerald-50/85 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                FamPay Instant Auto-Verification is active — pay the exact amount and enter your 12-digit UTR or FamPay Payment ID. Your wallet will credit automatically once verified (one-time per payment).
              </div>
            ) : activeMethod?.id === 'bharatpe' && isBharatpeAuto ? (
              <div className="rounded-xl bg-emerald-50/85 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                BharatPe Instant Auto-Verification is active — enter your exact 12-digit UTR after paying and your wallet will credit automatically once confirmed.
              </div>
            ) : activeMethod?.id === 'upi' || activeMethod?.id === 'usdt' ? (
              <div className="rounded-xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                Manual Admin Verification — after paying, enter your UTR / TXID and upload your payment screenshot. Our admin team will verify and credit your wallet shortly.
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || compressingShot}
              className="w-full min-h-[48px] py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-semibold text-sm shadow-[0_12px_24px_-8px_rgba(5,150,105,0.55)] transition-all active:scale-[0.98] cursor-pointer"
            >
              {submitting
                ? isSelectedAutoMethod
                  ? 'Verifying Payment…'
                  : 'Submitting…'
                : isSelectedAutoMethod
                  ? 'Submit & Verify Payment'
                  : 'Submit for Admin Verification'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export const WalletView: React.FC = () => {
  const { currentUser, userState, navigateStore, verifyDepositViaImap } = useStore();
  const [filter, setFilter] = useState<'all' | 'recharge' | 'purchase' | 'redeem'>('all');

  const isMethodAutoVerifiable = (methodName: string): boolean => {
    const m = methodName.toLowerCase();
    if (m.includes('fampay')) return Boolean(userState?.imapAutoVerifyEnabled);
    if (m.includes('bharatpe')) return Boolean(userState?.bharatpeAutoVerifyEnabled);
    return false;
  };

  const pendingAutoDeposits = useMemo(
    () =>
      (userState?.deposits || []).filter(
        (d) => d.status === 'pending' && !d.isRedeem && isMethodAutoVerifiable(d.method),
      ),
    [userState?.deposits, userState?.imapAutoVerifyEnabled, userState?.bharatpeAutoVerifyEnabled],
  );

  // Silent automatic re-verification every 6s for pending FamPay / BharatPe deposits (no manual button needed)
  useEffect(() => {
    if (pendingAutoDeposits.length === 0) return;
    let active = true;
    const runCheck = async () => {
      for (const dep of pendingAutoDeposits) {
        if (!active) break;
        await verifyDepositViaImap(dep.id, true);
      }
    };
    const timer = window.setInterval(() => {
      void runCheck();
    }, 6_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [pendingAutoDeposits, verifyDepositViaImap]);

  const items = useMemo(() => {
    const rows: {
      id: string;
      depositId?: number;
      isRedeem?: boolean;
      canAutoVerify?: boolean;
      hasScreenshot?: boolean;
      kind: 'recharge' | 'purchase' | 'redeem';
      label: string;
      amount: number;
      status: string;
      date: string;
    }[] = [];

    (userState?.deposits || []).forEach((d) => {
      rows.push({
        id: `dep-${d.id}`,
        depositId: d.id,
        isRedeem: d.isRedeem,
        canAutoVerify: !d.isRedeem && isMethodAutoVerifiable(d.method),
        hasScreenshot: Boolean(d.screenshot),
        kind: d.isRedeem ? 'redeem' : 'recharge',
        label: d.method,
        amount: d.amount,
        status: d.status,
        date: d.date,
      });
    });

    (userState?.orders || []).forEach((o) => {
      rows.push({
        id: `ord-${o.id}`,
        kind: 'purchase',
        label: o.country || o.name || o.kind,
        amount: -o.price,
        status: o.status,
        date: o.date,
      });
    });

    rows.sort((a, b) => b.date.localeCompare(a.date));
    return filter === 'all' ? rows : rows.filter((r) => r.kind === filter);
  }, [
    userState?.deposits,
    userState?.orders,
    userState?.imapAutoVerifyEnabled,
    userState?.bharatpeAutoVerifyEnabled,
    filter,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Wallet</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Balance and complete transaction ledger</p>
      </div>

      <div className="glass-hero-shell cinema-card-shine rounded-3xl text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <LiveAmbientBackdrop variant="cyber" className="absolute inset-0 w-full h-full" />
        <div className="relative z-10">
          <div className="text-sky-100/90 text-sm font-medium">Available Balance</div>
          <div className="font-display text-3xl sm:text-4xl font-extrabold mt-1.5 tabular-nums tracking-tight">
            {formatMoney(currentUser?.balance)}
          </div>
          <div className="text-xs text-sky-100/80 mt-2 tabular-nums">
            Lifetime deposited: {formatMoney(currentUser?.deposited)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateStore('deposit')}
          className="relative z-10 min-h-[46px] px-6 py-2.5 rounded-xl bg-white/95 text-slate-900 hover:bg-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-4 h-4 text-blue-600" />
          Add Funds
        </button>
      </div>

      <div className="space-y-3.5">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/60 dark:bg-slate-900/65 backdrop-blur-md border border-white/80 dark:border-slate-700/75 shadow-2xs max-w-full overflow-x-auto no-scrollbar">
          {(
            [
              ['all', 'All'],
              ['recharge', 'Recharges'],
              ['purchase', 'Purchases'],
              ['redeem', 'Redeem'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                filter === key
                  ? 'bg-white dark:bg-slate-900/85 text-blue-700 dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="glass-card rounded-2xl overflow-hidden divide-y divide-slate-200/60 dark:divide-slate-700/75">
          {items.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">No transactions yet</div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{item.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                    {item.date} · {item.status}
                    {item.hasScreenshot ? ' · Proof attached' : ''}
                    {item.kind === 'recharge' && !item.isRedeem && item.status === 'pending'
                      ? item.canAutoVerify
                        ? ' · Auto-verifying…'
                        : ' · Under admin review'
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div
                    className={`font-mono font-bold text-sm tabular-nums ${
                      item.amount > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {item.amount > 0 ? '+' : '-'}
                    {formatMoney(Math.abs(item.amount))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const OrdersView: React.FC = () => {
  const { userState, navigateStore, setSelectedOrderId } = useStore();
  const [filter, setFilter] = useState<'all' | 'TG' | 'WhatsApp' | 'AppOTP' | 'Digital' | 'SMM'>('all');

  const orders = useMemo(() => {
    const mine = userState?.orders || [];
    return filter === 'all' ? mine : mine.filter((o) => o.kind === filter);
  }, [userState?.orders, filter]);

  return (
    <div className="space-y-5">
      <div className="glass-hero-shell cinema-card-shine rounded-3xl text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <LiveAmbientBackdrop variant="showcase" className="absolute inset-0 w-full h-full" />
        <div className="relative z-10">
          <div className="text-xs font-semibold text-sky-200">Live Order History</div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">My Orders</h1>
          <p className="text-xs sm:text-sm text-indigo-100/85 mt-0.5">All purchases, digital items, and live OTP activations</p>
        </div>
        <div className="relative z-10 text-xs font-mono font-semibold text-sky-100/90 tabular-nums shrink-0">
          {orders.length} order{orders.length === 1 ? '' : 's'}
        </div>
      </div>

      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/65 dark:bg-slate-900/65 backdrop-blur-md border border-white/80 dark:border-slate-700/75 max-w-full overflow-x-auto no-scrollbar">
        {(
          [
            ['all', 'All'],
            ['TG', 'TG'],
            ['WhatsApp', 'WhatsApp'],
            ['AppOTP', 'App OTP'],
            ['Digital', 'Digital'],
            ['SMM', 'SMM'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              filter === key
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-sky-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200/90 dark:border-slate-700/75 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
        {orders.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">No orders in this category</div>
        ) : (
          orders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                setSelectedOrderId(o.id);
                navigateStore('order-result');
              }}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/85 text-left transition-colors"
            >
              <div className="min-w-0">
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                  {o.country || o.name || o.kind}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono truncate">
                  {o.id} · {o.phone || '—'} · {o.date}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatMoneyCompact(o.price)}
                </div>
                <div
                  className={`text-xs font-semibold mt-0.5 ${
                    o.status === 'DONE' || o.status === 'DELIVERED'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : o.status === 'CANCELLED'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600'
                  }`}
                >
                  {o.status}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

export const RedeemView: React.FC = () => {
  const { navigateStore, redeemGiftCode } = useStore();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const ok = await redeemGiftCode(code);
    setSubmitting(false);
    if (ok) {
      setCode('');
      navigateStore('wallet');
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigateStore('home')}
          className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/85 flex items-center justify-center shrink-0"
          aria-label="Back home"
        >
          <ArrowLeft className="w-5 h-5 text-slate-700 dark:text-slate-300" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Redeem Code</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Enter a gift or promo code to credit your wallet</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
          <Gift className="w-6 h-6" />
        </div>
        <div>
          <label htmlFor="redeem-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Promo Code
          </label>
          <input
            id="redeem-input"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ENTER CODE"
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 font-mono text-sm tracking-widest uppercase focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm transition-all active:scale-[0.98]"
        >
          {submitting ? 'Verifying…' : 'Redeem Code'}
        </button>
      </form>
    </div>
  );
};

export const SupportView: React.FC = () => {
  const {
    currentUser,
    userState,
    navigateStore,
    openTicketChat,
    supportAdminOnline,
    liveWsConnected,
    showToast,
  } = useStore();
  const tickets = userState?.tickets || [];
  const supportUrl = userState?.settings.support;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Support</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Open any ticket for live chat with our support team</p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span
            className={`w-2 h-2 rounded-full ${
              supportAdminOnline
                ? 'bg-emerald-500'
                : liveWsConnected
                  ? 'bg-amber-400'
                  : 'bg-slate-300'
            }`}
          />
          <span>
            {supportAdminOnline
              ? 'Admin Online · Live Chat'
              : liveWsConnected
                ? 'Live Chat Ready'
                : 'Connecting…'}
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 flex items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Your User ID (attach when contacting support)</div>
          <div className="font-mono font-bold text-lg text-slate-900 dark:text-slate-100 mt-0.5">#{currentUser?.id}</div>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(String(currentUser?.id || ''));
            showToast('User ID copied');
          }}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/85 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Copy className="w-4 h-4" />
          Copy ID
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => navigateStore('new-ticket')}
          className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4" />
          New Live Support Chat
        </button>
        {supportUrl && (
          <a
            href={supportUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-[48px] px-5 py-3 rounded-xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/85 text-slate-700 dark:text-slate-300 font-semibold text-sm inline-flex items-center justify-center whitespace-nowrap shrink-0"
          >
            Telegram Support
          </a>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
        {tickets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">No support chats yet</div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start a new ticket to open a live chat directly with an admin.
            </p>
          </div>
        ) : (
          tickets.map((t) => {
            const messages = t.messages || [];
            const lastMsg = messages[messages.length - 1];
            const unread = t.unreadByUser || 0;
            const previewText = lastMsg
              ? `${lastMsg.sender === 'admin' ? 'Support: ' : 'You: '}${lastMsg.text}`
              : t.adminReply || t.message;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => openTicketChat(t.id)}
                className="w-full text-left px-5 py-4 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{t.subject}</span>
                    {unread > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold tabular-nums">
                        {unread} new
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 truncate">{previewText}</div>
                  <div className="text-xs text-slate-400">
                    #{t.id} · {t.cat} · {messages.length || 1} msg{(messages.length || 1) === 1 ? '' : 's'} ·{' '}
                    {t.lastMessageAt || t.date}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={`text-xs font-semibold capitalize ${
                      t.status === 'open' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {t.status}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 whitespace-nowrap">
                    Open Chat
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export const TicketChatView: React.FC = () => {
  const {
    userState,
    selectedTicketId,
    navigateStore,
    sendTicketMessage,
    reopenSupportTicket,
    markTicketRead,
    sendTicketTyping,
    ticketTypingState,
    supportAdminOnline,
    liveWsConnected,
    isViewAs,
  } = useStore();

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [reopening, setReopening] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);

  const tickets = userState?.tickets || [];
  const ticket =
    tickets.find((t) => t.id === selectedTicketId) ||
    (tickets.length > 0 ? tickets[0] : undefined);

  const messages = useMemo(() => {
    if (!ticket) return [];
    if (Array.isArray(ticket.messages) && ticket.messages.length > 0) {
      return ticket.messages;
    }
    const fallback: TicketMessage[] = [
      {
        id: `legacy_${ticket.id}_u`,
        sender: 'user',
        senderName: userState?.user.name || 'You',
        text: ticket.message,
        createdAt: ticket.date,
      },
    ];
    if (ticket.adminReply) {
      fallback.push({
        id: `legacy_${ticket.id}_a`,
        sender: 'admin' as const,
        senderName: 'Support Team',
        text: ticket.adminReply,
        createdAt: ticket.repliedAt || ticket.date,
      });
    }
    return fallback;
  }, [ticket, userState?.user.name]);

  useEffect(() => {
    if (!ticket) return;
    if ((ticket.unreadByUser || 0) > 0) {
      markTicketRead(ticket.id, false);
    }
  }, [ticket?.id, ticket?.unreadByUser, markTicketRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, ticketTypingState[ticket?.id || 0]?.until]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      if (ticket && isTypingRef.current) {
        sendTicketTyping(ticket.id, false);
        isTypingRef.current = false;
      }
    };
  }, [ticket?.id, sendTicketTyping]);

  if (!ticket) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => navigateStore('support')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Support
        </button>
        <div className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-10 text-center space-y-3">
          <div className="font-semibold text-slate-900 dark:text-slate-100">Ticket not found</div>
          <button
            type="button"
            onClick={() => navigateStore('new-ticket')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
          >
            Start New Chat
          </button>
        </div>
      </div>
    );
  }

  const typingInfo = ticketTypingState[ticket.id];
  const adminTyping = typingInfo?.by === 'admin';

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (isViewAs || ticket.status !== 'open') return;
    if (!isTypingRef.current && val.trim().length > 0) {
      isTypingRef.current = true;
      sendTicketTyping(ticket.id, true);
    }
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        sendTicketTyping(ticket.id, false);
      }
    }, 2200);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = draft.trim();
    if (!clean || sending || isViewAs) return;
    setSending(true);
    if (isTypingRef.current) {
      isTypingRef.current = false;
      sendTicketTyping(ticket.id, false);
    }
    const ok = await sendTicketMessage(ticket.id, clean);
    if (ok) setDraft('');
    setSending(false);
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden flex flex-col h-[calc(100dvh-11.5rem)] md:h-[calc(100dvh-9.5rem)] min-h-[460px]">
        {/* Chat Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3 bg-white dark:bg-slate-900/85 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigateStore('support')}
              className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800/85 hover:bg-slate-200 flex items-center justify-center shrink-0 transition-colors"
              aria-label="Back to support"
            >
              <ArrowLeft className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                {ticket.subject}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                <span className="font-mono">#{ticket.id}</span>
                <span>·</span>
                <span className="capitalize">{ticket.cat}</span>
                <span>·</span>
                <span
                  className={`font-semibold capitalize ${
                    ticket.status === 'open' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {ticket.status}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span
              className={`w-2 h-2 rounded-full ${
                supportAdminOnline
                  ? 'bg-emerald-500'
                  : liveWsConnected
                    ? 'bg-amber-400'
                    : 'bg-slate-300'
              }`}
            />
            <span className="hidden sm:inline">
              {supportAdminOnline ? 'Admin Online' : liveWsConnected ? 'Live Chat' : 'Reconnecting'}
            </span>
          </div>
        </div>

        {/* Scrollable Message History */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/60">
          {messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm space-y-1 ${
                    isUser
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {!isUser && (
                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Support Team
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</div>
                  <div
                    className={`text-[10px] font-mono text-right ${
                      isUser ? 'text-emerald-100' : 'text-slate-400'
                    }`}
                  >
                    {m.createdAt}
                  </div>
                </div>
              </div>
            );
          })}

          {adminTyping && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 rounded-2xl rounded-bl-sm px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 italic">
                Support Team is typing…
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Bottom Composer */}
        {ticket.status === 'closed' ? (
          <div className="px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              This ticket is closed. Reopen it to send more messages.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={reopening || isViewAs}
                onClick={async () => {
                  setReopening(true);
                  await reopenSupportTicket(ticket.id);
                  setReopening(false);
                }}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
              >
                {reopening ? 'Reopening…' : 'Reopen Chat'}
              </button>
              <button
                type="button"
                onClick={() => navigateStore('new-ticket')}
                className="min-h-[38px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/85 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-xs font-semibold whitespace-nowrap"
              >
                New Ticket
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSend}
            className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/85 flex items-end gap-2.5 shrink-0"
          >
            <textarea
              rows={1}
              value={draft}
              disabled={isViewAs}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={isViewAs ? 'Read-only preview mode' : 'Type a message to Support…'}
              className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 text-sm focus:border-emerald-600 focus:outline-none resize-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim() || isViewAs}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-[0.98]"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const NewTicketView: React.FC = () => {
  const { navigateStore, createSupportTicket, openTicketChat } = useStore();
  const [cat, setCat] = useState<SupportTicket['cat']>('payment');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const created = await createSupportTicket(cat, message);
    setSubmitting(false);
    if (created) {
      openTicketChat(created.id);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigateStore('support')}
          className="w-11 h-11 rounded-xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800/85 flex items-center justify-center shrink-0"
          aria-label="Back to support"
        >
          <ArrowLeft className="w-5 h-5 text-slate-700 dark:text-slate-300" />
        </button>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">Start Support Chat</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Category</label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['payment', 'Payment'],
                ['order', 'Order'],
                ['account', 'Account'],
                ['other', 'Other'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCat(key)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  cat === key
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/85 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="ticket-msg" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            First message
          </label>
          <textarea
            id="ticket-msg"
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your issue (include order ID or UTR number if applicable)..."
            className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
          <MessageSquare className="w-4 h-4" />
          {submitting ? 'Opening Chat…' : 'Start Live Chat'}
        </button>
      </form>
    </div>
  );
};

function compressProfileAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported'));
          return;
        }
        // Center-crop to a crisp square avatar
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const out = canvas.toDataURL('image/jpeg', 0.85);
        resolve(out);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    userState,
    logoutUser,
    navigateStore,
    isViewAs,
    exitViewAs,
    updateProfile,
    updateProfileAvatar,
    changeUserPassword,
    showToast,
  } = useStore();

  const [name, setName] = useState(currentUser?.name || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarLoadErr, setAvatarLoadErr] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || '');
      setUsername(currentUser.username || '');
      setEmail(currentUser.email || '');
    }
  }, [currentUser]);

  useEffect(() => {
    setAvatarLoadErr(false);
  }, [currentUser?.avatar]);

  if (!currentUser) return null;

  const tier =
    currentUser.deposited >= 5000 ? 'Gold Tier' : currentUser.deposited >= 1000 ? 'Silver Tier' : 'Bronze Tier';

  const resellerConfig = userState?.resellerApi;
  const pricingBenefits = userState?.pricingBenefits;
  const isResellerActive = Boolean(currentUser.isResellerActive || pricingBenefits?.isResellerActive);
  const resellerExpires = currentUser.resellerExpires ?? pricingBenefits?.resellerExpires ?? null;
  const userApiKeys = userState?.userApiKeys || [];
  const primaryApiKey = userApiKeys[0] || null;
  const isPrimaryKeyExpired = primaryApiKey
    ? primaryApiKey.expires < new Date().toISOString().slice(0, 10)
    : false;
  const isPrimaryKeyActive = Boolean(
    primaryApiKey && primaryApiKey.status === 'active' && !isPrimaryKeyExpired,
  );
  const monthlyPrice = resellerConfig?.monthlyPrice ?? 399;
  const durationDays = resellerConfig?.durationDays ?? 30;
  const hasAvatar = Boolean(currentUser.avatar && !avatarLoadErr);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isViewAs) {
      showToast('Exit Admin preview to change this user photo', 'err');
      return;
    }
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid JPG, PNG, or WebP photo', 'err');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast('Image is too large (max 8 MB)', 'err');
      return;
    }
    try {
      setUploadingAvatar(true);
      const compressed = await compressProfileAvatar(file);
      await updateProfileAvatar(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to process photo', 'err');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (isViewAs) {
      showToast('Exit Admin preview to change this user photo', 'err');
      return;
    }
    setUploadingAvatar(true);
    await updateProfileAvatar(null);
    setUploadingAvatar(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewAs) {
      showToast('Exit Admin preview to edit this user profile', 'err');
      return;
    }
    setSavingProfile(true);
    await updateProfile(name, username, email);
    setSavingProfile(false);
  };

  const hasExistingPassword = currentUser.hasPassword !== false;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewAs) {
      showToast('Exit Admin preview to change user password', 'err');
      return;
    }
    if (hasExistingPassword && !oldPassword) {
      showToast('Please enter your old password', 'err');
      return;
    }
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters', 'err');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirm password do not match', 'err');
      return;
    }
    setSavingPassword(true);
    const ok = await changeUserPassword(oldPassword, newPassword, confirmPassword);
    setSavingPassword(false);
    if (ok) {
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">Account Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your profile photo, details, Gmail, reseller API, and password
        </p>
      </div>

      {/* Overview Header Card with Profile Photo Uploader */}
      <div className="glass-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white flex items-center justify-center font-display text-2xl font-bold shadow-md ring-2 ring-white/80 dark:ring-slate-700/80">
              {hasAvatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name || 'Profile photo'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarLoadErr(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                (currentUser.name || currentUser.email || 'A')[0].toUpperCase()
              )}
            </div>
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Upload profile photo"
              title="Change profile photo"
              className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 flex items-center justify-center shadow-md ring-2 ring-white dark:ring-slate-900 transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-4 h-4" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleAvatarFileChange(e)}
              className="hidden"
            />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-display font-bold text-xl text-slate-900 dark:text-white truncate">
                {currentUser.name}
              </div>
              {isResellerActive && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 dark:text-fuchsia-300">
                  <Crown className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                  Reseller · 0% Margin
                </span>
              )}
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">{currentUser.email}</div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
              {tier} · ID #{currentUser.id} · Joined {currentUser.joined}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="min-h-[32px] px-3 py-1 rounded-lg bg-slate-900/90 dark:bg-white/10 hover:bg-slate-900 dark:hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{uploadingAvatar ? 'Uploading…' : hasAvatar ? 'Change Photo' : 'Set Profile Photo'}</span>
              </button>
              {hasAvatar && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">Wallet Balance</div>
          <div className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatMoney(currentUser.balance)}
          </div>
        </div>
      </div>

      {/* Reseller Pass & API Key Portal Card */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-400/35 shadow-[0_18px_46px_-18px_rgba(124,58,237,0.45)] text-white">
        <LiveAmbientBackdrop variant="premium" className="absolute inset-0 w-full h-full" />
        <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#13082e]/75 via-[#171140]/65 to-[#0a1d3a]/75 backdrop-blur-xs">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-sky-500 text-white flex items-center justify-center shadow-lg shadow-violet-600/40 shrink-0">
              {isResellerActive ? <Crown className="w-6 h-6" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-bold text-base sm:text-lg text-white">
                  {isResellerActive ? 'Reseller Unlocked · 0% Margin' : 'Reseller Pass & API Key'}
                </h2>
                <span className="text-xs font-semibold text-fuchsia-200">
                  {isResellerActive
                    ? resellerExpires
                      ? `Active until ${resellerExpires}`
                      : 'Lifetime Access'
                    : `${formatMoneyCompact(monthlyPrice)} / ${durationDays} days`}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-indigo-100/85 mt-1">
                {isResellerActive
                  ? userApiKeys.length > 0
                    ? 'Owner margin removed on servers & SMM. Manage your secret API keys or generate new ones anytime.'
                    : 'All features unlocked & owner margin removed! Open Reseller Portal to click Generate API Key anytime.'
                  : 'Remove owner margin on Telegram, WhatsApp, All App OTP & SMM services — plus generate Reseller API keys.'}
              </p>
              {primaryApiKey && (
                <div className="mt-2 font-mono text-xs text-sky-200">
                  Key: <span className="font-semibold text-white">{primaryApiKey.prefix}</span>
                  {isPrimaryKeyActive ? (
                    <span className="text-emerald-300"> · Active</span>
                  ) : isPrimaryKeyExpired ? (
                    <span className="text-amber-300"> · Expired</span>
                  ) : (
                    <span className="text-red-300"> · Suspended</span>
                  )}
                  {typeof primaryApiKey.totalRequests === 'number' && (
                    <span className="text-indigo-200/80"> · {primaryApiKey.totalRequests} calls</span>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateStore('reseller-api')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 via-violet-500 to-sky-500 hover:brightness-110 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap shadow-lg shadow-violet-600/35 transition-all active:scale-[0.98] cursor-pointer"
          >
            {isResellerActive ? (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{userApiKeys.length > 0 ? 'Manage Reseller API' : 'Generate API Key'}</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 text-amber-200" />
                <span>Unlock Reseller</span>
              </>
            )}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Two-Column Edit Profile & Change Password */}
      <div className="grid md:grid-cols-2 gap-5">
        {/* Edit Name & Gmail */}
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">Profile &amp; Gmail</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Update your display name, username, or email</p>
            </div>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-username" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Username
            </label>
            <input
              id="prof-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm font-mono focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Gmail / Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[46px] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {savingProfile ? 'Saving…' : 'Save Profile'}
          </button>
        </form>

        {/* Change Password (Old + New + Confirm, or Set Password for Google users) */}
        <form onSubmit={handleChangePassword} className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {hasExistingPassword ? 'Change Password' : 'Set Account Password'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {hasExistingPassword
                  ? 'Verify your old password before setting a new one'
                  : 'Optional: set a password to also sign in with email'}
              </p>
            </div>
          </div>

          {hasExistingPassword && (
            <div>
              <label htmlFor="old-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Old Password
              </label>
              <input
                id="old-pass"
                type="password"
                required
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="new-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              New Password
            </label>
            <input
              id="new-pass"
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="confirm-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Confirm New Password
            </label>
            <input
              id="confirm-pass"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl glass-input text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full min-h-[46px] py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 text-white dark:text-slate-950 font-semibold text-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            {savingPassword ? 'Updating Password…' : hasExistingPassword ? 'Update Password' : 'Set Password'}
          </button>
        </form>
      </div>

      <div className={`grid gap-3 ${isViewAs ? 'sm:grid-cols-2' : ''}`}>
        <button
          type="button"
          onClick={() => navigateStore('support')}
          className="min-h-[48px] px-5 py-3 rounded-xl glass-card hover:bg-white/95 dark:hover:bg-slate-800/90 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors cursor-pointer"
        >
          Help &amp; Support
        </button>
        {isViewAs && (
          <button
            type="button"
            onClick={exitViewAs}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 dark:bg-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            Exit Admin Preview
          </button>
        )}
      </div>

      {!isViewAs && (
        <button
          type="button"
          onClick={logoutUser}
          className="w-full min-h-[48px] py-3 rounded-xl border border-red-200 dark:border-red-500/30 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      )}
    </div>
  );
};
