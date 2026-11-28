import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { normalizeUtr, type ServerImapSettings } from './store.ts';

export interface ParsedPaymentEmail {
  uid: number;
  mailbox: string;
  messageId: string;
  subject: string;
  from: string;
  date: string;
  bodyText: string;
}

export interface EmailMatchEvaluation {
  matched: boolean;
  reason: string;
  detectedAmounts: number[];
  detectedIds: string[];
}

export interface ImapInspectEmailRow {
  uid: number;
  mailbox: string;
  subject: string;
  from: string;
  date: string;
  detectedAmounts: number[];
  detectedIds: string[];
  matchStatus?: 'matched' | 'unmatched';
  matchReason?: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#8377;?|&#x20b9;?|&rupee;/gi, '₹')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    });
}

function stripHtml(html: string): string {
  const spaced = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/?(?:br|p|div|tr|td|th|li|h[1-6]|span|strong|b|table|section)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return cleanText(decodeHtmlEntities(spaced));
}

function cleanText(raw: string): string {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips accidental labels pasted by users (e.g. "UTR: 432112345678", "Payment ID - FMP12345")
 * so both FamPay Payment IDs and 12-digit bank UTRs match cleanly.
 */
export function cleanSubmittedUtr(raw: string): string {
  let s = cleanText(raw);
  s = s.replace(
    /^(?:upi\s*)?(?:utr|rrn|ref(?:erence)?\s*(?:id|no\.?|number)?|payment\s*id|txn\s*id|transaction\s*id|order\s*id)\s*[:#\-]?\s*/i,
    '',
  );
  return s.trim().slice(0, 48);
}

function normalizeMessageId(raw: string | undefined, mailbox: string, uid: number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^[<\s]+|[>\s]+$/g, '')
    .toLowerCase();
  if (cleaned.length >= 4) return cleaned;
  return `uid:${mailbox.toLowerCase()}:${uid}`;
}

function createImapClient(cfg: ServerImapSettings): ImapFlow {
  return new ImapFlow({
    host: cfg.host || 'imap.gmail.com',
    port: Number(cfg.port) || 993,
    secure: true,
    auth: {
      user: cfg.email,
      pass: cfg.appPassword,
    },
    logger: false,
    connectionTimeout: 15_000,
    greetingTimeout: 12_000,
    socketTimeout: 35_000,
  });
}

function expandSenderKeywords(senderFilter: string): string[] {
  const raw = senderFilter
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (raw.length === 0) return [];

  const expanded = new Set<string>(raw);
  // FamPay rebranded to FamApp / FamX (Trio / IDFC First Bank backend alerts).
  // Automatically expand default fampay/famapp keywords so official rebranded alerts never get dropped.
  if (expanded.has('fampay') || expanded.has('famapp') || expanded.has('famx')) {
    expanded.add('fampay');
    expanded.add('famapp');
    expanded.add('famx');
    expanded.add('fam.in');
    expanded.add('fampay.in');
    expanded.add('trio');
    expanded.add('idfc');
  }
  return Array.from(expanded);
}

export async function testImapConnection(
  cfg: ServerImapSettings,
): Promise<{ ok: true; detail: string }> {
  if (!cfg.email || !cfg.appPassword) {
    throw new Error('Gmail address and Google App Password are required');
  }
  const client = createImapClient(cfg);
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const status = await client.status('INBOX', { messages: true, unseen: true });
      const total = status && typeof status === 'object' ? (status.messages ?? 0) : 0;
      const unseen = status && typeof status === 'object' ? (status.unseen ?? 0) : 0;
      return {
        ok: true,
        detail: `Connected to ${cfg.host}:${cfg.port} · INBOX (${total} emails, ${unseen} unread)`,
      };
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
}

async function fetchEmailsByUids(
  client: ImapFlow,
  mailbox: string,
  uids: number[],
): Promise<ParsedPaymentEmail[]> {
  if (uids.length === 0) return [];
  const results: ParsedPaymentEmail[] = [];
  // Fetch in small batches to avoid Gmail socket timeouts on large HTML emails
  const BATCH = 15;
  for (let i = 0; i < uids.length; i += BATCH) {
    const chunk = uids.slice(i, i + BATCH);
    for await (const msg of client.fetch(chunk, { source: true, envelope: true }, { uid: true })) {
      if (!msg.source) continue;
      try {
        const parsed = await simpleParser(msg.source);
        const subject = cleanText(parsed.subject || msg.envelope?.subject || '');
        const from = cleanText(parsed.from?.text || '');
        const textBody = cleanText(decodeHtmlEntities(parsed.text || ''));
        const htmlBody = typeof parsed.html === 'string' ? stripHtml(parsed.html) : '';
        const bodyText = cleanText(`${subject} ${from} ${textBody} ${htmlBody}`);
        const messageId = normalizeMessageId(
          parsed.messageId || msg.envelope?.messageId,
          mailbox,
          msg.uid,
        );
        results.push({
          uid: msg.uid,
          mailbox,
          messageId,
          subject,
          from,
          date: parsed.date ? parsed.date.toISOString() : '',
          bodyText,
        });
      } catch {
        // Skip malformed MIME email cleanly
      }
    }
  }
  return results;
}

async function searchUidsInMailbox(
  client: ImapFlow,
  searchTerms: string[],
  maxFallbackRecent: number,
  sinceDays = 7,
): Promise<{ targetedUids: number[]; recentUids: number[] }> {
  const targetedSet = new Set<number>();

  for (const term of searchTerms) {
    const trimmed = term.trim();
    if (trimmed.length < 6) continue;
    try {
      const hits = await client.search({ text: trimmed }, { uid: true });
      if (Array.isArray(hits)) {
        for (const uid of hits.slice(-10)) {
          targetedSet.add(uid);
        }
      }
    } catch {
      // Some IMAP providers don't support TEXT search on certain folders — fallback covers it
    }
  }

  let recentUids: number[] = [];
  if (maxFallbackRecent > 0) {
    const since = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
    let allUids: number[] = [];
    try {
      const res = await client.search({ since }, { uid: true });
      if (Array.isArray(res)) allUids = res;
    } catch {
      // fallback to ALL
    }
    if (allUids.length === 0) {
      try {
        const allRes = await client.search({ all: true }, { uid: true });
        if (Array.isArray(allRes)) allUids = allRes;
      } catch {
        // ignore
      }
    }
    recentUids = allUids
      .filter((uid) => !targetedSet.has(uid))
      .slice(-maxFallbackRecent)
      .reverse();
  }

  return {
    targetedUids: Array.from(targetedSet).sort((a, b) => b - a),
    recentUids,
  };
}

async function findAllMailFolder(client: ImapFlow): Promise<string | null> {
  try {
    const boxes = await client.list();
    for (const box of boxes) {
      if (box.specialUse === '\\All') return box.path;
    }
    const byName = boxes.find(
      (b) => b.path.toLowerCase() === '[gmail]/all mail' || b.path.toLowerCase() === 'all mail',
    );
    return byName ? byName.path : null;
  } catch {
    return null;
  }
}

export async function fetchRecentPaymentEmails(
  cfg: ServerImapSettings,
  maxMessages = 45,
  targetUtrs: string[] = [],
): Promise<ParsedPaymentEmail[]> {
  if (!cfg.email || !cfg.appPassword) {
    return [];
  }

  const client = createImapClient(cfg);
  const emails: ParsedPaymentEmail[] = [];
  const seenMsgIds = new Set<string>();

  const searchTerms = Array.from(
    new Set(
      targetUtrs
        .flatMap((raw) => {
          const cleaned = cleanSubmittedUtr(raw);
          const canon = normalizeUtr(cleaned);
          return [cleaned, canon].filter((x) => x.length >= 6);
        })
        .slice(0, 16),
    ),
  );

  const pushUnique = (list: ParsedPaymentEmail[]) => {
    for (const e of list) {
      if (!seenMsgIds.has(e.messageId)) {
        seenMsgIds.add(e.messageId);
        emails.push(e);
      }
    }
  };

  try {
    await client.connect();

    // 1. Primary scan: INBOX (targeted UTR hits first, then latest recent messages)
    const inboxLock = await client.getMailboxLock('INBOX');
    try {
      const { targetedUids, recentUids } = await searchUidsInMailbox(
        client,
        searchTerms,
        maxMessages,
        7,
      );
      if (targetedUids.length > 0) {
        pushUnique(await fetchEmailsByUids(client, 'INBOX', targetedUids));
      }
      if (recentUids.length > 0) {
        pushUnique(await fetchEmailsByUids(client, 'INBOX', recentUids));
      }
    } finally {
      inboxLock.release();
    }

    // 2. Secondary scan: [Gmail]/All Mail (catches archived / auto-filtered / Updates-tab receipts!)
    const allMailPath = await findAllMailFolder(client);
    if (allMailPath && allMailPath.toUpperCase() !== 'INBOX') {
      const allLock = await client.getMailboxLock(allMailPath);
      try {
        const { targetedUids, recentUids } = await searchUidsInMailbox(
          client,
          searchTerms,
          Math.min(18, maxMessages),
          5,
        );
        if (targetedUids.length > 0) {
          pushUnique(await fetchEmailsByUids(client, allMailPath, targetedUids));
        }
        if (recentUids.length > 0) {
          pushUnique(await fetchEmailsByUids(client, allMailPath, recentUids));
        }
      } finally {
        allLock.release();
      }
    }
  } finally {
    await client.logout().catch(() => {});
  }

  return emails.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.uid - a.uid);
}

/**
 * Extracts all bank UTRs (12-digit numeric) and FamPay/UPI Payment IDs from an email
 * so every identifier linked to a verified FamPay receipt is permanently marked used.
 */
export function extractPaymentIdentifiers(bodyText: string): string[] {
  const found = new Set<string>();
  const text = cleanText(bodyText);

  // 12-digit standard UPI UTR / RRN
  const twelveDigitRegex = /(?:^|[^0-9])([0-9]{12})(?:[^0-9]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = twelveDigitRegex.exec(text)) !== null) {
    const norm = normalizeUtr(m[1]);
    if (norm.length === 12) found.add(norm);
  }

  // Labeled UTR / RRN / Payment ID / Transaction ID / Reference ID / Order ID fields
  const labeledRegex =
    /(?:upi\s*ref(?:erence)?\s*(?:id|no\.?|number)?|utr(?:\s*no\.?|\s*number)?|rrn|payment\s*id|transaction\s*id|txn\s*id|ref(?:erence)?\s*(?:id|no\.?|number)|order\s*id)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\-_]{5,34})/gi;
  while ((m = labeledRegex.exec(text)) !== null) {
    const norm = normalizeUtr(m[1]);
    if (norm.length >= 6 && /\d/.test(norm)) {
      found.add(norm);
    }
  }

  // Common FamPay / FamApp / FamX / UPI prefixed transaction tokens
  const prefixedRegex =
    /(?:^|[^A-Za-z0-9])((?:FMP|FAM|FM|FP|UPI|P2M|P2P|TXN|T2\d|ORDER)[A-Z0-9\-_]{5,30})(?:[^A-Za-z0-9]|$)/gi;
  while ((m = prefixedRegex.exec(text)) !== null) {
    const norm = normalizeUtr(m[1]);
    if (norm.length >= 8 && /\d/.test(norm)) {
      found.add(norm);
    }
  }

  return Array.from(found);
}

export function extractAmountsFromEmail(bodyText: string): number[] {
  const text = cleanText(bodyText);
  const amounts = new Set<number>();

  const amountPatterns = [
    /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:\/-)?\s*(?:₹|rs\.?|inr)(?:[^a-z]|$)/gi,
    /(?:amount|amt|total|value|credited|received|paid|deposited|payment|credit|got)(?:\s+[a-z()₹.]{1,12}){0,3}\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi,
  ];

  for (const regex of amountPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const numeric = parseFloat(match[1].replace(/,/g, ''));
      if (Number.isFinite(numeric) && numeric > 0 && numeric < 10_000_000) {
        amounts.add(Number(numeric.toFixed(2)));
      }
    }
  }

  return Array.from(amounts);
}

function isOutgoingDebitOnlyEmail(bodyText: string): boolean {
  const lower = bodyText.toLowerCase();
  const hasIncomingSignal =
    /\b(received|credited|paid\s+you|sent\s+you|added\s+to\s+your|deposited|credit\s+alert|money\s+received|payment\s+received|you\s+got)\b/i.test(
      lower,
    );
  if (hasIncomingSignal) return false;

  const hasOutgoingSignal =
    /\b(you\s+paid|paid\s+to|sent\s+to|money\s+sent|debited|transferred\s+to|payment\s+sent|sent\s+₹|sent\s+rs\.?|sent\s+inr)\b/i.test(
      lower,
    );
  return hasOutgoingSignal;
}

function matchStandaloneToken(bodyText: string, rawToken: string): boolean {
  const clean = cleanSubmittedUtr(rawToken);
  const canonical = normalizeUtr(clean);
  if (canonical.length < 6) return false;

  const exactRegex = new RegExp(`(^|[^a-z0-9])${escapeRegExp(clean)}([^a-z0-9]|$)`, 'i');
  if (exactRegex.test(bodyText)) return true;

  // For pure numeric UTRs (10-16 digits), allow matching even if adjacent to letters (e.g. "UTR432112345678")
  // while still blocking longer numeric substrings
  if (/^\d{10,16}$/.test(canonical)) {
    const digitBoundaryRegex = new RegExp(`(^|[^0-9])${escapeRegExp(canonical)}([^0-9]|$)`);
    if (digitBoundaryRegex.test(bodyText)) return true;
  }

  // Allow formatted tokens with spaces, dashes, or underscores (e.g. "FMP-1234 5678")
  const flexiblePattern = canonical
    .split('')
    .map((ch) => escapeRegExp(ch))
    .join('[\\s\\-_]?');
  const flexibleRegex = new RegExp(`(^|[^a-z0-9])${flexiblePattern}([^a-z0-9]|$)`, 'i');
  return flexibleRegex.test(bodyText);
}

export function evaluateEmailMatch(
  email: ParsedPaymentEmail,
  targetUtr: string,
  targetAmount: number,
  senderFilter: string,
  targetInvoiceId?: string,
  requireInvoiceMatch = false,
): EmailMatchEvaluation {
  const cleanedUtr = cleanSubmittedUtr(targetUtr);
  const canonicalUtr = normalizeUtr(cleanedUtr);
  const detectedAmounts = extractAmountsFromEmail(email.bodyText);
  const detectedIds = extractPaymentIdentifiers(email.bodyText);

  if (canonicalUtr.length < 6 || targetAmount <= 0) {
    return { matched: false, reason: 'Invalid UTR or amount', detectedAmounts, detectedIds };
  }

  const filterKeywords = expandSenderKeywords(senderFilter);
  if (filterKeywords.length > 0) {
    const haystack = `${email.from} ${email.subject} ${email.bodyText}`.toLowerCase();
    const matchedFilter = filterKeywords.some((kw) => haystack.includes(kw));
    if (!matchedFilter) {
      return {
        matched: false,
        reason: `Blocked by Sender Filter (${senderFilter})`,
        detectedAmounts,
        detectedIds,
      };
    }
  }

  if (!matchStandaloneToken(email.bodyText, cleanedUtr)) {
    return { matched: false, reason: 'UTR / Payment ID not found in email', detectedAmounts, detectedIds };
  }

  if (isOutgoingDebitOnlyEmail(email.bodyText)) {
    return {
      matched: false,
      reason: 'Rejected: looks like an outgoing debit/sent email, not received payment',
      detectedAmounts,
      detectedIds,
    };
  }

  // Invoice ID / Payment Note verification for FamPay
  const cleanInv = normalizeUtr(targetInvoiceId || '');
  if (cleanInv.length >= 6) {
    const hasExpectedInvoice = matchStandaloneToken(email.bodyText, cleanInv);
    if (!hasExpectedInvoice) {
      if (requireInvoiceMatch) {
        return {
          matched: false,
          reason: `Strict Invoice Note Match enabled, but note ${cleanInv} not found in email`,
          detectedAmounts,
          detectedIds,
        };
      }
      // Even in smart mode, reject if the email explicitly carries a DIFFERENT ATG invoice ID
      const otherInvoiceMatch = email.bodyText.match(/(?:^|[^A-Z0-9])(ATG[A-Z0-9]{5,14})(?:[^A-Z0-9]|$)/i);
      if (otherInvoiceMatch && normalizeUtr(otherInvoiceMatch[1]) !== cleanInv) {
        return {
          matched: false,
          reason: `Email carries a different invoice note (${otherInvoiceMatch[1]})`,
          detectedAmounts,
          detectedIds,
        };
      }
    }
  }

  const amountMatched = detectedAmounts.some((amt) => Math.abs(amt - targetAmount) < 0.01);
  if (!amountMatched) {
    const seen = detectedAmounts.length > 0 ? detectedAmounts.map((a) => `₹${a}`).join(', ') : 'none';
    return {
      matched: false,
      reason: `UTR found, but ₹${targetAmount} did not match email amount (detected: ${seen})`,
      detectedAmounts,
      detectedIds,
    };
  }

  return { matched: true, reason: 'Matched UTR, amount & payment alert', detectedAmounts, detectedIds };
}

export function doesEmailMatchPayment(
  email: ParsedPaymentEmail,
  targetUtr: string,
  targetAmount: number,
  senderFilter: string,
  targetInvoiceId?: string,
  requireInvoiceMatch = false,
): boolean {
  return evaluateEmailMatch(
    email,
    targetUtr,
    targetAmount,
    senderFilter,
    targetInvoiceId,
    requireInvoiceMatch,
  ).matched;
}

export async function verifySingleDepositViaImap(
  cfg: ServerImapSettings,
  utr: string,
  amount: number,
  excludeUids?: Set<number>,
  invoiceId?: string,
  excludeMessageIds?: Set<string>,
): Promise<{
  matched: boolean;
  matchedSubject?: string;
  matchedUid?: number;
  matchedMessageId?: string;
  extractedIds?: string[];
  reason?: string;
}> {
  const cleanedUtr = cleanSubmittedUtr(utr);
  const emails = await fetchRecentPaymentEmails(cfg, 40, [cleanedUtr]);
  let closestReason = '';

  for (const e of emails) {
    if (excludeUids && excludeUids.has(e.uid)) continue;
    if (excludeMessageIds && excludeMessageIds.has(e.messageId)) continue;

    const evalRes = evaluateEmailMatch(
      e,
      cleanedUtr,
      amount,
      cfg.senderFilter || '',
      invoiceId,
      Boolean(cfg.requireInvoiceMatch),
    );
    if (evalRes.matched) {
      return {
        matched: true,
        matchedSubject: e.subject,
        matchedUid: e.uid,
        matchedMessageId: e.messageId,
        extractedIds: evalRes.detectedIds,
        reason: evalRes.reason,
      };
    }
    if (evalRes.reason.startsWith('UTR found') || evalRes.reason.startsWith('Strict Invoice')) {
      closestReason = evalRes.reason;
    }
  }

  return { matched: false, reason: closestReason || 'Payment email not found yet' };
}

/**
 * Admin-only diagnostic inspector: fetches recent emails from INBOX (+ All Mail fallback)
 * and optionally tests a UTR + Amount to show exact matching/rejection reasons.
 */
export async function inspectImapInbox(
  cfg: ServerImapSettings,
  opts?: { testUtr?: string; testAmount?: number; limit?: number },
): Promise<{
  totalScanned: number;
  emails: ImapInspectEmailRow[];
  matchedAny: boolean;
  summary: string;
}> {
  if (!cfg.email || !cfg.appPassword) {
    throw new Error('Gmail address and Google App Password are required');
  }
  const limit = Math.min(12, Math.max(3, Number(opts?.limit) || 8));
  const testUtr = opts?.testUtr ? cleanSubmittedUtr(opts.testUtr) : '';
  const testAmount = Number(opts?.testAmount) || 0;
  const hasTest = testUtr.length >= 6 && testAmount > 0;

  const emails = await fetchRecentPaymentEmails(
    cfg,
    hasTest ? 30 : limit,
    hasTest ? [testUtr] : [],
  );

  let matchedAny = false;
  const rows: ImapInspectEmailRow[] = [];

  for (const e of emails) {
    const detectedAmounts = extractAmountsFromEmail(e.bodyText);
    const detectedIds = extractPaymentIdentifiers(e.bodyText);
    let matchStatus: 'matched' | 'unmatched' | undefined;
    let matchReason: string | undefined;

    if (hasTest) {
      const ev = evaluateEmailMatch(
        e,
        testUtr,
        testAmount,
        cfg.senderFilter || '',
        undefined,
        Boolean(cfg.requireInvoiceMatch),
      );
      matchStatus = ev.matched ? 'matched' : 'unmatched';
      matchReason = ev.reason;
      if (ev.matched) matchedAny = true;
    }

    rows.push({
      uid: e.uid,
      mailbox: e.mailbox,
      subject: e.subject || '(No subject)',
      from: e.from || '(Unknown sender)',
      date: e.date,
      detectedAmounts,
      detectedIds,
      matchStatus,
      matchReason,
    });
  }

  // Prioritize matched rows first, then latest rows up to limit
  const sorted = [
    ...rows.filter((r) => r.matchStatus === 'matched'),
    ...rows.filter((r) => r.matchStatus !== 'matched'),
  ].slice(0, limit);

  const summary = hasTest
    ? matchedAny
      ? `MATCHED! Found payment email for UTR ${testUtr} (₹${testAmount}) among ${emails.length} recent emails.`
      : `Not matched across ${emails.length} recent emails. Check per-email reasons below (e.g. Sender Filter, Amount, or UTR).`
    : `Scanned ${emails.length} recent emails from Gmail (showing latest ${sorted.length}).`;

  return {
    totalScanned: emails.length,
    emails: sorted,
    matchedAny,
    summary,
  };
}
