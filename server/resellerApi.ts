import crypto from 'node:crypto';
import express, { type Request, type Response } from 'express';
import { nowTimestamp } from './security.ts';
import {
  getDb,
  saveDb,
  type ServerApiKeyItem,
  type ServerOrder,
  type ServerUser,
} from './store.ts';
import {
  buyLolzteamTelegram,
  buyTigerNumber,
  cancelTigerOtp,
  checkTigerOtp,
  fetchLolzteamAccountsPage,
  fetchLolzteamCountries,
  fetchLolzteamLoginCode,
  fetchLolzteamSessionString,
  fetchTigerCountries,
  fetchTigerServices,
  resolveCountryMeta,
  resolveLolzteamBuyQuote,
  resolveTigerBuyQuote,
  retryTigerOtp,
  type TgAccountFilters,
} from './providers.ts';

export interface ResellerRouterDeps {
  inFlightUserBuys: Set<number>;
  inFlightOrderLocks: Set<string>;
  refundOrderOnce: (order: ServerOrder, user: ServerUser | undefined) => boolean;
  sanitizeUserServiceError: (err: unknown, fallback: string) => string;
  broadcastUserState: (userId: number) => void;
  broadcastAdminUpdate: () => void;
}

export function generateSecureApiKey(): { fullKey: string; prefix: string } {
  const token = crypto.randomBytes(20).toString('hex');
  return {
    fullKey: `ats_${token}`,
    prefix: `ats_${token.slice(0, 6)}…`,
  };
}

export function addDaysToIsoDate(baseDateStr: string | undefined, days: number): string {
  const safeDays = Math.max(1, Math.min(3650, Math.floor(Number(days) || 30)));
  const now = new Date();
  let start = now;
  if (baseDateStr) {
    const parsed = Date.parse(`${baseDateStr}T23:59:59Z`);
    if (Number.isFinite(parsed) && parsed > now.getTime()) {
      start = new Date(parsed);
    }
  }
  const next = new Date(start.getTime() + safeDays * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

export function isApiKeyExpired(expires: string): boolean {
  const parsed = Date.parse(`${String(expires || '').trim()}T23:59:59Z`);
  if (!Number.isFinite(parsed)) return true;
  return Date.now() > parsed;
}

export function findUserByIdentifier(rawInput: unknown): ServerUser | undefined {
  const raw = String(rawInput ?? '').trim();
  if (!raw) return undefined;
  const db = getDb();
  const stripped = raw.replace(/^[#@]+/, '').trim();
  const lower = stripped.toLowerCase();

  // 1. Exact numeric user ID match
  if (/^\d+$/.test(stripped)) {
    const byId = db.users.find((u) => u.id === Number(stripped));
    if (byId) return byId;
  }

  // 2. Exact case-insensitive Gmail / email match
  const byEmail = db.users.find((u) => String(u.email || '').trim().toLowerCase() === lower);
  if (byEmail) return byEmail;

  // 3. Exact case-insensitive username match (with or without @)
  const byUsername = db.users.find(
    (u) => String(u.username || '').trim().replace(/^@+/, '').toLowerCase() === lower,
  );
  if (byUsername) return byUsername;

  return undefined;
}

function constantTimeKeyEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEffectiveResellerMargin(serverNo: 1 | 2 | 3): number {
  const db = getDb();
  const srv = db.servers.find((s) => s.no === serverNo);
  const storeMargin = Math.max(0, Number(srv?.margin) || 0);
  const cfg = db.resellerApi;
  const override =
    serverNo === 1 ? cfg?.server1Margin : serverNo === 2 ? cfg?.server2Margin : cfg?.server3Margin;
  if (typeof override === 'number' && Number.isFinite(override)) {
    // Hard zero-loss floor: reseller margin can NEVER be negative
    return Math.max(0, override);
  }
  return storeMargin;
}

function extractPasswordFromCredentials(creds?: string): string {
  if (!creds) return '';
  const m = creds.match(/2FA:\s*([^·]+)/i);
  if (!m) return '';
  const val = m[1].trim();
  return /^none$/i.test(val) ? '' : val;
}

export function createResellerApiRouter(deps: ResellerRouterDeps) {
  const router = express.Router();

  // Per-key 60-second sliding-window rate limiter
  const keyWindowHits = new Map<number, number[]>();

  function authenticateApiKey(
    req: Request,
    res: Response,
  ): { keyItem: ServerApiKeyItem; user: ServerUser } | null {
    const db = getDb();
    if (db.settings.maintenanceMode) {
      res.status(503).json({ success: false, error: 'Store is currently under maintenance.' });
      return null;
    }

    const headerKey = String(req.header('x-api-key') || '').trim();
    const authHeader = String(req.header('authorization') || '').trim();
    const bearerKey = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const rawKey = headerKey || bearerKey;

    if (!rawKey) {
      res.status(401).json({
        success: false,
        error: 'Missing API key. Send X-API-Key header or Authorization: Bearer ats_...',
      });
      return null;
    }

    const keyItem = db.apikeys.find((k) => k.fullKey && constantTimeKeyEquals(k.fullKey, rawKey));
    if (!keyItem) {
      res.status(401).json({ success: false, error: 'Invalid API key' });
      return null;
    }

    if (keyItem.status !== 'active') {
      res.status(403).json({ success: false, error: 'API key is suspended. Contact admin.' });
      return null;
    }

    if (isApiKeyExpired(keyItem.expires)) {
      res.status(403).json({
        success: false,
        error: `API key expired on ${keyItem.expires}. Please renew in your account profile.`,
      });
      return null;
    }

    const user = db.users.find((u) => u.id === keyItem.owner);
    if (!user) {
      res.status(403).json({ success: false, error: 'API key owner account not found.' });
      return null;
    }
    if (user.banned) {
      res.status(403).json({ success: false, error: 'Reseller account is banned.' });
      return null;
    }
    if (user.frozen) {
      res.status(403).json({ success: false, error: 'Reseller wallet is currently frozen.' });
      return null;
    }

    const limit = Math.max(10, Number(db.resellerApi?.rateLimitPerMin) || 120);
    const now = Date.now();
    const cutoff = now - 60_000;
    const prevHits = (keyWindowHits.get(keyItem.id) || []).filter((ts) => ts > cutoff);
    if (prevHits.length >= limit) {
      res.status(429).json({
        success: false,
        error: `Rate limit exceeded (${limit} requests/min). Please wait a few seconds.`,
      });
      return null;
    }
    prevHits.push(now);
    keyWindowHits.set(keyItem.id, prevHits);

    keyItem.lastUsedAt = nowTimestamp();
    keyItem.totalRequests = (Number(keyItem.totalRequests) || 0) + 1;

    return { keyItem, user };
  }

  // Public Health & API Info
  router.get('/health', (_req, res) => {
    return res.json({
      ok: true,
      status: 'online',
      service: 'AadityaTg.Store Reseller API',
      version: '1.6',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/api', (_req, res) => {
    const db = getDb();
    return res.json({
      success: true,
      name: 'Aaditya Tg Store Reseller API',
      version: '1.6',
      auth_header: 'X-API-Key',
      rate_limit_per_min: Math.max(10, Number(db.resellerApi?.rateLimitPerMin) || 120),
      endpoints: [
        'GET /health',
        'GET /v1/balance',
        'GET /v1/services',
        'GET /v1/apps',
        'GET /v1/countries?server=1|2|3&service=ig',
        'GET /v1/accounts?server=1&country_code=IN',
        'POST /v1/buy',
        'GET /v1/order/{order_id}',
        'GET /v1/orders?limit=20',
        'POST /v1/cancel/{order_id}',
        'POST /v1/retry/{order_id}',
        'GET /v1/session?order_id={order_id}',
      ],
    });
  });

  // 1. Balance
  router.get('/v1/balance', (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    return res.json({
      success: true,
      balance: Number(auth.user.balance.toFixed(2)),
      currency: 'INR',
      user_id: auth.user.id,
      expires: auth.keyItem.expires,
    });
  });

  // 2. Services
  router.get('/v1/services', (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const db = getDb();
    const s2Key = db.servers.find((x) => x.no === 2)?.key || '';
    const hasManualStock = db.stock.some((st) => st.available);
    const services = db.servers.map((s) => {
      const hasKey = Boolean(s.key || (s.no === 3 && s2Key));
      return {
        server: s.no,
        name:
          s.no === 1
            ? 'Telegram Accounts'
            : s.no === 2
              ? 'WhatsApp OTP'
              : 'All App OTP',
        type: s.no === 1 ? 'account' : 'otp',
        refundable: s.no !== 1,
        available: Boolean((s.url && hasKey) || (s.no === 1 && hasManualStock)),
      };
    });
    return res.json({ success: true, services });
  });

  // 3. Server 3 Apps
  router.get('/v1/apps', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;

    const db = getDb();
    const srv = db.servers.find((s) => s.no === 3);
    const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
    const apiKey = srv?.key || s2Key;
    if (!srv || !srv.url || !apiKey) {
      return res.status(503).json({ success: false, error: 'Server 3 is not configured.' });
    }

    try {
      const apps = await fetchTigerServices(
        srv.url,
        apiKey,
        getEffectiveResellerMargin(3),
        db.settings.usdtRate,
        srv.currency || 'auto',
      );
      return res.json({
        success: true,
        count: apps.length,
        apps: apps.map((a) => ({
          code: a.code,
          name: a.name,
          stock: a.stock,
          min_price: a.minPrice,
        })),
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error: deps.sanitizeUserServiceError(err, 'Unable to load apps right now. Please try again.'),
      });
    }
  });

  // 4. Countries (Server 1, 2, 3)
  router.get('/v1/countries', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;

    const serverNo = Number(req.query.server) as 1 | 2 | 3;
    if (![1, 2, 3].includes(serverNo)) {
      return res.status(400).json({ success: false, error: 'Query parameter "server" must be 1, 2, or 3.' });
    }

    const db = getDb();
    const srv = db.servers.find((s) => s.no === serverNo);
    if (!srv) {
      return res.status(503).json({ success: false, error: 'Requested server is unavailable.' });
    }
    const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
    const apiKey = srv.key || (serverNo === 3 ? s2Key : '');
    const margin = getEffectiveResellerMargin(serverNo);

    if (serverNo === 1) {
      const merged = new Map<
        string,
        { country_code: string; name: string; flag: string; price: number; stock: number }
      >();

      // Include available manual stock
      for (const st of db.stock) {
        if (!st.available || !Number.isFinite(st.price) || st.price <= 0) continue;
        const meta = resolveCountryMeta({ name: st.country });
        const cc = (meta.iso || meta.code || st.country).toUpperCase();
        const prev = merged.get(cc);
        if (!prev) {
          merged.set(cc, {
            country_code: cc,
            name: meta.name || st.country,
            flag: meta.flag,
            price: st.price,
            stock: 1,
          });
        } else {
          prev.stock += 1;
          if (st.price < prev.price) prev.price = st.price;
        }
      }

      if (srv.url && apiKey) {
        try {
          const apiCountries = await fetchLolzteamCountries(
            srv.url,
            apiKey,
            margin,
            db.settings.usdtRate,
            undefined,
            srv.currency || 'auto',
          );
          for (const c of apiCountries) {
            if (c.stock <= 0 || c.price <= 0) continue;
            const cc = (c.iso || c.code || c.name).toUpperCase();
            const prev = merged.get(cc);
            if (!prev) {
              merged.set(cc, {
                country_code: cc,
                name: c.name,
                flag: c.flag,
                price: c.price,
                stock: c.stock,
              });
            } else {
              prev.stock += c.stock;
              if (c.price < prev.price) prev.price = c.price;
            }
          }
        } catch (err) {
          if (merged.size === 0) {
            return res.status(502).json({
              success: false,
              error: deps.sanitizeUserServiceError(err, 'Unable to load Server 1 countries right now.'),
            });
          }
        }
      } else if (merged.size === 0) {
        return res.status(503).json({ success: false, error: 'Server 1 is not configured.' });
      }

      const countries = Array.from(merged.values())
        .filter((c) => c.stock > 0 && c.price > 0)
        .sort((a, b) => a.price - b.price);

      return res.json({
        success: true,
        server: 1,
        count: countries.length,
        countries,
      });
    }

    // Server 2 or Server 3
    if (!srv.url || !apiKey) {
      return res.status(503).json({ success: false, error: `Server ${serverNo} is not configured.` });
    }
    const appCode =
      serverNo === 2
        ? 'wa'
        : String(req.query.service || '').trim().toLowerCase() || 'tg';

    try {
      const rows = await fetchTigerCountries(
        srv.url,
        apiKey,
        appCode,
        margin,
        db.settings.usdtRate,
        srv.currency || 'auto',
      );
      const countries = rows
        .filter((c) => c.stock > 0 && c.price > 0)
        .map((c) => {
          const numId = Number(c.code);
          return {
            id: Number.isFinite(numId) ? numId : c.code,
            country_code: (c.iso || c.code).toUpperCase(),
            name: c.name,
            flag: c.flag,
            price: c.price,
            stock: c.stock,
          };
        })
        .sort((a, b) => a.price - b.price);

      return res.json({
        success: true,
        server: serverNo,
        ...(serverNo === 3 ? { service: appCode } : {}),
        count: countries.length,
        countries,
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error: deps.sanitizeUserServiceError(err, 'Unable to load countries right now. Please try again.'),
      });
    }
  });

  // 5. Server 1 Individual Accounts
  router.get('/v1/accounts', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;

    const rawCountry = String(req.query.country_code || req.query.country || '').trim();
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(50, Math.floor(limitRaw))) : 20;

    const catRaw = String(req.query.category || '').trim().toLowerCase();
    const spamRaw = String(req.query.spam || '').trim().toLowerCase();
    const premRaw = String(req.query.premium || '').trim().toLowerCase();
    const emailRaw = String(req.query.email || '').trim().toLowerCase();

    const filters: TgAccountFilters = {
      category:
        catRaw === 'push' || catRaw === 'pushing'
          ? 'pushing'
          : catRaw === 'autoreg'
            ? 'autoreg'
            : catRaw === 'premium'
              ? 'premium'
              : null,
      spam: spamRaw === 'no' || spamRaw === 'free' ? 'free' : spamRaw === 'yes' || spamRaw === 'blocked' ? 'blocked' : 'any',
      origin: catRaw === 'push' || catRaw === 'pushing' ? 'pushing' : catRaw === 'autoreg' ? 'autoreg' : 'any',
      premium: premRaw === 'yes' || premRaw === 'premium' ? 'premium' : premRaw === 'no' ? 'non_premium' : 'any',
      email: emailRaw === 'yes' || emailRaw === 'required' ? 'required' : 'any',
      sort: 'low',
    };

    const db = getDb();
    const srv = db.servers.find((s) => s.no === 1);
    const margin = getEffectiveResellerMargin(1);
    const targetMeta = rawCountry ? resolveCountryMeta({ code: rawCountry, name: rawCountry }) : null;
    const targetKey = targetMeta ? (targetMeta.iso || targetMeta.code || rawCountry).toUpperCase() : '';

    const accounts: Array<Record<string, unknown>> = [];

    // Include matching manual stock first
    for (const st of db.stock) {
      if (!st.available || !Number.isFinite(st.price) || st.price <= 0) continue;
      const stMeta = resolveCountryMeta({ name: st.country });
      const stKey = (stMeta.iso || stMeta.code || st.country).toUpperCase();
      if (targetKey && stKey !== targetKey && st.country.toLowerCase() !== rawCountry.toLowerCase()) continue;
      const isPrem = typeof st.isPremium === 'boolean' ? st.isPremium : st.cat.toLowerCase().includes('premium');
      const isSpam = typeof st.spamBlocked === 'boolean' ? st.spamBlocked : st.cat.toLowerCase().includes('spam');
      if (filters.premium === 'premium' && !isPrem) continue;
      if (filters.premium === 'non_premium' && isPrem) continue;
      if (filters.spam === 'free' && isSpam) continue;
      if (filters.spam === 'blocked' && !isSpam) continue;
      accounts.push({
        account_id: st.id,
        price: st.price,
        premium: isPrem,
        premium_until: '',
        spam_block: isSpam,
        twofa: Boolean(st.twofa && !/^none$/i.test(st.twofa)),
        email: '',
        channels: 0,
        groups: 0,
        admins: 0,
        origin: stKey || st.country,
        country_code: stKey || st.country,
        flag: stMeta.flag,
        uploaded: st.year || '',
        last_seen: '',
      });
    }

    if (srv?.url && srv.key) {
      try {
        const pageRes = await fetchLolzteamAccountsPage(
          srv.url,
          srv.key,
          margin,
          db.settings.usdtRate,
          {
            countryCode: rawCountry || undefined,
            countryIsoHint: targetMeta?.iso || undefined,
            filters,
            page: 1,
            serverCurrency: srv.currency || 'auto',
          },
        );
        for (const a of pageRes.accounts) {
          accounts.push({
            account_id: a.id,
            price: a.price,
            premium: a.isPremium,
            premium_until: a.premiumEndsAt || '',
            spam_block: a.spamBlocked,
            twofa: Boolean(a.twofa && !/^(none|no)$/i.test(a.twofa)),
            email: a.emailLinked ? 'linked' : '',
            channels: a.channelsCount ?? 0,
            groups: a.chatsCount ?? 0,
            admins: a.adminCount ?? 0,
            origin: a.origin || a.countryIso || a.countryCode,
            country_code: (a.countryIso || a.countryCode || '').toUpperCase(),
            flag: a.flag,
            uploaded: a.uploadedAt || '',
            last_seen: a.lastSeenAt || '',
          });
        }
      } catch (err) {
        if (accounts.length === 0) {
          return res.status(502).json({
            success: false,
            error: deps.sanitizeUserServiceError(err, 'Unable to load accounts right now.'),
          });
        }
      }
    } else if (accounts.length === 0) {
      return res.status(503).json({ success: false, error: 'Server 1 is not configured.' });
    }

    const sorted = accounts
      .sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
      .slice(0, limit);

    return res.json({
      success: true,
      server: 1,
      country_code: targetKey || rawCountry.toUpperCase() || 'ALL',
      count: sorted.length,
      accounts: sorted,
    });
  });

  // 6. Buy (Server 1, 2, 3) with MANDATORY Zero-Loss Verification
  router.post('/v1/buy', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const { user } = auth;

    if (deps.inFlightUserBuys.has(user.id)) {
      return res.status(429).json({
        success: false,
        error: 'Another order is already in progress. Please wait a few seconds and retry.',
      });
    }

    const body = (req.body || {}) as {
      server?: number | string;
      country_code?: string;
      country?: number | string;
      service?: string;
      max_price?: number | string;
      item_id?: string;
    };

    const serverNo = Number(body.server) as 1 | 2 | 3;
    if (![1, 2, 3].includes(serverNo)) {
      return res.status(400).json({ success: false, error: 'Field "server" must be 1, 2, or 3.' });
    }

    const maxPriceRaw = body.max_price !== undefined ? Number(body.max_price) : NaN;
    const hasMaxPrice = Number.isFinite(maxPriceRaw) && maxPriceRaw > 0;

    deps.inFlightUserBuys.add(user.id);
    try {
      const db = getDb();
      const srv = db.servers.find((s) => s.no === serverNo);
      const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
      const apiKey = srv?.key || (serverNo === 3 ? s2Key : '');
      const margin = getEffectiveResellerMargin(serverNo);

      // -------------------- SERVER 1: TELEGRAM ACCOUNTS --------------------
      if (serverNo === 1) {
        const countryCode = String(body.country_code || body.country || '').trim().toUpperCase();
        const itemId = body.item_id ? String(body.item_id).trim() : undefined;
        if (!countryCode && !itemId) {
          return res.status(400).json({
            success: false,
            error: 'Field "country_code" (e.g. "IN") or "item_id" is required for Server 1.',
          });
        }

        // Check manual stock if item_id matches manual stock or Server 1 API isn't configured
        const manualMatch = itemId
          ? db.stock.find((s) => s.id === itemId && s.available)
          : !srv?.url || !apiKey
            ? db.stock.find((s) => {
                if (!s.available) return false;
                const meta = resolveCountryMeta({ name: s.country });
                const cc = (meta.iso || meta.code || s.country).toUpperCase();
                return cc === countryCode || s.country.toUpperCase() === countryCode;
              })
            : undefined;

        if (manualMatch) {
          if (!Number.isFinite(manualMatch.price) || manualMatch.price <= 0) {
            return res.status(400).json({ success: false, error: 'Selected account price is unavailable.' });
          }
          if (hasMaxPrice && manualMatch.price > maxPriceRaw) {
            return res.status(400).json({
              success: false,
              error: `Price ₹${manualMatch.price} exceeds your max_price ₹${maxPriceRaw}.`,
            });
          }
          if (user.balance < manualMatch.price) {
            return res.status(402).json({
              success: false,
              error: `Insufficient balance. Required ₹${manualMatch.price}, available ₹${user.balance}.`,
            });
          }
          manualMatch.available = false;
          user.balance = Number((user.balance - manualMatch.price).toFixed(2));
          const order: ServerOrder = {
            id: `T-${Date.now().toString(36).slice(-6).toUpperCase()}`,
            userId: user.id,
            kind: 'TG',
            country: manualMatch.country,
            phone: manualMatch.phone,
            price: manualMatch.price,
            status: 'DONE',
            code: manualMatch.twofa !== 'None' ? `2FA: ${manualMatch.twofa}` : 'Ready',
            credentials: `2FA: ${manualMatch.twofa || 'None'} · Year: ${manualMatch.year || ''}`,
            provider: 'manual',
            viaApi: true,
            date: nowTimestamp(),
          };
          db.orders.unshift(order);
          saveDb();
          deps.broadcastUserState(user.id);
          deps.broadcastAdminUpdate();
          return res.json({
            success: true,
            order_id: order.id,
            phone: order.phone,
            price: order.price,
            server: 1,
            country: order.country,
            status: 'DONE',
            password: manualMatch.twofa && !/^none$/i.test(manualMatch.twofa) ? manualMatch.twofa : '',
            balance: user.balance,
          });
        }

        if (!srv?.url || !apiKey) {
          return res.status(503).json({ success: false, error: 'Server 1 is not configured.' });
        }

        // MANDATORY ZERO-LOSS LIVE QUOTE CHECK BEFORE CHARGING OR BUYING
        let quote;
        try {
          quote = await resolveLolzteamBuyQuote(
            srv.url,
            apiKey,
            countryCode || 'ALL',
            margin,
            db.settings.usdtRate,
            undefined,
            itemId,
            srv.currency || 'auto',
          );
        } catch (err) {
          return res.status(400).json({
            success: false,
            error: deps.sanitizeUserServiceError(err, 'No stock available for the selected country.'),
          });
        }

        if (
          !Number.isFinite(quote.sellingPriceInr) ||
          quote.sellingPriceInr <= 0 ||
          !Number.isFinite(quote.providerCostInr) ||
          quote.providerCostInr <= 0 ||
          quote.sellingPriceInr < Math.ceil(quote.providerCostInr)
        ) {
          return res.status(400).json({
            success: false,
            error: 'Unable to verify safe live price right now. Please try again.',
          });
        }

        if (hasMaxPrice && quote.sellingPriceInr > maxPriceRaw) {
          return res.status(400).json({
            success: false,
            error: `Live price ₹${quote.sellingPriceInr} exceeds your max_price ₹${maxPriceRaw}.`,
          });
        }

        const chargeInr = quote.sellingPriceInr;
        if (user.balance < chargeInr) {
          return res.status(402).json({
            success: false,
            error: `Insufficient balance. Required ₹${chargeInr}, available ₹${user.balance}.`,
          });
        }

        // Reserve wallet balance BEFORE calling upstream buy API
        user.balance = Number((user.balance - chargeInr).toFixed(2));
        saveDb();

        try {
          const purchased = await buyLolzteamTelegram(srv.url, apiKey, quote);
          const meta = resolveCountryMeta({ code: countryCode });
          const order: ServerOrder = {
            id: `T-${Date.now().toString(36).slice(-6).toUpperCase()}`,
            userId: user.id,
            kind: 'TG',
            country: meta.name || countryCode || 'International',
            phone: purchased.phone,
            price: chargeInr,
            status: 'DONE',
            credentials: purchased.credentials,
            provider: 'lolzteam',
            providerOrderId: purchased.itemId,
            viaApi: true,
            date: nowTimestamp(),
          };
          db.orders.unshift(order);
          saveDb();
          deps.broadcastUserState(user.id);
          deps.broadcastAdminUpdate();

          return res.json({
            success: true,
            order_id: order.id,
            phone: order.phone,
            price: chargeInr,
            server: 1,
            country: order.country,
            status: 'WAIT_CODE',
            password: extractPasswordFromCredentials(purchased.credentials),
            balance: user.balance,
          });
        } catch (err) {
          user.balance = Number((user.balance + chargeInr).toFixed(2));
          saveDb();
          return res.status(502).json({
            success: false,
            error: deps.sanitizeUserServiceError(err, 'Unable to complete purchase right now. Please retry.'),
          });
        }
      }

      // -------------------- SERVER 2 & 3: WHATSAPP / ALL APP OTP --------------------
      if (!srv?.url || !apiKey) {
        return res.status(503).json({ success: false, error: `Server ${serverNo} is not configured.` });
      }

      const rawCountryId = String(body.country ?? body.country_code ?? '').trim();
      if (!rawCountryId) {
        return res.status(400).json({
          success: false,
          error: 'Field "country" (country ID from /v1/countries) is required.',
        });
      }
      const svcCode =
        serverNo === 2 ? 'wa' : String(body.service || '').trim().toLowerCase();
      if (serverNo === 3 && !svcCode) {
        return res.status(400).json({
          success: false,
          error: 'Field "service" (app code from /v1/apps, e.g. "ig") is required for Server 3.',
        });
      }

      let quote;
      try {
        quote = await resolveTigerBuyQuote(
          srv.url,
          apiKey,
          svcCode,
          rawCountryId,
          margin,
          db.settings.usdtRate,
          srv.currency || 'auto',
        );
      } catch (err) {
        return res.status(400).json({
          success: false,
          error: deps.sanitizeUserServiceError(err, 'Currently out of stock for this country.'),
        });
      }

      // Hard zero-loss gate
      if (
        !Number.isFinite(quote.sellingPriceInr) ||
        quote.sellingPriceInr <= 0 ||
        !Number.isFinite(quote.providerCostInr) ||
        quote.providerCostInr <= 0 ||
        quote.sellingPriceInr < Math.ceil(quote.providerCostInr)
      ) {
        return res.status(400).json({
          success: false,
          error: 'Unable to verify safe live price right now. Please try again.',
        });
      }

      if (hasMaxPrice && quote.sellingPriceInr > maxPriceRaw) {
        return res.status(400).json({
          success: false,
          error: `Live price ₹${quote.sellingPriceInr} exceeds your max_price ₹${maxPriceRaw}.`,
        });
      }

      const chargeInr = quote.sellingPriceInr;
      if (user.balance < chargeInr) {
        return res.status(402).json({
          success: false,
          error: `Insufficient balance. Required ₹${chargeInr}, available ₹${user.balance}.`,
        });
      }

      user.balance = Number((user.balance - chargeInr).toFixed(2));
      saveDb();

      try {
        const issued = await buyTigerNumber(srv.url, apiKey, quote);
        const countryMeta = resolveCountryMeta({ code: rawCountryId });
        const order: ServerOrder = {
          id: `${serverNo === 2 ? 'W' : 'A'}-${Date.now().toString(36).slice(-6).toUpperCase()}`,
          userId: user.id,
          kind: serverNo === 2 ? 'WhatsApp' : 'AppOTP',
          country: countryMeta.name || `Country ${rawCountryId}`,
          phone: issued.phone,
          price: chargeInr,
          status: 'WAIT_CODE',
          provider: 'tiger',
          activationId: issued.activationId,
          viaApi: true,
          date: nowTimestamp(),
        };
        db.orders.unshift(order);
        saveDb();
        deps.broadcastUserState(user.id);
        deps.broadcastAdminUpdate();

        return res.json({
          success: true,
          order_id: order.id,
          phone: order.phone,
          price: chargeInr,
          server: serverNo,
          ...(serverNo === 3 ? { service: svcCode } : {}),
          country: order.country,
          status: 'WAIT_CODE',
          balance: user.balance,
        });
      } catch (err) {
        user.balance = Number((user.balance + chargeInr).toFixed(2));
        saveDb();
        return res.status(502).json({
          success: false,
          error: deps.sanitizeUserServiceError(err, 'Unable to purchase number right now. Please retry.'),
        });
      }
    } finally {
      deps.inFlightUserBuys.delete(user.id);
    }
  });

  // 7. Get Order Status / OTP / TG Login Code
  router.get('/v1/order/:id', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const { user } = auth;

    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id && o.userId === user.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    const serverNo = order.kind === 'TG' ? 1 : order.kind === 'WhatsApp' ? 2 : 3;

    // Server 1 (Lolzteam): poll Telegram login code if not yet stored
    if (order.kind === 'TG' && order.provider === 'lolzteam' && order.providerOrderId) {
      if (!order.code) {
        const srv = db.servers.find((s) => s.no === 1);
        if (srv?.url && srv.key) {
          try {
            const { code } = await fetchLolzteamLoginCode(srv.url, srv.key, order.providerOrderId);
            if (code) {
              order.code = code;
              saveDb();
              deps.broadcastUserState(user.id);
            }
          } catch {
            // Code not received yet — return WAIT_CODE cleanly
          }
        }
      }
      return res.json({
        success: true,
        order_id: order.id,
        phone: order.phone || '',
        code: order.code || null,
        status: order.code ? 'DONE' : 'WAIT_CODE',
        price: order.price,
        server: 1,
        country: order.country || '',
        password: extractPasswordFromCredentials(order.credentials),
      });
    }

    // Server 2 & 3 (Tiger): live OTP check
    if (
      (order.kind === 'WhatsApp' || order.kind === 'AppOTP') &&
      (order.status === 'WAIT_CODE' || order.status === 'WAIT_RETRY') &&
      order.activationId &&
      !deps.inFlightOrderLocks.has(order.id)
    ) {
      const srv = db.servers.find((s) => s.no === serverNo);
      const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
      const apiKey = srv?.key || (serverNo === 3 ? s2Key : '');
      if (srv?.url && apiKey) {
        deps.inFlightOrderLocks.add(order.id);
        try {
          const result = await checkTigerOtp(srv.url, apiKey, order.activationId);
          if (result.code && (result.status === 'DONE' || result.status === 'WAIT_RETRY')) {
            order.status = 'DONE';
            order.code = result.code;
            saveDb();
            deps.broadcastUserState(user.id);
          } else if (result.status === 'WAIT_RETRY') {
            order.status = 'WAIT_RETRY';
            saveDb();
          } else if (result.status === 'CANCELLED') {
            if (deps.refundOrderOnce(order, user)) {
              deps.broadcastUserState(user.id);
              deps.broadcastAdminUpdate();
            }
          }
        } catch {
          // Keep current state on transient upstream timeout
        } finally {
          deps.inFlightOrderLocks.delete(order.id);
        }
      }
    }

    return res.json({
      success: true,
      order_id: order.id,
      phone: order.phone || '',
      code: order.code || null,
      status: order.status,
      price: order.price,
      server: serverNo,
      country: order.country || '',
    });
  });

  // 8. List Recent Orders
  router.get('/v1/orders', (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.floor(limitRaw))) : 20;
    const db = getDb();
    const list = db.orders
      .filter((o) => o.userId === auth.user.id && (o.kind === 'TG' || o.kind === 'WhatsApp' || o.kind === 'AppOTP'))
      .slice(0, limit)
      .map((o) => ({
        order_id: o.id,
        server: o.kind === 'TG' ? 1 : o.kind === 'WhatsApp' ? 2 : 3,
        country: o.country || '',
        phone: o.phone || '',
        price: o.price,
        status: o.kind === 'TG' && o.provider === 'lolzteam' && !o.code ? 'WAIT_CODE' : o.status,
        code: o.code || null,
        date: o.date,
      }));
    return res.json({ success: true, count: list.length, orders: list });
  });

  // 9. Cancel & Refund (Server 2 & 3 ONLY; Server 1 strictly non-refundable)
  router.post('/v1/cancel/:id', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const { user } = auth;

    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id && o.userId === user.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    if (order.kind === 'TG') {
      return res.status(400).json({
        success: false,
        error: 'Server 1 Telegram accounts are strictly non-refundable and cannot be cancelled.',
      });
    }
    if (order.status !== 'WAIT_CODE' && order.status !== 'WAIT_RETRY') {
      return res.status(400).json({
        success: false,
        error: `Order cannot be cancelled in status ${order.status}.`,
      });
    }
    if (deps.inFlightOrderLocks.has(order.id)) {
      return res.status(429).json({
        success: false,
        error: 'Cancellation already in progress. Please wait a moment.',
      });
    }

    deps.inFlightOrderLocks.add(order.id);
    try {
      const serverNo = order.kind === 'WhatsApp' ? 2 : 3;
      const srv = db.servers.find((s) => s.no === serverNo);
      const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
      const apiKey = srv?.key || (serverNo === 3 ? s2Key : '');

      if (order.activationId && srv?.url && apiKey) {
        try {
          const result = await cancelTigerOtp(srv.url, apiKey, order.activationId);
          if (result.outcome === 'DONE' && result.code) {
            order.status = 'DONE';
            order.code = result.code;
            saveDb();
            deps.broadcastUserState(user.id);
            return res.json({
              success: true,
              order_id: order.id,
              status: 'DONE',
              code: result.code,
              refunded: false,
              balance: user.balance,
            });
          }
        } catch (err) {
          return res.status(400).json({
            success: false,
            error: deps.sanitizeUserServiceError(
              err,
              'Cancellation could not be confirmed yet. Please wait a moment and retry.',
            ),
          });
        }
      }

      const didRefund = deps.refundOrderOnce(order, user);
      deps.broadcastUserState(user.id);
      deps.broadcastAdminUpdate();
      return res.json({
        success: true,
        order_id: order.id,
        status: 'CANCELLED',
        refunded: didRefund,
        balance: user.balance,
      });
    } finally {
      deps.inFlightOrderLocks.delete(order.id);
    }
  });

  // 10. Retry SMS (Server 2 & 3)
  router.post('/v1/retry/:id', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const { user } = auth;

    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id && o.userId === user.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    if ((order.kind !== 'WhatsApp' && order.kind !== 'AppOTP') || !order.activationId) {
      return res.status(400).json({ success: false, error: 'Retry SMS is only supported for Server 2 & 3 OTP orders.' });
    }
    if (order.status !== 'WAIT_CODE' && order.status !== 'WAIT_RETRY') {
      return res.status(400).json({ success: false, error: 'Retry SMS is not available for this order status.' });
    }

    const serverNo = order.kind === 'WhatsApp' ? 2 : 3;
    const srv = db.servers.find((s) => s.no === serverNo);
    const s2Key = db.servers.find((s) => s.no === 2)?.key || '';
    const apiKey = srv?.key || (serverNo === 3 ? s2Key : '');
    if (!srv?.url || !apiKey) {
      return res.status(503).json({ success: false, error: 'Service temporarily unavailable.' });
    }

    try {
      await retryTigerOtp(srv.url, apiKey, order.activationId);
      order.status = 'WAIT_CODE';
      order.code = undefined;
      saveDb();
      return res.json({ success: true, order_id: order.id, status: 'WAIT_CODE' });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error: deps.sanitizeUserServiceError(err, 'Unable to request another SMS right now.'),
      });
    }
  });

  // 11. Server 1 Telethon Session String
  router.get('/v1/session', async (req, res) => {
    const auth = authenticateApiKey(req, res);
    if (!auth) return;
    const { user } = auth;

    const orderId = String(req.query.order_id || '').trim();
    if (!orderId) {
      return res.status(400).json({ success: false, error: 'Query parameter "order_id" is required.' });
    }

    const db = getDb();
    const order = db.orders.find((o) => o.id === orderId && o.userId === user.id);
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    if (order.kind !== 'TG' || order.provider !== 'lolzteam' || !order.providerOrderId) {
      return res.status(400).json({ success: false, error: 'Session string is not available for this order.' });
    }

    if (order.sessionString) {
      return res.json({
        success: true,
        order_id: order.id,
        session_string: order.sessionString,
      });
    }

    const srv = db.servers.find((s) => s.no === 1);
    if (!srv?.url || !srv.key) {
      return res.status(503).json({ success: false, error: 'Server 1 is not configured.' });
    }

    try {
      const result = await fetchLolzteamSessionString(srv.url, srv.key, order.providerOrderId);
      order.sessionString = result.stringSession;
      saveDb();
      return res.json({
        success: true,
        order_id: order.id,
        session_string: result.stringSession,
        dc_id: result.dcId || undefined,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: deps.sanitizeUserServiceError(
          err,
          'Session string is not available for this account. Use /v1/order/{id} for login code.',
        ),
      });
    }
  });

  return router;
}
