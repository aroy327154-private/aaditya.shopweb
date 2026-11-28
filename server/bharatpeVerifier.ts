import { normalizeUtr } from './store.ts';
import { validateExternalApiUrl } from './security.ts';

export interface BharatpeTransaction {
  txId: string;
  bankReferenceNo: string;
  amount: number;
  status: string;
  payerName: string;
  timestamp: string;
}

export interface BharatpeCredentials {
  merchantId: string;
  token: string;
  cookie?: string;
  proxyUrl?: string;
}

export const DEFAULT_BHARATPE_TRANSACTIONS_ENDPOINT =
  'https://payments-tesseract.bharatpe.in/api/v1/merchant/transactions';

function sanitizeToken(raw: string): string {
  let clean = String(raw || '').trim();
  if ((clean.startsWith('"') && clean.endsWith('"')) || (clean.startsWith("'") && clean.endsWith("'"))) {
    clean = clean.slice(1, -1).trim();
  }
  if (/^bearer\s+/i.test(clean)) {
    clean = clean.replace(/^bearer\s+/i, '').trim();
  }
  return clean.replace(/[\r\n]+/g, '').trim();
}

function sanitizeCookie(raw?: string): string {
  return String(raw || '')
    .replace(/[\r\n]+/g, '')
    .trim();
}

function isSuccessfulStatus(rawStatus: unknown): boolean {
  if (rawStatus === true) return true;
  const norm = String(rawStatus || '')
    .trim()
    .toUpperCase();
  if (!norm) return true;
  return (
    norm === 'SUCCESS' ||
    norm === 'SUCCESSFUL' ||
    norm === 'COMPLETED' ||
    norm === 'SETTLED' ||
    norm === 'CREDITED' ||
    norm === 'PAID' ||
    norm === 'CAPTURED'
  );
}

function parseTransactionItem(raw: unknown): BharatpeTransaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;

  const rawRef =
    item.bankReferenceNo ??
    item.utr ??
    item.rrn ??
    item.upiRefNo ??
    item.referenceNumber ??
    item.bankRefNo ??
    '';
  const rawTxId =
    item.id ??
    item.transactionId ??
    item.txnId ??
    item.paymentId ??
    item.orderId ??
    rawRef ??
    '';
  const rawAmount = item.amount ?? item.txnAmount ?? item.transactionAmount ?? item.value ?? 0;
  const numericAmount =
    typeof rawAmount === 'number'
      ? rawAmount
      : parseFloat(String(rawAmount).replace(/[^0-9.]/g, ''));

  const bankReferenceNo = String(rawRef || '').trim();
  const txId = String(rawTxId || '').trim();
  if ((!bankReferenceNo && !txId) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
    return null;
  }

  return {
    txId: txId || bankReferenceNo,
    bankReferenceNo,
    amount: Math.round(numericAmount * 100) / 100,
    status: String(item.status ?? item.txnStatus ?? 'SUCCESS').trim(),
    payerName: String(item.payerName ?? item.customerName ?? item.senderName ?? '').trim(),
    timestamp: String(item.paymentTimestamp ?? item.createdAt ?? item.transactionTime ?? '').trim(),
  };
}

function extractTransactionList(payload: unknown): BharatpeTransaction[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as Record<string, unknown>;
  const data = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null;

  const candidates: unknown[] = [];
  if (data && Array.isArray(data.transactions)) {
    candidates.push(...data.transactions);
  } else if (Array.isArray(root.transactions)) {
    candidates.push(...root.transactions);
  } else if (data && Array.isArray(data.list)) {
    candidates.push(...data.list);
  } else if (Array.isArray(root.data)) {
    candidates.push(...root.data);
  }

  const parsed: BharatpeTransaction[] = [];
  for (const row of candidates) {
    const tx = parseTransactionItem(row);
    if (tx) parsed.push(tx);
  }
  return parsed;
}

function isCloudflareBlock(status: number, contentType: string, bodyText: string, cfRay: string | null): boolean {
  if (status !== 403 && status !== 503) return false;
  const lowerBody = bodyText.toLowerCase();
  const isHtml = contentType.toLowerCase().includes('text/html') || lowerBody.includes('<!doctype html') || lowerBody.includes('<html');
  return (
    isHtml &&
    (Boolean(cfRay) ||
      lowerBody.includes('cloudflare') ||
      lowerBody.includes('attention required') ||
      lowerBody.includes('cf-browser-verification') ||
      lowerBody.includes('just a moment'))
  );
}

export async function fetchBharatpeTransactions(
  creds: BharatpeCredentials,
  lookbackDays = 3,
): Promise<BharatpeTransaction[]> {
  const mid = String(creds.merchantId || '').trim();
  const token = sanitizeToken(creds.token);
  const cookie = sanitizeCookie(creds.cookie);

  if (!mid || !token) {
    throw new Error('BharatPe Merchant ID and API Token are required');
  }

  let baseEndpoint = DEFAULT_BHARATPE_TRANSACTIONS_ENDPOINT;
  const customProxy = String(creds.proxyUrl || '').trim();
  if (customProxy) {
    const check = validateExternalApiUrl(customProxy);
    if (!check.ok) {
      throw new Error(`Invalid BharatPe Proxy URL: ${check.error}`);
    }
    baseEndpoint = check.url.toString();
  }

  const nowMs = Date.now();
  const sDate = nowMs - Math.max(1, lookbackDays) * 24 * 60 * 60 * 1000;
  const eDate = nowMs;

  const url = new URL(baseEndpoint);
  if (!url.searchParams.has('module')) url.searchParams.set('module', 'PAYMENT_QR');
  if (!url.searchParams.has('merchantId')) url.searchParams.set('merchantId', mid);
  if (!url.searchParams.has('sDate')) url.searchParams.set('sDate', String(sDate));
  if (!url.searchParams.has('eDate')) url.searchParams.set('eDate', String(eDate));

  const headers: Record<string, string> = {
    token,
    Accept: 'application/json, text/plain, */*',
    'Accept-Language': 'en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7',
    Origin: 'https://enterprise.bharatpe.in',
    Referer: 'https://enterprise.bharatpe.in/',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  };
  if (cookie) {
    headers.Cookie = cookie;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    const cfRay = res.headers.get('cf-ray');
    const text = await res.text();

    if (isCloudflareBlock(res.status, contentType, text, cfRay)) {
      throw new Error(
        'BharatPe Cloudflare blocked this server IP (non-India server, HTTP 403) — your token is NOT expired. Add an India Proxy / Relay URL in BharatPe settings or host the server on an India IP.',
      );
    }

    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    const upstreamMsg =
      (typeof parsed.message === 'string' && parsed.message.trim()) ||
      (typeof parsed.error === 'string' && parsed.error.trim()) ||
      (typeof parsed.responseMessage === 'string' && parsed.responseMessage.trim()) ||
      '';

    if (res.status === 401 || res.status === 403) {
      throw new Error(
        upstreamMsg
          ? `BharatPe rejected credentials (${res.status}): ${upstreamMsg}`
          : `BharatPe rejected credentials (HTTP ${res.status}). Check Merchant ID, Token, and optional Session Cookie.`,
      );
    }
    if (!res.ok) {
      throw new Error(upstreamMsg || `BharatPe API returned HTTP ${res.status}`);
    }

    if (
      parsed.status === false ||
      parsed.responseCode === 401 ||
      parsed.responseCode === 403 ||
      String(parsed.status || '').toUpperCase() === 'FAILURE'
    ) {
      throw new Error(
        upstreamMsg || 'BharatPe rejected the request — check Merchant ID, Token, and Session Cookie.',
      );
    }

    return extractTransactionList(parsed);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('BharatPe verification timed out. Please retry.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function testBharatpeConnection(
  creds: BharatpeCredentials,
): Promise<{ ok: true; count: number; detail: string }> {
  const list = await fetchBharatpeTransactions(creds, 3);
  return {
    ok: true,
    count: list.length,
    detail: `Connected to BharatPe Merchant ${creds.merchantId.trim()} · ${list.length} recent QR transaction(s) found`,
  };
}

export function doesBharatpeTxMatchDeposit(
  tx: BharatpeTransaction,
  targetUtr: string,
  targetAmount: number,
): boolean {
  if (!isSuccessfulStatus(tx.status)) return false;
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) return false;
  if (Math.abs(tx.amount - targetAmount) >= 0.01) return false;

  const normTarget = normalizeUtr(targetUtr);
  if (normTarget.length < 6) return false;

  const normRef = normalizeUtr(tx.bankReferenceNo);
  const normTxId = normalizeUtr(tx.txId);

  return (Boolean(normRef) && normRef === normTarget) || (Boolean(normTxId) && normTxId === normTarget);
}

export async function verifySingleDepositViaBharatpe(
  creds: BharatpeCredentials,
  utr: string,
  amount: number,
  excludeTxIds?: Set<string>,
): Promise<{
  matched: boolean;
  matchedTxId?: string;
  matchedBankRef?: string;
  payerName?: string;
}> {
  const list = await fetchBharatpeTransactions(creds, 3);
  const found = list.find((tx) => {
    const normId = normalizeUtr(tx.txId);
    if (excludeTxIds && normId && excludeTxIds.has(normId)) return false;
    return doesBharatpeTxMatchDeposit(tx, utr, amount);
  });

  if (!found) return { matched: false };
  return {
    matched: true,
    matchedTxId: normalizeUtr(found.txId) || normalizeUtr(found.bankReferenceNo),
    matchedBankRef: found.bankReferenceNo || found.txId,
    payerName: found.payerName,
  };
}
