import { validateExternalApiUrl } from './security.ts';
import type { ServerProviderCurrency } from './store.ts';

export interface ProviderCountryItem {
  code: string;
  iso?: string;
  name: string;
  flag: string;
  price: number;
  stock: number;
  retry?: boolean;
  source: 'api' | 'manual';
}

export interface ProviderTgAccount {
  id: string;
  source: 'api' | 'manual';
  title: string;
  countryCode: string;
  countryIso?: string;
  countryName: string;
  flag: string;
  price: number;
  origin: string;
  resaleOrigin?: string;
  spamStatus: 'Spam Free' | 'Temporary Spam' | 'Geo Spamblock' | 'Spam Blocked' | 'Not Checked';
  spamBlocked: boolean;
  isPremium: boolean;
  premiumEndsAt?: string | null;
  premiumDaysLeft?: number | null;
  twofa: string;
  dcId?: string;
  emailLinked?: boolean;
  channelsCount?: number;
  chatsCount?: number;
  conversationsCount?: number;
  contactsCount?: number;
  adminCount?: number;
  adminSubsCount?: number;
  starsCount?: number;
  giftsCount?: number;
  nftGiftsCount?: number;
  lastSeenAt?: string | null;
  sessionCreatedAt?: string | null;
  uploadedAt?: string | null;
  dialCode?: string;
  year?: string;
  categoryLabel?: string;
}

export interface ProviderAppItem {
  code: string;
  name: string;
  stock: number;
  minPrice: number | null;
}

// ============================================================
// GLOBAL COUNTRY NAME, ISO-2 & FLAG RESOLUTION
// ============================================================
const ISO_TO_NAME: Record<string, string> = {};
const NAME_TO_ISO: Record<string, string> = {};

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

for (let i = 65; i <= 90; i++) {
  for (let j = 65; j <= 90; j++) {
    const code = String.fromCharCode(i, j);
    if (!regionDisplayNames) continue;
    try {
      const label = regionDisplayNames.of(code);
      if (
        label &&
        label !== code &&
        !/unknown region/i.test(label) &&
        !/^[A-Z]{2}$/.test(label)
      ) {
        ISO_TO_NAME[code] = label;
        NAME_TO_ISO[label.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()] = code;
      }
    } catch {
      // Ignore invalid region code
    }
  }
}

const COUNTRY_NAME_ALIASES: Record<string, string> = {
  usa: 'US',
  'united states': 'US',
  'united states of america': 'US',
  'united states virtual': 'US',
  'us virtual': 'US',
  uk: 'GB',
  england: 'GB',
  britain: 'GB',
  'great britain': 'GB',
  'united kingdom': 'GB',
  russia: 'RU',
  'russian federation': 'RU',
  uae: 'AE',
  'united arab emirates': 'AE',
  'viet nam': 'VN',
  vietnam: 'VN',
  'south korea': 'KR',
  'korea south': 'KR',
  'republic of korea': 'KR',
  'north korea': 'KP',
  turkiye: 'TR',
  turkey: 'TR',
  'czech republic': 'CZ',
  czechia: 'CZ',
  'ivory coast': 'CI',
  'cote d ivoire': 'CI',
  iran: 'IR',
  laos: 'LA',
  syria: 'SY',
  bolivia: 'BO',
  venezuela: 'VE',
  tanzania: 'TZ',
  moldova: 'MD',
  taiwan: 'TW',
  palestine: 'PS',
  'hong kong': 'HK',
  macau: 'MO',
  macao: 'MO',
  'north macedonia': 'MK',
  macedonia: 'MK',
  'dr congo': 'CD',
  'congo dr': 'CD',
  'democratic republic of the congo': 'CD',
  'republic of the congo': 'CG',
  congo: 'CG',
  myanmar: 'MM',
  burma: 'MM',
  eswatini: 'SZ',
  swaziland: 'SZ',
  'cape verde': 'CV',
  'cabo verde': 'CV',
  'bosnia and herzegovina': 'BA',
  bosnia: 'BA',
  brunei: 'BN',
  'east timor': 'TL',
  'timor leste': 'TL',
  reunion: 'RE',
  kosovo: 'XK',
};

for (const [alias, iso] of Object.entries(COUNTRY_NAME_ALIASES)) {
  NAME_TO_ISO[alias] = iso;
}

const ISO3_TO_ISO2: Record<string, string> = {
  AFG: 'AF', ALB: 'AL', DZA: 'DZ', ASM: 'AS', AND: 'AD', AGO: 'AO', AIA: 'AI', ATG: 'AG',
  ARG: 'AR', ARM: 'AM', ABW: 'AW', AUS: 'AU', AUT: 'AT', AZE: 'AZ', BHS: 'BS', BHR: 'BH',
  BGD: 'BD', BRB: 'BB', BLR: 'BY', BEL: 'BE', BLZ: 'BZ', BEN: 'BJ', BMU: 'BM', BTN: 'BT',
  BOL: 'BO', BIH: 'BA', BWA: 'BW', BRA: 'BR', BRN: 'BN', BGR: 'BG', BFA: 'BF', BDI: 'BI',
  CPV: 'CV', KHM: 'KH', CMR: 'CM', CAN: 'CA', CYM: 'KY', CAF: 'CF', TCD: 'TD', CHL: 'CL',
  CHN: 'CN', COL: 'CO', COM: 'KM', COG: 'CG', COD: 'CD', CRI: 'CR', CIV: 'CI', HRV: 'HR',
  CUB: 'CU', CYP: 'CY', CZE: 'CZ', DNK: 'DK', DJI: 'DJ', DMA: 'DM', DOM: 'DO', ECU: 'EC',
  EGY: 'EG', SLV: 'SV', GNQ: 'GQ', ERI: 'ER', EST: 'EE', SWZ: 'SZ', ETH: 'ET', FJI: 'FJ',
  FIN: 'FI', FRA: 'FR', GUF: 'GF', GAB: 'GA', GMB: 'GM', GEO: 'GE', DEU: 'DE', GHA: 'GH',
  GIB: 'GI', GRC: 'GR', GRD: 'GD', GLP: 'GP', GTM: 'GT', GIN: 'GN', GNB: 'GW', GUY: 'GY',
  HTI: 'HT', HND: 'HN', HKG: 'HK', HUN: 'HU', ISL: 'IS', IND: 'IN', IDN: 'ID', IRN: 'IR',
  IRQ: 'IQ', IRL: 'IE', ISR: 'IL', ITA: 'IT', JAM: 'JM', JPN: 'JP', JOR: 'JO', KAZ: 'KZ',
  KEN: 'KE', PRK: 'KP', KOR: 'KR', KWT: 'KW', KGZ: 'KG', LAO: 'LA', LVA: 'LV', LBN: 'LB',
  LSO: 'LS', LBR: 'LR', LBY: 'LY', LIE: 'LI', LTU: 'LT', LUX: 'LU', MAC: 'MO', MKD: 'MK',
  MDG: 'MG', MWI: 'MW', MYS: 'MY', MDV: 'MV', MLI: 'ML', MLT: 'MT', MRT: 'MR', MUS: 'MU',
  MEX: 'MX', MDA: 'MD', MCO: 'MC', MNG: 'MN', MNE: 'ME', MAR: 'MA', MOZ: 'MZ', MMR: 'MM',
  NAM: 'NA', NPL: 'NP', NLD: 'NL', NCL: 'NC', NZL: 'NZ', NIC: 'NI', NER: 'NE', NGA: 'NG',
  NOR: 'NO', OMN: 'OM', PAK: 'PK', PSE: 'PS', PAN: 'PA', PNG: 'PG', PRY: 'PY', PER: 'PE',
  PHL: 'PH', POL: 'PL', PRT: 'PT', PRI: 'PR', QAT: 'QA', REU: 'RE', ROU: 'RO', RUS: 'RU',
  RWA: 'RW', KNA: 'KN', LCA: 'LC', VCT: 'VC', SAU: 'SA', SEN: 'SN', SRB: 'RS', SYC: 'SC',
  SLE: 'SL', SGP: 'SG', SVK: 'SK', SVN: 'SI', SOM: 'SO', ZAF: 'ZA', SSD: 'SS', ESP: 'ES',
  LKA: 'LK', SDN: 'SD', SUR: 'SR', SWE: 'SE', CHE: 'CH', SYR: 'SY', TWN: 'TW', TJK: 'TJ',
  TZA: 'TZ', THA: 'TH', TLS: 'TL', TGO: 'TG', TTO: 'TT', TUN: 'TN', TUR: 'TR', TKM: 'TM',
  UGA: 'UG', UKR: 'UA', ARE: 'AE', GBR: 'GB', USA: 'US', URY: 'UY', UZB: 'UZ', VEN: 'VE',
  VNM: 'VN', YEM: 'YE', ZMB: 'ZM', ZWE: 'ZW',
};

const ISO2_TO_ISO3: Record<string, string> = Object.fromEntries(
  Object.entries(ISO3_TO_ISO2).map(([iso3, iso2]) => [iso2, iso3]),
);

// Complete Tiger SMS / SMS-Activate numeric country IDs -> ISO-2
const TIGER_COUNTRY_ISO: Record<string, string> = {
  '0': 'RU',
  '1': 'UA',
  '2': 'KZ',
  '3': 'CN',
  '4': 'PH',
  '5': 'MM',
  '6': 'ID',
  '7': 'MY',
  '8': 'KE',
  '9': 'TZ',
  '10': 'VN',
  '11': 'KG',
  '12': 'US',
  '13': 'IL',
  '14': 'HK',
  '15': 'PL',
  '16': 'GB',
  '17': 'MG',
  '18': 'CD',
  '19': 'NG',
  '20': 'MO',
  '21': 'EG',
  '22': 'IN',
  '23': 'IE',
  '24': 'KH',
  '25': 'LA',
  '26': 'HT',
  '27': 'CI',
  '28': 'GM',
  '29': 'RS',
  '30': 'YE',
  '31': 'ZA',
  '32': 'RO',
  '33': 'CO',
  '34': 'EE',
  '35': 'AZ',
  '36': 'CA',
  '37': 'MA',
  '38': 'GH',
  '39': 'AR',
  '40': 'UZ',
  '41': 'CM',
  '42': 'TD',
  '43': 'DE',
  '44': 'LT',
  '45': 'HR',
  '46': 'SE',
  '47': 'IQ',
  '48': 'NL',
  '49': 'LV',
  '50': 'AT',
  '51': 'BY',
  '52': 'TH',
  '53': 'SA',
  '54': 'MX',
  '55': 'TW',
  '56': 'ES',
  '57': 'IR',
  '58': 'DZ',
  '59': 'SI',
  '60': 'BD',
  '61': 'SN',
  '62': 'TR',
  '63': 'CZ',
  '64': 'LK',
  '65': 'PE',
  '66': 'PK',
  '67': 'NZ',
  '68': 'GN',
  '69': 'ML',
  '70': 'VE',
  '71': 'ET',
  '72': 'MN',
  '73': 'BR',
  '74': 'AF',
  '75': 'UG',
  '76': 'AO',
  '77': 'CY',
  '78': 'FR',
  '79': 'PG',
  '80': 'MZ',
  '81': 'NP',
  '82': 'BE',
  '83': 'BG',
  '84': 'HU',
  '85': 'MD',
  '86': 'IT',
  '87': 'PY',
  '88': 'HN',
  '89': 'TN',
  '90': 'NI',
  '91': 'TL',
  '92': 'BO',
  '93': 'CR',
  '94': 'GT',
  '95': 'AE',
  '96': 'ZW',
  '97': 'PR',
  '98': 'SD',
  '99': 'TG',
  '100': 'KW',
  '101': 'SV',
  '102': 'LY',
  '103': 'JM',
  '104': 'TT',
  '105': 'EC',
  '106': 'SZ',
  '107': 'OM',
  '108': 'BA',
  '109': 'DO',
  '110': 'SY',
  '111': 'QA',
  '112': 'PA',
  '113': 'CU',
  '114': 'MR',
  '115': 'SL',
  '116': 'JO',
  '117': 'PT',
  '118': 'BB',
  '119': 'BI',
  '120': 'BJ',
  '121': 'BN',
  '122': 'BS',
  '123': 'BW',
  '124': 'BZ',
  '125': 'CF',
  '126': 'DM',
  '127': 'GD',
  '128': 'GE',
  '129': 'GR',
  '130': 'GW',
  '131': 'GY',
  '132': 'KM',
  '133': 'KN',
  '134': 'LR',
  '135': 'LS',
  '136': 'MW',
  '137': 'NA',
  '138': 'NE',
  '139': 'RW',
  '140': 'SK',
  '141': 'SR',
  '142': 'TJ',
  '143': 'MC',
  '144': 'BH',
  '145': 'RE',
  '146': 'ZM',
  '147': 'AM',
  '148': 'SO',
  '149': 'CG',
  '150': 'CL',
  '151': 'BF',
  '152': 'LB',
  '153': 'GA',
  '154': 'AL',
  '155': 'UY',
  '156': 'MU',
  '157': 'BT',
  '158': 'MV',
  '159': 'GP',
  '160': 'TM',
  '161': 'GF',
  '162': 'FI',
  '163': 'LC',
  '164': 'LU',
  '165': 'VC',
  '166': 'GQ',
  '167': 'DJ',
  '168': 'AG',
  '169': 'KY',
  '170': 'ME',
  '171': 'DK',
  '172': 'CH',
  '173': 'NO',
  '174': 'AU',
  '175': 'ER',
  '176': 'SS',
  '177': 'ST',
  '178': 'AW',
  '179': 'MS',
  '180': 'AI',
  '181': 'JP',
  '182': 'MK',
  '183': 'SC',
  '184': 'NC',
  '185': 'CV',
  '186': 'BM',
  '187': 'US',
  '188': 'PS',
  '189': 'FJ',
  '190': 'KR',
  '191': 'KP',
  '196': 'SG',
  '199': 'MT',
  '201': 'GI',
  '203': 'XK',
  '204': 'NU',
};

const DIAL_PREFIX_TO_ISO: Array<[string, string]> = [
  ['880', 'BD'],
  ['855', 'KH'],
  ['856', 'LA'],
  ['998', 'UZ'],
  ['996', 'KG'],
  ['992', 'TJ'],
  ['994', 'AZ'],
  ['995', 'GE'],
  ['993', 'TM'],
  ['977', 'NP'],
  ['971', 'AE'],
  ['966', 'SA'],
  ['964', 'IQ'],
  ['962', 'JO'],
  ['961', 'LB'],
  ['974', 'QA'],
  ['968', 'OM'],
  ['965', 'KW'],
  ['973', 'BH'],
  ['972', 'IL'],
  ['852', 'HK'],
  ['853', 'MO'],
  ['886', 'TW'],
  ['380', 'UA'],
  ['375', 'BY'],
  ['373', 'MD'],
  ['374', 'AM'],
  ['371', 'LV'],
  ['370', 'LT'],
  ['372', 'EE'],
  ['351', 'PT'],
  ['353', 'IE'],
  ['358', 'FI'],
  ['254', 'KE'],
  ['255', 'TZ'],
  ['256', 'UG'],
  ['251', 'ET'],
  ['234', 'NG'],
  ['233', 'GH'],
  ['237', 'CM'],
  ['212', 'MA'],
  ['213', 'DZ'],
  ['216', 'TN'],
  ['221', 'SN'],
  ['225', 'CI'],
  ['260', 'ZM'],
  ['263', 'ZW'],
  ['91', 'IN'],
  ['92', 'PK'],
  ['93', 'AF'],
  ['94', 'LK'],
  ['95', 'MM'],
  ['90', 'TR'],
  ['86', 'CN'],
  ['84', 'VN'],
  ['82', 'KR'],
  ['81', 'JP'],
  ['66', 'TH'],
  ['65', 'SG'],
  ['64', 'NZ'],
  ['63', 'PH'],
  ['62', 'ID'],
  ['61', 'AU'],
  ['60', 'MY'],
  ['58', 'VE'],
  ['57', 'CO'],
  ['56', 'CL'],
  ['55', 'BR'],
  ['54', 'AR'],
  ['52', 'MX'],
  ['51', 'PE'],
  ['49', 'DE'],
  ['48', 'PL'],
  ['47', 'NO'],
  ['46', 'SE'],
  ['45', 'DK'],
  ['44', 'GB'],
  ['43', 'AT'],
  ['41', 'CH'],
  ['40', 'RO'],
  ['39', 'IT'],
  ['34', 'ES'],
  ['33', 'FR'],
  ['32', 'BE'],
  ['31', 'NL'],
  ['30', 'GR'],
  ['27', 'ZA'],
  ['20', 'EG'],
  ['1', 'US'],
  ['7', 'RU'],
];

export function isoToEmojiFlag(iso?: string): string {
  const clean = String(iso || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌐';
  const base = 0x1f1e6;
  return String.fromCodePoint(
    base + clean.charCodeAt(0) - 65,
    base + clean.charCodeAt(1) - 65,
  );
}

function normalizeCountryKey(val: string): string {
  return val
    .toLowerCase()
    .replace(/[()[\],.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveCountryMeta(input: {
  code?: string;
  name?: string;
  phone?: string;
}): { code: string; iso: string; name: string; flag: string } {
  const rawCode = String(input.code || '').trim();
  const rawName = String(input.name || '').trim();
  const rawPhone = String(input.phone || '').replace(/[^\d]/g, '');

  let iso = '';

  // 1. Numeric Tiger SMS ID
  if (rawCode && TIGER_COUNTRY_ISO[rawCode]) {
    iso = TIGER_COUNTRY_ISO[rawCode];
  }

  // 2. Direct ISO-2 or ISO-3 code
  if (!iso && rawCode) {
    const upper = rawCode.toUpperCase();
    if (upper === 'UK') iso = 'GB';
    else if (ISO_TO_NAME[upper]) iso = upper;
    else if (ISO3_TO_ISO2[upper]) iso = ISO3_TO_ISO2[upper];
  }

  // 3. Name lookup (or code that is actually a country name)
  if (!iso && rawName) {
    const norm = normalizeCountryKey(rawName);
    iso = NAME_TO_ISO[norm] || '';
    if (!iso) {
      for (const [alias, candidateIso] of Object.entries(NAME_TO_ISO)) {
        if (norm === alias || (alias.length >= 4 && norm.includes(alias))) {
          iso = candidateIso;
          break;
        }
      }
    }
  }

  if (!iso && rawCode) {
    const normCode = normalizeCountryKey(rawCode);
    iso = NAME_TO_ISO[normCode] || '';
  }

  // 4. Phone dial prefix detection
  if (!iso && rawPhone) {
    for (const [prefix, candidateIso] of DIAL_PREFIX_TO_ISO) {
      if (rawPhone.startsWith(prefix)) {
        iso = candidateIso;
        break;
      }
    }
  }

  // Special case for Tiger SMS 12 (United States Virtual)
  let resolvedName = '';
  if (rawCode === '12' && (!rawName || /virtual|usa/i.test(rawName))) {
    resolvedName = 'United States (Virtual)';
  } else if (rawName && !/^[A-Z]{2,3}$/.test(rawName) && !/^Country\s*#?\d+$/i.test(rawName)) {
    resolvedName = rawName;
  } else if (iso && ISO_TO_NAME[iso]) {
    resolvedName = ISO_TO_NAME[iso];
  } else if (rawCode && rawCode !== 'INTL') {
    resolvedName = rawCode;
  } else {
    resolvedName = 'International';
  }

  const finalCode = iso || rawCode || 'INTL';
  return {
    code: finalCode,
    iso,
    name: resolvedName,
    flag: isoToEmojiFlag(iso),
  };
}

const POPULAR_COUNTRY_ISOS = [
  'IN', 'US', 'GB', 'ID', 'RU', 'UA', 'BR', 'PH', 'VN', 'TR', 'NG', 'PK', 'BD', 'EG',
  'ZA', 'KE', 'MX', 'CO', 'AR', 'TH', 'MY', 'DE', 'FR', 'ES', 'IT', 'PL', 'CA', 'AU',
  'AE', 'SA', 'KZ', 'UZ', 'SG', 'JP', 'KR', 'NL', 'SE', 'CH', 'RO', 'CZ', 'PT', 'GR',
];

export function getAllWorldCountries(): Array<{ code: string; iso: string; name: string; flag: string }> {
  const list = Object.entries(ISO_TO_NAME).map(([iso, name]) => ({
    code: iso,
    iso,
    name,
    flag: isoToEmojiFlag(iso),
  }));
  return list.sort((a, b) => {
    const ai = POPULAR_COUNTRY_ISOS.indexOf(a.iso);
    const bi = POPULAR_COUNTRY_ISOS.indexOf(b.iso);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.name.localeCompare(b.name);
  });
}

// ============================================================
// KNOWN APP OTP NAMES
// ============================================================
const KNOWN_APP_NAMES: Record<string, string> = {
  tg: 'Telegram',
  wa: 'WhatsApp',
  ig: 'Instagram',
  fb: 'Facebook',
  go: 'Google / Gmail / YouTube',
  lf: 'TikTok / Douyin',
  tw: 'Twitter / X',
  ds: 'Discord',
  am: 'Amazon',
  nf: 'Netflix',
  sn: 'Snapchat',
  fu: 'Snapchat',
  ub: 'Uber',
  oi: 'Tinder',
  vi: 'Viber',
  wx: 'WeChat',
  wb: 'WeChat',
  vk: 'VKontakte',
  ok: 'OK.ru',
  ya: 'Yandex',
  mc: 'Microsoft / Outlook',
  mm: 'Microsoft',
  tn: 'LinkedIn',
  ts: 'PayPal',
  mb: 'Yahoo',
  pm: 'AOL',
  hw: 'Alipay / Alibaba',
  re: 'Coinbase',
  bo: 'Wise',
  dh: 'eBay',
  ew: 'Nike',
  mt: 'Steam',
  bw: 'Signal',
  dp: 'ProtonMail',
  ai: 'OpenAI / ChatGPT',
  dr: 'OpenAI / ChatGPT',
  ka: 'Shopee',
  kt: 'KakaoTalk',
  nv: 'Naver',
  ni: 'Gojek',
  xk: 'DiDi',
  bl: 'BIGO LIVE',
  yl: 'Yalla',
  pf: 'POF.com',
  ma: 'Mail.ru',
  li: 'Baidu',
  gp: 'Ticketmaster',
  ot: 'Any Other App',
};

const POPULAR_APP_ORDER = [
  'tg',
  'wa',
  'ig',
  'go',
  'fb',
  'lf',
  'tw',
  'ds',
  'sn',
  'am',
  'nf',
  'ub',
  'ts',
  'mc',
  'mm',
  'oi',
  'vi',
  'vk',
  'bw',
  'ai',
  'dr',
  'ot',
];

function normalizeBaseUrl(raw: string): string {
  const check = validateExternalApiUrl(raw);
  if (!check.ok) throw new Error(check.error);
  return check.url.toString().replace(/\/+$/, '');
}

// ============================================================
// SERVER 1: LOLZTEAM MARKET API
// ============================================================
export async function testLolzteam(baseUrl: string, token: string): Promise<{ ok: boolean; detail: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const res = await fetch(`${cleanUrl}/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.error_description || data.error || `HTTP ${res.status}`));
  }
  const userObj = (data.user || data) as Record<string, unknown>;
  const bal = userObj.balance ?? userObj.market_balance ?? 'Connected';
  return { ok: true, detail: `Connected · Balance: ${bal}` };
}

function extractItemCountryMeta(item: Record<string, unknown>) {
  const rawCode = String(
    item.telegram_country || item.country || item.country_code || '',
  ).trim();
  const rawName = String(
    item.telegram_country_name || item.country_name || '',
  ).trim();
  const phone = String(item.telegram_phone || item.login || '').trim();
  return resolveCountryMeta({ code: rawCode, name: rawName, phone });
}

export interface TgAccountFilters {
  category?: 'all' | 'pushing' | 'premium' | 'autoreg' | null;
  spam?: 'any' | 'free' | 'blocked' | 'temp';
  origin?:
    | 'any'
    | 'pushing'
    | 'autoreg'
    | 'resale'
    | 'stealer'
    | 'brute'
    | 'personal'
    | 'self_registration'
    | 'mixed'
    | 'fresh';
  premium?: 'any' | 'premium' | 'non_premium';
  email?: 'any' | 'required';
  sort?: 'low' | 'high';
  minPrice?: number | null;
  maxPrice?: number | null;
  minPremiumDays?: number | null;
  maxPremiumDays?: number | null;
}

function getEffectiveOriginFilter(filters?: TgAccountFilters): TgAccountFilters['origin'] {
  if (filters?.origin && filters.origin !== 'any') return filters.origin;
  if (filters?.category === 'pushing') return 'pushing';
  if (filters?.category === 'autoreg') return 'autoreg';
  return 'any';
}

function buildLolzteamQueryParams(
  filters?: TgAccountFilters,
  extra?: Record<string, string>,
  countryCode?: string,
  useSpam = true,
): string {
  const params = new URLSearchParams();
  params.set('currency', 'usd');
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) params.set(k, v);
    }
  }

  // Strict category & origin mapping:
  // Pushing Account -> origin[]=phishing ONLY
  // Autoreg Account -> origin[]=autoreg ONLY
  // All Accounts / Premium Account -> all origins unless user explicitly filters Origin
  const effectiveOrigin = getEffectiveOriginFilter(filters);
  if (effectiveOrigin === 'pushing') {
    params.append('origin[]', 'phishing');
  } else if (effectiveOrigin && effectiveOrigin !== 'any') {
    params.append('origin[]', effectiveOrigin);
  }

  if (useSpam) {
    if (filters?.spam === 'free') {
      params.set('spam', 'no');
    } else if (filters?.spam === 'blocked' || filters?.spam === 'temp') {
      params.set('spam', 'yes');
    }
  }

  if (filters?.category === 'premium' || filters?.premium === 'premium') {
    params.set('premium', 'yes');
  } else if (filters?.premium === 'non_premium') {
    params.set('premium', 'no');
  }

  if (filters?.email === 'required') {
    params.set('email', 'yes');
  }

  if (countryCode) {
    params.append('country[]', countryCode);
  }

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

interface LolzteamSpamInfo {
  code: 0 | 1 | 2 | null;
  kind: 'free' | 'temp' | 'geo' | 'blocked' | null;
}

function classifyLolzteamSpamValue(val: unknown, depth = 0): LolzteamSpamInfo {
  if (val === undefined || val === null || val === '' || depth > 3) {
    return { code: null, kind: null };
  }
  if (typeof val === 'boolean') {
    return val ? { code: 1, kind: 'blocked' } : { code: 0, kind: 'free' };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { code: null, kind: null };
    if (val === 0) return { code: 0, kind: 'free' };
    if (val === 2) return { code: 2, kind: 'temp' };
    if (val > 0 && val < 100) return { code: 1, kind: 'blocked' };
    return { code: null, kind: null };
  }
  if (Array.isArray(val)) {
    let best: LolzteamSpamInfo = { code: null, kind: null };
    for (const entry of val) {
      const parsed = classifyLolzteamSpamValue(entry, depth + 1);
      if (parsed.code === 1) return parsed;
      if (parsed.code === 2) best = parsed;
      else if (parsed.code === 0 && best.code === null) best = parsed;
    }
    return best;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const priorityKeys = ['blocked', 'is_blocked', 'spam_block', 'spam', 'type', 'status', 'state', 'label', 'value'];
    let best: LolzteamSpamInfo = { code: null, kind: null };
    for (const k of priorityKeys) {
      if (k in obj) {
        const parsed = classifyLolzteamSpamValue(obj[k], depth + 1);
        if (parsed.code === 1) return parsed;
        if (parsed.code === 2) best = parsed;
        else if (parsed.code === 0 && best.code === null) best = parsed;
      }
    }
    for (const [k, v] of Object.entries(obj)) {
      if (!priorityKeys.includes(k)) {
        const parsed = classifyLolzteamSpamValue(v, depth + 1);
        if (parsed.code === 1) return parsed;
        if (parsed.code === 2) best = parsed;
        else if (parsed.code === 0 && best.code === null) best = parsed;
      }
    }
    return best;
  }

  const rawStr = String(val).trim();
  if (!rawStr) return { code: null, kind: null };
  const s = rawStr.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

  if (
    ['no', 'false', '0', 'n', 'off', 'disabled', 'none', 'null', 'n/a', 'free', 'spam free', 'no spam', 'not blocked', 'unblocked', 'clean', 'ok'].includes(s) ||
    /\b(spam\s*free|no\s*spam|not\s*blocked|unblocked|clean)\b/.test(s)
  ) {
    return { code: 0, kind: 'free' };
  }

  if (s === 'geo' || /\bgeo\b/.test(s) || s.includes('geo spam')) {
    return { code: 2, kind: 'geo' };
  }

  if (s === '2' || s === 'temp' || s.includes('temporary') || /\btemp\b/.test(s) || s.includes('soft')) {
    return { code: 2, kind: 'temp' };
  }

  if (
    ['1', 'yes', 'true', 'y', 'on', 'enabled', 'active', 'blocked', 'spam blocked', 'spam block', 'spam', 'permanent', 'perm', 'forever', 'hard'].includes(s) ||
    /\b(perm|permanent|forever|hard|blocked|spam\s*block)\b/.test(s)
  ) {
    return { code: 1, kind: 'blocked' };
  }

  if (/^\d+(\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (num === 0) return { code: 0, kind: 'free' };
    if (num === 2) return { code: 2, kind: 'temp' };
    if (num > 0 && num < 100) return { code: 1, kind: 'blocked' };
  }

  return { code: null, kind: null };
}

function parseLolzteamUnixSec(val: unknown): number | null {
  if (val === undefined || val === null || val === false || val === '' || val === 0) return null;
  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val <= 0) return null;
    return val > 1e11 ? Math.floor(val / 1000) : Math.floor(val);
  }
  const s = String(val).trim();
  if (/^\d{9,13}$/.test(s)) {
    const n = Number(s);
    return n > 1e11 ? Math.floor(n / 1000) : Math.floor(n);
  }
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
}

function analyzeLolzteamSpam(item: Record<string, unknown>): LolzteamSpamInfo {
  const primaryKeys = [
    'telegram_spam_block',
    'telegram_spam_blocked',
    'telegram_spam_type',
    'telegram_spam_status',
    'telegram_spam',
    'spam_block',
    'spam_type',
    'spam_status',
    'spam',
  ];

  let best: LolzteamSpamInfo = { code: null, kind: null };
  const consider = (info: LolzteamSpamInfo) => {
    if (info.code === null) return;
    if (info.code === 1) {
      best = info;
    } else if (info.code === 2) {
      if (best.code !== 1) best = info;
    } else if (info.code === 0 && best.code === null) {
      best = info;
    }
  };

  for (const k of primaryKeys) {
    if (item[k] !== undefined && item[k] !== null && item[k] !== '') {
      consider(classifyLolzteamSpamValue(item[k]));
      if (best.code === 1) return best;
    }
  }

  const nowSec = Math.floor(Date.now() / 1000);
  for (const [k, v] of Object.entries(item)) {
    if (v === undefined || v === null || v === '') continue;
    const kl = k.toLowerCase();
    if (!kl.includes('spam') || kl.includes('allow') || kl.includes('price') || kl.includes('count')) continue;
    if (kl.includes('expire') || kl.includes('until') || kl.includes('end') || kl.includes('date') || kl.includes('time')) {
      const expSec = parseLolzteamUnixSec(v);
      if (expSec !== null && expSec > nowSec + 60) {
        consider({ code: 2, kind: 'temp' });
      }
      continue;
    }
    if (!primaryKeys.includes(k)) {
      consider(classifyLolzteamSpamValue(v));
      if (best.code === 1) return best;
    }
  }

  return best;
}

function getLolzteamSpamCode(item: Record<string, unknown>): number | null {
  return analyzeLolzteamSpam(item).code;
}

function formatLolzteamDate(val: unknown): string | null {
  if (val === undefined || val === null || val === false || val === 0 || val === '') return null;
  if (typeof val === 'number' || (typeof val === 'string' && /^\d{9,13}$/.test(val.trim()))) {
    let sec = Number(val);
    if (!Number.isFinite(sec) || sec <= 0) return null;
    if (sec > 1e11) sec /= 1000;
    try {
      return new Date(sec * 1000).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return null;
    }
  }
  const str = String(val).trim();
  const parsed = Date.parse(str);
  if (Number.isFinite(parsed)) {
    try {
      return new Date(parsed).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      // fall through
    }
  }
  return /^[\x20-\x7E]+$/.test(str) ? str.slice(0, 32) : null;
}

function extractLolzteamPremiumEnd(item: Record<string, unknown>): string | null {
  const keys = new Set([
    'telegram_premium_expiration',
    'telegram_premium_expiration_date',
    'telegram_premium_end',
    'telegram_premium_end_date',
    'telegram_premium_until',
    'telegram_premium_expires',
    'telegram_premium_expires_at',
    'premium_ends',
    'premium_end',
    'premium_expires',
    'premium_expiry',
    'premium_until',
    'premium_valid_till',
    'premium_expires_at',
    'premium_expiration',
    'premium_expiration_date',
    'premium_end_date',
  ]);
  const scan = (obj: Record<string, unknown>, depth = 0): string | null => {
    if (!obj || typeof obj !== 'object' || depth > 3) return null;
    for (const [k, v] of Object.entries(obj)) {
      if (keys.has(k.toLowerCase()) && v !== undefined && v !== null && v !== false && v !== 0 && v !== '') {
        if (typeof v === 'object' && !Array.isArray(v)) {
          const nested = scan(v as Record<string, unknown>, depth + 1);
          if (nested) return nested;
        } else {
          const formatted = formatLolzteamDate(v);
          if (formatted) return formatted;
        }
      }
    }
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && (k.toLowerCase().includes('premium') || depth === 0)) {
        const nested = scan(v as Record<string, unknown>, depth + 1);
        if (nested) return nested;
      }
    }
    return null;
  };
  return scan(item);
}

function extractLolzteamPremiumExpiresSec(item: Record<string, unknown>): number | null {
  const keys = new Set([
    'telegram_premium_expiration',
    'telegram_premium_expiration_date',
    'telegram_premium_end',
    'telegram_premium_end_date',
    'telegram_premium_until',
    'telegram_premium_expires',
    'telegram_premium_expires_at',
    'premium_ends',
    'premium_end',
    'premium_expires',
    'premium_expiry',
    'premium_until',
    'premium_valid_till',
    'premium_expires_at',
    'premium_expiration',
    'premium_expiration_date',
    'premium_end_date',
  ]);
  const parseAnyTs = (v: unknown): number | null => {
    const unix = parseLolzteamUnixSec(v);
    if (unix !== null) return unix;
    if (typeof v === 'string') {
      const s = v.trim();
      if (!s) return null;
      const ms = Date.parse(s);
      if (Number.isFinite(ms)) return Math.floor(ms / 1000);
    }
    return null;
  };
  const scan = (obj: Record<string, unknown>, depth = 0): number | null => {
    if (!obj || typeof obj !== 'object' || depth > 3) return null;
    for (const [k, v] of Object.entries(obj)) {
      if (keys.has(k.toLowerCase()) && v !== undefined && v !== null && v !== false && v !== 0 && v !== '') {
        if (typeof v === 'object' && !Array.isArray(v)) {
          const nested = scan(v as Record<string, unknown>, depth + 1);
          if (nested !== null) return nested;
        } else {
          const sec = parseAnyTs(v);
          if (sec !== null) return sec;
        }
      }
    }
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && (k.toLowerCase().includes('premium') || depth === 0)) {
        const nested = scan(v as Record<string, unknown>, depth + 1);
        if (nested !== null) return nested;
      }
    }
    return null;
  };
  return scan(item);
}

function extractLolzteamPremiumDaysLeft(item: Record<string, unknown>): number | null {
  const expiresSec = extractLolzteamPremiumExpiresSec(item);
  if (expiresSec === null) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (expiresSec <= nowSec) return 0;
  return Math.max(1, Math.ceil((expiresSec - nowSec) / 86400));
}

function getLolzteamPremiumState(item: Record<string, unknown>): boolean | null {
  const expiresSec = parseLolzteamUnixSec(
    item.telegram_premium_expires ??
      item.telegram_premium_expiration ??
      item.telegram_premium_expiration_date ??
      item.telegram_premium_until ??
      item.premium_expires,
  );
  if (expiresSec !== null && expiresSec > Math.floor(Date.now() / 1000)) return true;

  const raw =
    item.telegram_premium ??
    item.telegram_is_premium ??
    item.premium ??
    item.telegram_premium_status;
  if (raw !== undefined && raw !== null && raw !== '') {
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'number') return raw > 0;
    const s = String(raw).trim().toLowerCase();
    if (['yes', 'true', '1', 'active', 'premium', 'y'].includes(s)) return true;
    if (['no', 'false', '0', 'none', 'n'].includes(s)) return false;
  }
  if (extractLolzteamPremiumEnd(item)) return true;
  return null;
}

function getLolzteamPremiumFlag(item: Record<string, unknown>): boolean {
  return getLolzteamPremiumState(item) === true;
}

function isLolzteamAutoregItem(item: Record<string, unknown>): boolean {
  const origin = String(item.item_origin || item.origin || '').toLowerCase();
  const resale = String(item.resale_item_origin || item.resale_origin || '').toLowerCase();
  const title = String(item.title_en || item.title || '').toLowerCase();
  return origin.includes('autoreg') || resale.includes('autoreg') || title.includes('autoreg');
}

function getLolzteamEmailLinked(item: Record<string, unknown>): boolean | undefined {
  const raw = item.telegram_email ?? item.email_type ?? item.email;
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw > 0;
  const s = String(raw).trim().toLowerCase();
  if (['0', 'no', 'false', 'none', 'null', 'n/a'].includes(s)) return false;
  return true;
}

function isLolzteamPushingItem(item: Record<string, unknown>): boolean {
  const origin = String(item.item_origin || item.origin || '').toLowerCase();
  const resale = String(item.resale_item_origin || item.resale_origin || '').toLowerCase();
  return (
    origin.includes('phishing') ||
    origin.includes('pushing') ||
    (!origin && (resale.includes('phishing') || resale.includes('pushing')))
  );
}

function itemMatchesLolzteamFilters(
  item: Record<string, unknown>,
  filters?: TgAccountFilters,
  strictSpamMatch = false,
): boolean {
  if (!filters) return true;

  const effectiveOrigin = getEffectiveOriginFilter(filters);
  if (effectiveOrigin === 'pushing') {
    const hasOriginField = Boolean(
      String(item.item_origin || item.origin || item.resale_item_origin || item.resale_origin || '').trim(),
    );
    if ((hasOriginField || strictSpamMatch) && !isLolzteamPushingItem(item)) return false;
  } else if (effectiveOrigin === 'autoreg') {
    const hasOriginField = Boolean(
      String(item.item_origin || item.origin || item.resale_item_origin || item.resale_origin || '').trim(),
    );
    if ((hasOriginField || strictSpamMatch) && !isLolzteamAutoregItem(item)) return false;
  } else if (effectiveOrigin && effectiveOrigin !== 'any') {
    const itemOrigin = String(item.item_origin || item.origin || '').toLowerCase();
    const resaleOrigin = String(item.resale_item_origin || item.resale_origin || '').toLowerCase();
    const blob = `${itemOrigin} ${resaleOrigin}`.trim();
    if (blob && !blob.includes(effectiveOrigin)) return false;
  }

  const wantPremiumOnly = filters.category === 'premium' || filters.premium === 'premium';
  if (wantPremiumOnly) {
    if (getLolzteamPremiumState(item) === false) return false;
  } else if (filters.premium === 'non_premium') {
    if (getLolzteamPremiumState(item) === true) return false;
  }

  const hasMinDays = typeof filters.minPremiumDays === 'number' && Number.isFinite(filters.minPremiumDays) && filters.minPremiumDays > 0;
  const hasMaxDays = typeof filters.maxPremiumDays === 'number' && Number.isFinite(filters.maxPremiumDays) && filters.maxPremiumDays > 0;
  if (hasMinDays || hasMaxDays) {
    const daysLeft = extractLolzteamPremiumDaysLeft(item);
    if (daysLeft === null) return false;
    if (hasMinDays && daysLeft < filters.minPremiumDays!) return false;
    if (hasMaxDays && daysLeft > filters.maxPremiumDays!) return false;
  }

  if (filters.spam && filters.spam !== 'any') {
    const spamCode = getLolzteamSpamCode(item);
    if (filters.spam === 'free') {
      if (spamCode !== null && spamCode > 0) return false;
      if (strictSpamMatch && spamCode !== 0) return false;
    } else if (filters.spam === 'blocked') {
      if (spamCode === 0) return false;
      if (strictSpamMatch && (spamCode === null || spamCode <= 0)) return false;
    } else if (filters.spam === 'temp') {
      if (spamCode !== 2) return false;
    }
  }

  if (filters.email === 'required') {
    const emailLinked = getLolzteamEmailLinked(item);
    if (emailLinked === false) return false;
  }

  return true;
}

function formatOriginLabel(rawOrigin: unknown, resaleOrigin?: unknown): string {
  const mapOne = (val: string) => {
    const clean = val.trim();
    const v = clean.toLowerCase();
    if (v === 'phishing' || v === 'pushing') return 'Pushing';
    if (v === 'autoreg') return 'Autoreg';
    if (v === 'resale') return 'Resale';
    if (v === 'mixed') return 'Mixed';
    if (v === 'fresh') return 'Fresh';
    if (v === 'self_registration') return 'Self Registered';
    if (v === 'personal') return 'Personal';
    if (v === 'brute') return 'Brute';
    if (v === 'stealer') return 'Stealer';
    if (!clean || /[^\x20-\x7E]/.test(clean)) return 'Standard';
    return clean.charAt(0).toUpperCase() + clean.slice(1);
  };
  const main = mapOne(String(rawOrigin || ''));
  const sub = String(resaleOrigin || '').trim();
  if (String(rawOrigin || '').toLowerCase() === 'resale' && sub && sub.toLowerCase() !== 'resale') {
    const subLabel = mapOne(sub);
    return subLabel !== 'Standard' ? `Resale (${subLabel})` : 'Resale';
  }
  return main;
}

// ============================================================
// LIVE FX MARKET FLOOR & ZERO-LOSS CURRENCY ENGINE
// ============================================================
type ExtendedCurrency =
  | 'USD'
  | 'RUB'
  | 'INR'
  | 'EUR'
  | 'GBP'
  | 'UAH'
  | 'TRY'
  | 'CNY'
  | 'BYN'
  | 'KZT'
  | 'BRL'
  | 'JPY'
  | 'PLN';

interface LiveFxSnapshot {
  ts: number;
  usdToInr: number;
  eurToInr: number;
  gbpToInr: number;
  rubToInr: number;
  uahToInr: number;
  tryToInr: number;
  cnyToInr: number;
  bynToInr: number;
  kztToInr: number;
  brlToInr: number;
  jpyToInr: number;
  plnToInr: number;
}

// Conservative baseline FX floors (never undercharge even if external FX API is unreachable)
let liveFxCache: LiveFxSnapshot = {
  ts: 0,
  usdToInr: 90,
  eurToInr: 104,
  gbpToInr: 122,
  rubToInr: 1.25,
  uahToInr: 2.35,
  tryToInr: 2.6,
  cnyToInr: 14.2,
  bynToInr: 32.0,
  kztToInr: 0.24,
  brlToInr: 18.0,
  jpyToInr: 0.68,
  plnToInr: 25.0,
};
let liveFxInFlight: Promise<void> | null = null;
const LIVE_FX_TTL_MS = 30 * 60 * 1000;

export function refreshLiveFxRatesIfStale(): void {
  if (Date.now() - liveFxCache.ts < LIVE_FX_TTL_MS || liveFxInFlight) return;
  liveFxInFlight = (async () => {
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as {
        result?: string;
        rates?: Record<string, number>;
      } | null;
      const rates = data?.rates;
      if (!rates) return;
      const inr = Number(rates.INR);
      const derive = (code: string, minVal: number, maxVal: number, buffer: number, fallback: number) => {
        const v = Number(rates[code]);
        if (Number.isFinite(v) && v >= minVal && v <= maxVal) {
          return Number(((inr / v) * buffer).toFixed(4));
        }
        return fallback;
      };
      if (Number.isFinite(inr) && inr >= 70 && inr <= 200) {
        // Apply +3%–6% FX spread / payment-gateway safety buffer on live market rates
        liveFxCache = {
          ts: Date.now(),
          usdToInr: Number((inr * 1.03).toFixed(4)),
          eurToInr: derive('EUR', 0.3, 2, 1.04, Number((inr * 1.16).toFixed(4))),
          gbpToInr: derive('GBP', 0.3, 2, 1.04, Number((inr * 1.35).toFixed(4))),
          rubToInr: Math.max(1.25, derive('RUB', 25, 300, 1.06, Number((inr / 72).toFixed(4)))),
          uahToInr: Math.max(2.15, derive('UAH', 10, 150, 1.05, 2.35)),
          tryToInr: Math.max(2.0, derive('TRY', 10, 150, 1.05, 2.6)),
          cnyToInr: Math.max(12.8, derive('CNY', 3, 20, 1.05, 14.2)),
          bynToInr: Math.max(28.0, derive('BYN', 1, 15, 1.05, 32.0)),
          kztToInr: Math.max(0.2, derive('KZT', 150, 1500, 1.06, 0.24)),
          brlToInr: Math.max(16.0, derive('BRL', 2, 15, 1.05, 18.0)),
          jpyToInr: Math.max(0.6, derive('JPY', 60, 300, 1.05, 0.68)),
          plnToInr: Math.max(22.0, derive('PLN', 1.5, 10, 1.05, 25.0)),
        };
      }
    } catch {
      // Keep conservative baseline floors
    } finally {
      liveFxInFlight = null;
    }
  })();
}

// Warm live FX cache on module load
refreshLiveFxRatesIfStale();

export function getSafeUsdtRate(usdtRate: number): number {
  refreshLiveFxRatesIfStale();
  const n = Number(usdtRate);
  const marketFloor = Math.max(90, liveFxCache.usdToInr);
  if (!Number.isFinite(n) || n < 70) return Math.max(92, marketFloor);
  // Always use the higher of Admin's USDT rate or live market USD->INR + 3% buffer
  return Math.max(n, marketFloor);
}

export function getSafeMarginPct(marginPct: number): number {
  const n = Number(marginPct);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

export function convertCurrencyToInr(
  amount: number,
  currency: ExtendedCurrency,
  usdtRate: number,
): number {
  const safeUsdt = getSafeUsdtRate(usdtRate);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  switch (currency) {
    case 'INR':
      return amount;
    case 'GBP':
      return amount * Math.max(safeUsdt * 1.32, liveFxCache.gbpToInr);
    case 'EUR':
      return amount * Math.max(safeUsdt * 1.15, liveFxCache.eurToInr);
    case 'RUB':
      return amount * Math.max(1.25, safeUsdt / 72, liveFxCache.rubToInr);
    case 'UAH':
      return amount * Math.max(2.15, liveFxCache.uahToInr);
    case 'TRY':
      return amount * Math.max(2.0, liveFxCache.tryToInr);
    case 'CNY':
      return amount * Math.max(12.8, liveFxCache.cnyToInr);
    case 'BYN':
      return amount * Math.max(28.0, liveFxCache.bynToInr);
    case 'KZT':
      return amount * Math.max(0.2, liveFxCache.kztToInr);
    case 'BRL':
      return amount * Math.max(16.0, liveFxCache.brlToInr);
    case 'JPY':
      return amount * Math.max(0.6, liveFxCache.jpyToInr);
    case 'PLN':
      return amount * Math.max(22.0, liveFxCache.plnToInr);
    case 'USD':
    default:
      return amount * safeUsdt;
  }
}

function parseCurrencyCode(raw: string): ExtendedCurrency | null {
  const c = raw.trim().toLowerCase();
  if (!c) return null;
  if (c === 'usd' || c === 'usdt' || c === '$') return 'USD';
  if (c === 'eur' || c === '€') return 'EUR';
  if (c === 'gbp' || c === '£') return 'GBP';
  if (c === 'rub' || c === 'rur' || c === '₽') return 'RUB';
  if (c === 'inr' || c === '₹') return 'INR';
  if (c === 'uah' || c === '₴') return 'UAH';
  if (c === 'try' || c === '₺') return 'TRY';
  if (c === 'cny' || c === 'rmb') return 'CNY';
  if (c === 'byn') return 'BYN';
  if (c === 'kzt' || c === '₸') return 'KZT';
  if (c === 'brl' || c === 'r$') return 'BRL';
  if (c === 'jpy') return 'JPY';
  if (c === 'pln' || c === 'zł') return 'PLN';
  return null;
}

function parsePriceLabelInfo(label: string): { amount: number; currency: ExtendedCurrency } | null {
  const s = label.trim();
  if (!s) return null;
  let currency: ExtendedCurrency | null = null;
  if (/£|\bgbp\b/i.test(s)) currency = 'GBP';
  else if (/€|\beur\b/i.test(s)) currency = 'EUR';
  else if (/r\$|\bbrl\b/i.test(s)) currency = 'BRL';
  else if (/\$|\busd\b/i.test(s)) currency = 'USD';
  else if (/₽|\brub\b/i.test(s)) currency = 'RUB';
  else if (/₹|\binr\b/i.test(s)) currency = 'INR';
  else if (/₴|\buah\b/i.test(s)) currency = 'UAH';
  else if (/₺|\btry\b/i.test(s)) currency = 'TRY';
  else if (/\bcny\b|\brmb\b/i.test(s)) currency = 'CNY';
  else if (/\bbyn\b/i.test(s)) currency = 'BYN';
  else if (/₸|\bkzt\b/i.test(s)) currency = 'KZT';
  else if (/¥|\bjpy\b/i.test(s)) currency = 'JPY';
  else if (/zł|\bpln\b/i.test(s)) currency = 'PLN';
  if (!currency) return null;

  const numMatch = s.replace(/\s+/g, '').replace(/,/g, '.').match(/(\d+(?:\.\d+)?)/);
  const amount = numMatch ? Number(numMatch[1]) : NaN;
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, currency };
}

const lztAccountCurrencyCache = new Map<string, { ts: number; currency: ExtendedCurrency | null }>();
const LZT_ACCOUNT_CURR_TTL_MS = 10 * 60 * 1000;

async function resolveLolzteamAccountCurrency(
  cleanUrl: string,
  token: string,
): Promise<ExtendedCurrency | null> {
  const cacheKey = `${cleanUrl}|${token.slice(-8)}`;
  const cached = lztAccountCurrencyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < LZT_ACCOUNT_CURR_TTL_MS) {
    return cached.currency;
  }
  try {
    const res = await fetch(`${cleanUrl}/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'User-Agent': 'AadityaTgStoreBot/2.0 (LZT-Market)',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const userObj = (data.user && typeof data.user === 'object' ? data.user : data) as Record<string, unknown>;
      const rawCurr = String(userObj.currency || userObj.market_currency || '').trim();
      const parsed = parseCurrencyCode(rawCurr);
      lztAccountCurrencyCache.set(cacheKey, { ts: Date.now(), currency: parsed });
      return parsed;
    }
  } catch {
    // Optional enrichment — computeLolzteamPricing still enforces safe floors
  }
  lztAccountCurrencyCache.set(cacheKey, { ts: Date.now(), currency: null });
  return null;
}

export interface ComputedLolzteamPrice {
  rawPrice: number;
  detectedCurrency: ExtendedCurrency;
  buyCurrency: string;
  providerCostInr: number;
  sellingPriceInr: number;
}

/**
 * Zero-loss Lolzteam pricing engine:
 * - Cross-checks item.price, item.priceWithSellerFee, item.rub_price, item.price_currency,
 *   formatted label amounts, and the token account's /me billing currency.
 * - Supports all LZT Market currencies (USD, EUR, GBP, RUB, UAH, TRY, CNY, BYN, KZT, BRL, JPY, PLN, INR).
 * - Always takes the HIGHEST verified cost floor across all price signals so a currency or
 *   endpoint mismatch can NEVER sell an account below live cost.
 */
export function computeLolzteamPricing(
  item: Record<string, unknown>,
  marginPct: number,
  usdtRate: number,
  serverCurrency: ServerProviderCurrency = 'auto',
  accountCurrency: ExtendedCurrency | null = null,
): ComputedLolzteamPrice {
  const safeUsdt = getSafeUsdtRate(usdtRate);
  const safeMargin = getSafeMarginPct(marginPct);
  const baseRawPrice = Number(item.price ?? 0);
  const feeRawPrice = Number(item.priceWithSellerFee ?? item.price_with_seller_fee ?? 0);
  const rawPrice =
    Number.isFinite(feeRawPrice) && feeRawPrice > baseRawPrice && feeRawPrice <= baseRawPrice * 1.35
      ? feeRawPrice
      : baseRawPrice;
  const rubPrice = Number(item.rub_price ?? 0);

  if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
    return {
      rawPrice: 0,
      detectedCurrency: 'USD',
      buyCurrency: 'usd',
      providerCostInr: 0,
      sellingPriceInr: 0,
    };
  }

  const labelStr = String(
    item.priceWithSellerFeeLabel || item.price_label || item.formatted_price || '',
  ).trim();
  const parsedLabel = parsePriceLabelInfo(labelStr);
  const explicitCurr = parseCurrencyCode(String(item.price_currency || item.currency || ''));

  let detectedCurrency: ExtendedCurrency = 'USD';
  let priceInr = 0;
  const rubInr =
    Number.isFinite(rubPrice) && rubPrice > 0 ? convertCurrencyToInr(rubPrice, 'RUB', safeUsdt) : 0;
  const labelInr = parsedLabel
    ? convertCurrencyToInr(parsedLabel.amount, parsedLabel.currency, safeUsdt)
    : 0;

  // 1. Mathematical proof when rub_price is present (immune to wrong dropdown or mixed currency labels)
  if (Number.isFinite(rubPrice) && rubPrice > 0) {
    const ratio = rubPrice / rawPrice;
    if (ratio >= 35) {
      // rawPrice is mathematically proven to be USD / EUR / GBP while rubPrice is RUB
      if (explicitCurr === 'GBP' || parsedLabel?.currency === 'GBP') {
        detectedCurrency = 'GBP';
      } else if (explicitCurr === 'EUR' || parsedLabel?.currency === 'EUR' || serverCurrency === 'EUR') {
        detectedCurrency = 'EUR';
      } else {
        detectedCurrency = 'USD';
      }
      priceInr = convertCurrencyToInr(rawPrice, detectedCurrency, safeUsdt);
    } else if (ratio >= 1.3 && ratio < 35) {
      // rawPrice is in an intermediate currency (e.g. UAH, TRY, CNY, BYN, BRL, PLN, EUR)
      if (explicitCurr && explicitCurr !== 'RUB' && explicitCurr !== 'INR') {
        detectedCurrency = explicitCurr;
      } else if (parsedLabel && parsedLabel.currency !== 'RUB' && parsedLabel.currency !== 'INR') {
        detectedCurrency = parsedLabel.currency;
      } else if (accountCurrency && accountCurrency !== 'RUB' && accountCurrency !== 'INR') {
        detectedCurrency = accountCurrency;
      } else if (serverCurrency === 'EUR') {
        detectedCurrency = 'EUR';
      } else {
        detectedCurrency = 'RUB';
      }
      priceInr = convertCurrencyToInr(rawPrice, detectedCurrency, safeUsdt);
    } else if (ratio > 0 && ratio < 0.75) {
      // rawPrice is larger than rubPrice -> cheaper unit like KZT or JPY
      detectedCurrency =
        explicitCurr === 'KZT' || explicitCurr === 'JPY'
          ? explicitCurr
          : parsedLabel?.currency === 'KZT' || parsedLabel?.currency === 'JPY'
            ? parsedLabel.currency
            : 'RUB';
      priceInr = convertCurrencyToInr(rawPrice, detectedCurrency, safeUsdt);
    } else {
      // ratio ~ 1 -> rawPrice itself is in RUB
      detectedCurrency = 'RUB';
      priceInr = convertCurrencyToInr(Math.max(rawPrice, rubPrice), 'RUB', safeUsdt);
    }
  } else {
    // 2. No rub_price field — check explicit currency code FIRST, then label, then accountCurrency, then serverCurrency
    if (explicitCurr) {
      detectedCurrency = explicitCurr;
    } else if (parsedLabel) {
      // Only trust label currency if its numeric value matches rawPrice (prevents "$0.65" rawPrice being labeled "50 ₽")
      const labelRatio = parsedLabel.amount / rawPrice;
      if (labelRatio >= 0.7 && labelRatio <= 1.45) {
        detectedCurrency = parsedLabel.currency;
      } else {
        detectedCurrency = 'USD';
      }
    } else if (accountCurrency) {
      detectedCurrency = accountCurrency;
    } else if (serverCurrency === 'EUR' || serverCurrency === 'USD') {
      detectedCurrency = serverCurrency;
    } else {
      // Since we request ?currency=usd, default unlabeled rawPrice safely to USD
      detectedCurrency = 'USD';
    }

    // Mathematical impossibility guard: a Telegram account CANNOT cost < 4 RUB/INR/UAH/TRY/KZT/JPY (~₹4).
    // If rawPrice < 4 and rub_price is missing, rawPrice is mathematically USD/EUR/GBP!
    const lowUnitCurrencies: ExtendedCurrency[] = ['RUB', 'INR', 'UAH', 'TRY', 'KZT', 'JPY'];
    if (rawPrice < 4 && lowUnitCurrencies.includes(detectedCurrency)) {
      detectedCurrency = serverCurrency === 'EUR' ? 'EUR' : 'USD';
    }

    priceInr = convertCurrencyToInr(rawPrice, detectedCurrency, safeUsdt);
  }

  // Always take the highest verified cost signal across rawPrice, rub_price, and label amount
  const providerCostInr = Math.max(priceInr, rubInr, labelInr);

  const minBreakEvenInr = Math.ceil(providerCostInr);
  const withMarginInr = Math.ceil(providerCostInr * (1 + safeMargin / 100));
  const sellingPriceInr = Math.max(10, minBreakEvenInr, withMarginInr);

  const lztSupportedBuyCurrencies = new Set([
    'rub',
    'usd',
    'eur',
    'gbp',
    'uah',
    'try',
    'cny',
    'byn',
    'kzt',
    'brl',
    'jpy',
  ]);
  const buyCurrLower = detectedCurrency.toLowerCase();
  const buyCurrency = lztSupportedBuyCurrencies.has(buyCurrLower) ? buyCurrLower : 'usd';

  return {
    rawPrice: baseRawPrice,
    detectedCurrency,
    buyCurrency,
    providerCostInr: Number(providerCostInr.toFixed(2)),
    sellingPriceInr,
  };
}

function computeInrPrice(
  item: Record<string, unknown>,
  marginPct: number,
  usdtRate: number,
  serverCurrency: ServerProviderCurrency = 'auto',
  accountCurrency: ExtendedCurrency | null = null,
): number {
  return computeLolzteamPricing(item, marginPct, usdtRate, serverCurrency, accountCurrency).sellingPriceInr;
}

function mapLolzteamItemToAccount(
  item: Record<string, unknown>,
  marginPct: number,
  usdtRate: number,
  spamTrusted?: 'free' | 'blocked',
  premiumTrusted?: boolean,
  originTrusted?: string,
  fallbackCountryMeta?: { code: string; iso: string; name: string; flag: string },
  serverCurrency: ServerProviderCurrency = 'auto',
  accountCurrency: ExtendedCurrency | null = null,
): ProviderTgAccount {
  const extractedMeta = extractItemCountryMeta(item);
  const meta =
    !extractedMeta.iso && extractedMeta.code === 'INTL' && fallbackCountryMeta
      ? fallbackCountryMeta
      : extractedMeta;
  const spamInfo = analyzeLolzteamSpam(item);
  const premiumEndsAt = extractLolzteamPremiumEnd(item);
  const premiumDaysLeft = extractLolzteamPremiumDaysLeft(item);
  const premState = getLolzteamPremiumState(item);
  const isPremium = premState === true || Boolean(premiumEndsAt) || (premState === null && Boolean(premiumTrusted));

  let spamStatus: ProviderTgAccount['spamStatus'] = 'Not Checked';
  let spamBlocked = false;
  if (spamInfo.code === 1) {
    spamStatus = 'Spam Blocked';
    spamBlocked = true;
  } else if (spamInfo.code === 2) {
    spamStatus = spamInfo.kind === 'geo' ? 'Geo Spamblock' : 'Temporary Spam';
    spamBlocked = true;
  } else if (spamInfo.code === 0) {
    spamStatus = 'Spam Free';
    spamBlocked = false;
  } else if (spamTrusted === 'free') {
    spamStatus = 'Spam Free';
    spamBlocked = false;
  } else if (spamTrusted === 'blocked') {
    spamStatus = 'Spam Blocked';
    spamBlocked = true;
  }

  const toNum = (v: unknown) => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const rawOrigin = item.item_origin || item.origin;
  const resaleRaw = String(item.resale_item_origin || item.resale_origin || '').trim();
  const formattedOrigin = rawOrigin
    ? formatOriginLabel(rawOrigin, resaleRaw)
    : originTrusted
      ? formatOriginLabel(originTrusted)
      : formatOriginLabel('', resaleRaw);
  const passwordVal = item.telegram_password ?? item.telegram_has_password ?? item.two_fa;
  const hasTwoFa =
    passwordVal === true ||
    Number(passwordVal || 0) > 0 ||
    String(passwordVal || '').toLowerCase() === 'yes';

  return {
    id: String(item.item_id ?? item.account_id ?? item.id),
    source: 'api',
    title: 'Telegram Account',
    countryCode: meta.code,
    countryIso: meta.iso || undefined,
    countryName: meta.name,
    flag: meta.flag,
    price: computeInrPrice(item, marginPct, usdtRate, serverCurrency, accountCurrency),
    origin: formattedOrigin,
    resaleOrigin: resaleRaw ? formatOriginLabel(resaleRaw) : undefined,
    spamStatus,
    spamBlocked,
    isPremium,
    premiumEndsAt,
    premiumDaysLeft,
    twofa: hasTwoFa ? 'Enabled' : 'None',
    dcId: item.telegram_dc_id ? `DC ${String(item.telegram_dc_id).replace(/^DC\s*/i, '')}` : undefined,
    emailLinked: getLolzteamEmailLinked(item),
    channelsCount: toNum(item.telegram_channels_count),
    chatsCount: toNum(item.telegram_chats_count),
    conversationsCount: toNum(item.telegram_conversations_count),
    contactsCount: toNum(item.telegram_contacts_count),
    adminCount: toNum(item.telegram_admin_count),
    adminSubsCount: toNum(item.telegram_admin_subs_count),
    starsCount: toNum(item.telegram_stars_count),
    giftsCount: toNum(item.telegram_gifts_count),
    nftGiftsCount: toNum(item.telegram_gifts_nft_count),
    lastSeenAt: formatLolzteamDate(item.telegram_last_seen || item.last_seen),
    sessionCreatedAt: formatLolzteamDate(item.telegram_session_created_at),
    uploadedAt: formatLolzteamDate(item.published_date || item.uploaded),
  };
}

const sleepMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function callLolzteamJson(
  cleanUrl: string,
  token: string,
  apiPath: string,
  opts?: {
    method?: 'GET' | 'POST';
    payload?: Record<string, unknown>;
    timeoutMs?: number;
    maxRetries?: number;
  },
): Promise<{ status: number; ok: boolean; data: Record<string, unknown>; errorText: string }> {
  const method = opts?.method || 'GET';
  const timeoutMs = opts?.timeoutMs ?? 25000;
  const maxRetries = opts?.maxRetries ?? 6;
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const reqUrlObj = new URL(`${cleanUrl}${normalizedPath}`);
  if (!reqUrlObj.searchParams.has('locale')) {
    reqUrlObj.searchParams.set('locale', 'en-US');
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'User-Agent': 'AadityaTgStoreBot/2.0 (LZT-Market)',
  };
  let bodyStr: string | undefined;
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(opts?.payload ?? {});
  }

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const res = await fetch(reqUrlObj.toString(), {
      method,
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const rawText = await res.text().catch(() => '');
    let data: Record<string, unknown> = {};
    if (rawText.trim()) {
      try {
        const parsed = JSON.parse(rawText) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          data = parsed as Record<string, unknown>;
        } else if (Array.isArray(parsed)) {
          data = { data: parsed };
        }
      } catch {
        data = {};
      }
    }

    const errorsList = Array.isArray(data.errors) ? data.errors.map((e) => String(e)) : [];
    const singleErr = typeof data.error === 'string' ? data.error : '';
    const errDesc = typeof data.error_description === 'string' ? data.error_description : '';
    const msgErr = typeof data.message === 'string' ? data.message : '';
    const combinedErr = [...errorsList, singleErr, errDesc, msgErr].filter(Boolean).join(', ');
    const lowerErr = combinedErr.toLowerCase();

    if (lowerErr.includes('retry_request') && attempt < maxRetries) {
      await sleepMs(1800);
      continue;
    }
    if (res.status === 429 && attempt < maxRetries) {
      await sleepMs(1800 + attempt * 500);
      continue;
    }
    if (res.status >= 500 && res.status <= 504 && attempt < 2) {
      await sleepMs(1500);
      continue;
    }

    const hasApiError =
      !res.ok ||
      errorsList.length > 0 ||
      Boolean(data.error);

    return {
      status: res.status,
      ok: !hasApiError,
      data,
      errorText: combinedErr || (res.ok ? '' : `HTTP ${res.status}`),
    };
  }

  return {
    status: 504,
    ok: false,
    data: {},
    errorText: 'Server is busy. Please try again in a minute.',
  };
}

interface LolzteamBatchResult {
  items: Array<Record<string, unknown>>;
  totalItems: number | null;
  page: number;
  perPage: number;
  hasNextPage: boolean;
  nextPmin?: number;
  nextPmax?: number;
}

export interface LolzteamAccountsPageResult {
  accounts: ProviderTgAccount[];
  totalItems: number | null;
  page: number;
  perPage: number;
  hasNextPage: boolean;
  nextPage: number | null;
  nextPmin?: number;
  nextPmax?: number;
}

const lztBatchInflight = new Map<string, Promise<LolzteamBatchResult>>();
const lztBatchCache = new Map<string, { ts: number; data: LolzteamBatchResult }>();
const LZT_BATCH_CACHE_TTL_MS = 15000;

const lztCountriesCache = new Map<string, { ts: number; countries: ProviderCountryItem[] }>();
const LZT_COUNTRIES_CACHE_TTL_MS = 60000;

function extractTotalItems(data: Record<string, unknown>): number | null {
  for (const key of ['totalItems', 'total_items', 'total', 'totalCount']) {
    const v = data[key];
    if (v !== undefined && v !== null && v !== '') {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) return Math.floor(n);
    }
  }
  return null;
}

async function fetchLolzteamSingleBatch(
  cleanUrl: string,
  token: string,
  filters: TgAccountFilters | undefined,
  countryCode: string | undefined,
  useSpam: boolean,
  opts?: {
    page?: number;
    pmin?: number;
    pmax?: number;
    filterPmin?: number;
    filterPmax?: number;
    orderByOverride?: string;
  },
): Promise<LolzteamBatchResult> {
  const page = Math.max(1, Math.floor(Number(opts?.page) || 1));
  const orderBy =
    opts?.orderByOverride || (filters?.sort === 'high' ? 'price_to_down' : 'price_to_up');
  const extra: Record<string, string> = { order_by: orderBy };
  const hasCursor = Boolean((opts?.pmin && opts.pmin > 0) || (opts?.pmax && opts.pmax > 0));
  const effectivePmin =
    opts?.pmin && opts.pmin > 0
      ? opts?.filterPmin && opts.filterPmin > 0
        ? Math.max(opts.pmin, opts.filterPmin)
        : opts.pmin
      : opts?.filterPmin && opts.filterPmin > 0
        ? opts.filterPmin
        : undefined;
  const effectivePmax =
    opts?.pmax && opts.pmax > 0
      ? opts?.filterPmax && opts.filterPmax > 0
        ? Math.min(opts.pmax, opts.filterPmax)
        : opts.pmax
      : opts?.filterPmax && opts.filterPmax > 0
        ? opts.filterPmax
        : undefined;

  if (effectivePmin && effectivePmin > 0) {
    extra.pmin = String(effectivePmin);
  }
  if (effectivePmax && effectivePmax > 0) {
    extra.pmax = String(effectivePmax);
  }
  extra.page = hasCursor ? '1' : String(page);

  const qs = buildLolzteamQueryParams(filters, extra, countryCode, useSpam);
  const cacheKey = `${cleanUrl}|${token.slice(-8)}|${qs}`;
  const cached = lztBatchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < LZT_BATCH_CACHE_TTL_MS) {
    return cached.data;
  }

  const existing = lztBatchInflight.get(cacheKey);
  if (existing) return existing;

  const task = (async () => {
    const res = await callLolzteamJson(cleanUrl, token, `/telegram${qs}`, {
      method: 'GET',
      timeoutMs: 45000,
      maxRetries: 5,
    });
    const data = res.data as Record<string, unknown>;
    const rawItems = Array.isArray(data.items)
      ? (data.items as Array<Record<string, unknown>>)
      : Array.isArray(data.data)
        ? (data.data as Array<Record<string, unknown>>)
        : [];
    if (!res.ok && rawItems.length === 0) {
      throw new Error(res.errorText || `HTTP ${res.status}`);
    }

    const totalItems = extractTotalItems(data);
    const perPageRaw = Number(data.perPage ?? data.per_page ?? 0);
    const perPage = Number.isFinite(perPageRaw) && perPageRaw > 0 ? Math.floor(perPageRaw) : rawItems.length || 40;
    const explicitNext =
      typeof data.hasNextPage === 'boolean'
        ? data.hasNextPage
        : typeof data.has_next_page === 'boolean'
          ? data.has_next_page
          : null;
    const hasNextPage =
      explicitNext !== null
        ? explicitNext
        : totalItems !== null
          ? page * perPage < totalItems
          : rawItems.length >= 20;

    const prices = rawItems
      .map((it) => Number(it.price || 0))
      .filter((p) => Number.isFinite(p) && p > 0);
    const nextPmin = prices.length ? Math.max(...prices) : undefined;
    const nextPmax = prices.length ? Math.min(...prices) : undefined;

    const result: LolzteamBatchResult = {
      items: rawItems,
      totalItems,
      page,
      perPage,
      hasNextPage: rawItems.length > 0 && hasNextPage,
      nextPmin,
      nextPmax,
    };
    lztBatchCache.set(cacheKey, { ts: Date.now(), data: result });
    if (lztBatchCache.size > 200) {
      const oldestKey = lztBatchCache.keys().next().value;
      if (oldestKey) lztBatchCache.delete(oldestKey);
    }
    return result;
  })();

  lztBatchInflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    lztBatchInflight.delete(cacheKey);
  }
}

export async function fetchLolzteamAccountsPage(
  baseUrl: string,
  token: string,
  marginPct: number,
  usdtRate: number,
  opts?: {
    countryCode?: string;
    countryIsoHint?: string;
    filters?: TgAccountFilters;
    page?: number;
    pmin?: number;
    pmax?: number;
    serverCurrency?: ServerProviderCurrency;
  },
): Promise<LolzteamAccountsPageResult> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const serverCurrency = opts?.serverCurrency || 'auto';
  const filters = opts?.filters;
  const page = Math.max(1, Math.floor(Number(opts?.page) || 1));
  const rawCountry = String(opts?.countryCode || '').trim();
  const hasCountryFilter = Boolean(
    (rawCountry && rawCountry.toUpperCase() !== 'ALL') || (opts?.countryIsoHint && opts.countryIsoHint.trim()),
  );
  const targetMeta = hasCountryFilter
    ? resolveCountryMeta({ code: opts?.countryIsoHint || rawCountry, name: rawCountry })
    : undefined;
  const targetIso2 = targetMeta?.iso ? targetMeta.iso.toUpperCase() : '';
  const targetIso3 = targetIso2 ? ISO2_TO_ISO3[targetIso2] : undefined;
  const targetKey = targetMeta ? (targetMeta.iso || targetMeta.code || rawCountry).toUpperCase() : '';

  const spamActive = filters?.spam === 'free' || filters?.spam === 'blocked' || filters?.spam === 'temp';
  const safeUsdt = getSafeUsdtRate(usdtRate);
  const safeMargin = Number.isFinite(marginPct) && marginPct >= 0 ? marginPct : 0;
  const inrPerUsdWithMargin = Math.max(1, safeUsdt * (1 + safeMargin / 100));
  const userMinInr =
    typeof filters?.minPrice === 'number' && Number.isFinite(filters.minPrice) && filters.minPrice > 0
      ? filters.minPrice
      : null;
  const userMaxInr =
    typeof filters?.maxPrice === 'number' && Number.isFinite(filters.maxPrice) && filters.maxPrice > 0
      ? filters.maxPrice
      : null;
  const filterPmin =
    userMinInr !== null ? Math.max(0.01, Number(((userMinInr / inrPerUsdWithMargin) * 0.82).toFixed(2))) : undefined;
  const filterPmax =
    userMaxInr !== null ? Math.max(0.05, Number(((userMaxInr / inrPerUsdWithMargin) * 1.18).toFixed(2))) : undefined;

  const loadWithCountryVariants = async (
    useSpam: boolean,
    reqPage: number,
    reqPmin?: number,
    reqPmax?: number,
  ): Promise<LolzteamBatchResult> => {
    const batchOpts = {
      page: reqPage,
      pmin: reqPmin,
      pmax: reqPmax,
      filterPmin,
      filterPmax,
    };
    if (!hasCountryFilter) {
      return fetchLolzteamSingleBatch(cleanUrl, token, filters, undefined, useSpam, batchOpts);
    }
    const primaryCode = targetIso2 || targetIso3 || rawCountry;
    let res = await fetchLolzteamSingleBatch(cleanUrl, token, filters, primaryCode, useSpam, batchOpts);
    if (res.items.length === 0 && reqPage === 1 && targetIso2) {
      const lowerIso2 = targetIso2.toLowerCase();
      if (lowerIso2 !== primaryCode) {
        const lowerRes = await fetchLolzteamSingleBatch(cleanUrl, token, filters, lowerIso2, useSpam, batchOpts);
        if (lowerRes.items.length > 0) res = lowerRes;
      }
    }
    if (res.items.length === 0 && reqPage === 1 && targetIso3 && targetIso3 !== primaryCode) {
      const iso3Res = await fetchLolzteamSingleBatch(cleanUrl, token, filters, targetIso3, useSpam, batchOpts);
      if (iso3Res.items.length > 0) res = iso3Res;
    }
    return res;
  };

  let batch: LolzteamBatchResult | null = null;
  let primaryErr: unknown = null;
  let usedFallback = false;

  try {
    batch = await loadWithCountryVariants(true, page, opts?.pmin, opts?.pmax);
  } catch (err) {
    primaryErr = err;
  }

  const matchedPrimary = batch
    ? batch.items.filter((it) => itemMatchesLolzteamFilters(it, filters, false))
    : [];

  if (spamActive && (primaryErr || (page === 1 && matchedPrimary.length === 0))) {
    try {
      const unfiltered = await loadWithCountryVariants(false, page, opts?.pmin, opts?.pmax);
      if (unfiltered.items.length > 0) {
        batch = unfiltered;
        usedFallback = true;
        primaryErr = null;
      }
    } catch (fallbackErr) {
      if (primaryErr) throw fallbackErr;
    }
  }

  if (primaryErr || !batch) {
    throw primaryErr instanceof Error ? primaryErr : new Error('Unable to load accounts right now');
  }

  const spamTrusted: 'free' | 'blocked' | undefined =
    !usedFallback && (filters?.spam === 'free' || filters?.spam === 'blocked')
      ? filters.spam
      : undefined;
  const premiumTrusted = filters?.category === 'premium' || filters?.premium === 'premium';
  const effectiveOrigin = getEffectiveOriginFilter(filters);
  const originTrusted =
    effectiveOrigin && effectiveOrigin !== 'any' ? effectiveOrigin : undefined;

  const accounts: ProviderTgAccount[] = [];
  const seenIds = new Set<string>();

  const accountCurrency = await resolveLolzteamAccountCurrency(cleanUrl, token);

  const collectBatchItems = (srcBatch: LolzteamBatchResult) => {
    for (const item of srcBatch.items) {
      const id = String(item.item_id ?? item.account_id ?? item.id ?? '');
      if (!id || seenIds.has(id)) continue;
      if (!itemMatchesLolzteamFilters(item, filters, usedFallback)) continue;

      if (hasCountryFilter && targetKey) {
        const itemMeta = extractItemCountryMeta(item);
        const itemKey = (itemMeta.iso || itemMeta.code).toUpperCase();
        // Only reject if the item explicitly declares a different country
        if (itemKey && itemKey !== 'INTL' && itemKey !== targetKey) continue;
      }

      const mapped = mapLolzteamItemToAccount(
        item,
        marginPct,
        usdtRate,
        spamTrusted,
        premiumTrusted,
        originTrusted,
        targetMeta,
        serverCurrency,
        accountCurrency,
      );
      if (userMinInr !== null && mapped.price < userMinInr) continue;
      if (userMaxInr !== null && mapped.price > userMaxInr) continue;

      seenIds.add(id);
      accounts.push(mapped);
    }
  };

  collectBatchItems(batch);

  // If strict local filters (days, price, spam) yielded few/no matches while more pages exist, auto-scan extra pages
  const hasStrictRangeFilter = Boolean(
    userMinInr !== null ||
      userMaxInr !== null ||
      (typeof filters?.minPremiumDays === 'number' && filters.minPremiumDays > 0) ||
      (typeof filters?.maxPremiumDays === 'number' && filters.maxPremiumDays > 0),
  );
  const maxExtraScans = hasStrictRangeFilter ? 4 : 2;
  const minDesiredCount = hasStrictRangeFilter ? 8 : 1;
  let lastBatch = batch;
  let extraScans = 0;
  while (
    accounts.length < minDesiredCount &&
    lastBatch.hasNextPage &&
    !opts?.pmin &&
    !opts?.pmax &&
    extraScans < maxExtraScans
  ) {
    extraScans += 1;
    try {
      await sleepMs(350);
      const nextBatch = await loadWithCountryVariants(!usedFallback, lastBatch.page + 1);
      lastBatch = nextBatch;
      collectBatchItems(nextBatch);
    } catch {
      break;
    }
  }

  return {
    accounts,
    totalItems: usedFallback ? null : lastBatch.totalItems,
    page: lastBatch.page,
    perPage: lastBatch.perPage,
    hasNextPage: lastBatch.hasNextPage,
    nextPage: lastBatch.hasNextPage ? lastBatch.page + 1 : null,
    nextPmin: lastBatch.nextPmin,
    nextPmax: lastBatch.nextPmax,
  };
}

export async function fetchLolzteamCountries(
  baseUrl: string,
  token: string,
  marginPct: number,
  usdtRate: number,
  filters?: TgAccountFilters,
  serverCurrency: ServerProviderCurrency = 'auto',
): Promise<ProviderCountryItem[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const filterSig = JSON.stringify({
    url: cleanUrl,
    tk: token.slice(-8),
    category: filters?.category || null,
    spam: filters?.spam || 'any',
    origin: getEffectiveOriginFilter(filters) || 'any',
    premium: filters?.premium || 'any',
    email: filters?.email || 'any',
    marginPct,
    usdtRate,
    serverCurrency,
  });

  const cached = lztCountriesCache.get(filterSig);
  if (cached && Date.now() - cached.ts < LZT_COUNTRIES_CACHE_TTL_MS) {
    return [...cached.countries].sort((a, b) =>
      filters?.sort === 'high' ? b.price - a.price : a.price - b.price,
    );
  }

  const allRaw: Array<Record<string, unknown>> = [];
  const seenIds = new Set<string>();
  let usedFallback = false;

  const collectFromBatch = (b: LolzteamBatchResult) => {
    for (const it of b.items) {
      const id = String(it.item_id ?? it.account_id ?? it.id ?? '');
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);
      allRaw.push(it);
    }
  };

  // Sweep multiple pages across price & recency tiers so all active countries are discovered
  const sweepPlans: Array<{ page: number; orderByOverride?: string }> = [
    { page: 1, orderByOverride: 'price_to_up' },
    { page: 2, orderByOverride: 'price_to_up' },
    { page: 3, orderByOverride: 'price_to_up' },
    { page: 4, orderByOverride: 'price_to_up' },
    { page: 5, orderByOverride: 'price_to_up' },
    { page: 1, orderByOverride: 'pdate_to_down' },
    { page: 2, orderByOverride: 'pdate_to_down' },
    { page: 1, orderByOverride: 'price_to_down' },
  ];

  let firstBatchHasNext = true;
  let primaryErr: unknown = null;

  for (let i = 0; i < sweepPlans.length; i += 1) {
    const plan = sweepPlans[i];
    if (i > 0 && !firstBatchHasNext) break;
    if (i > 0) await sleepMs(450);
    try {
      const batch = await fetchLolzteamSingleBatch(cleanUrl, token, filters, undefined, true, {
        page: plan.page,
        orderByOverride: plan.orderByOverride,
      });
      if (i === 0) firstBatchHasNext = batch.hasNextPage;
      collectFromBatch(batch);
    } catch (err) {
      if (i === 0) primaryErr = err;
      break;
    }
  }

  const spamActive = filters?.spam === 'free' || filters?.spam === 'blocked' || filters?.spam === 'temp';
  const matchedPrimary = allRaw.filter((it) => itemMatchesLolzteamFilters(it, filters, false));
  if (spamActive && (primaryErr || matchedPrimary.length === 0)) {
    try {
      const fallbackBatch = await fetchLolzteamSingleBatch(cleanUrl, token, filters, undefined, false, {
        page: 1,
        orderByOverride: 'price_to_up',
      });
      if (fallbackBatch.items.length > 0) {
        allRaw.length = 0;
        seenIds.clear();
        collectFromBatch(fallbackBatch);
        usedFallback = true;
        primaryErr = null;
      }
    } catch (fallbackErr) {
      if (primaryErr) throw fallbackErr;
    }
  }

  if (primaryErr && allRaw.length === 0) throw primaryErr;

  const grouped = new Map<
    string,
    { code: string; iso: string; name: string; flag: string; minPriceInr: number; count: number }
  >();

  const accountCurrency = await resolveLolzteamAccountCurrency(cleanUrl, token);

  for (const item of allRaw) {
    if (!itemMatchesLolzteamFilters(item, filters, usedFallback)) continue;
    const meta = extractItemCountryMeta(item);
    const groupKey = meta.iso || meta.code;
    const finalPrice = computeInrPrice(item, marginPct, usdtRate, serverCurrency, accountCurrency);
    if (finalPrice <= 0) continue;
    const prev = grouped.get(groupKey);
    if (!prev) {
      grouped.set(groupKey, {
        code: meta.code,
        iso: meta.iso,
        name: meta.name,
        flag: meta.flag,
        minPriceInr: finalPrice,
        count: 1,
      });
    } else {
      prev.count += 1;
      if (finalPrice > 0 && finalPrice < prev.minPriceInr) prev.minPriceInr = finalPrice;
    }
  }

  const out: ProviderCountryItem[] = [];
  for (const info of grouped.values()) {
    out.push({
      code: info.code,
      iso: info.iso || undefined,
      name: info.name,
      flag: info.flag,
      price: info.minPriceInr,
      stock: info.count,
      source: 'api',
    });
  }

  lztCountriesCache.set(filterSig, { ts: Date.now(), countries: out });
  if (lztCountriesCache.size > 60) {
    const oldestKey = lztCountriesCache.keys().next().value;
    if (oldestKey) lztCountriesCache.delete(oldestKey);
  }

  return out.sort((a, b) => (filters?.sort === 'high' ? b.price - a.price : a.price - b.price));
}

export async function fetchLolzteamCountryAccounts(
  baseUrl: string,
  token: string,
  countryCode: string,
  marginPct: number,
  usdtRate: number,
  filters?: TgAccountFilters,
  countryIsoHint?: string,
): Promise<ProviderTgAccount[]> {
  const pageRes = await fetchLolzteamAccountsPage(baseUrl, token, marginPct, usdtRate, {
    countryCode,
    countryIsoHint,
    filters,
    page: 1,
  });
  return pageRes.accounts;
}

export interface VerifiedLolzteamQuote {
  itemId: string;
  rawPrice: number;
  buyCurrency: string;
  providerCostInr: number;
  sellingPriceInr: number;
  match: Record<string, unknown>;
}

/**
 * Mandatory pre-buy live price resolver for Server 1 (Lolzteam / LZT Market).
 * Always fetches live item price directly from the provider and verifies sellingPriceInr >= providerCostInr.
 */
export async function resolveLolzteamBuyQuote(
  baseUrl: string,
  token: string,
  countryCode: string,
  marginPct: number,
  usdtRate: number,
  filters?: TgAccountFilters,
  preferredItemId?: string,
  serverCurrency: ServerProviderCurrency = 'auto',
): Promise<VerifiedLolzteamQuote> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const accountCurrency = await resolveLolzteamAccountCurrency(cleanUrl, token);
  let itemId = preferredItemId ? String(preferredItemId).trim() : '';
  let match: Record<string, unknown> | undefined;

  if (!itemId) {
    const cleanCountry = String(countryCode || '').trim();
    const wantsSpecificCountry = Boolean(cleanCountry && cleanCountry.toUpperCase() !== 'ALL');
    const targetMeta = wantsSpecificCountry ? resolveCountryMeta({ code: cleanCountry }) : undefined;
    const targetIso2 = targetMeta?.iso ? targetMeta.iso.toUpperCase() : undefined;
    const batch = await fetchLolzteamSingleBatch(cleanUrl, token, filters, targetIso2, true, { page: 1 });
    const eligibleItems = batch.items.filter((i) => itemMatchesLolzteamFilters(i, filters, false));
    if (!eligibleItems.length) {
      throw new Error('No Telegram accounts available right now for the selected filters');
    }
    const targetKey = targetMeta ? (targetMeta.iso || targetMeta.code).toUpperCase() : '';
    const pool = wantsSpecificCountry
      ? eligibleItems.filter((i) => {
          const m = extractItemCountryMeta(i);
          return (m.iso || m.code).toUpperCase() === targetKey;
        })
      : eligibleItems;
    if (!pool.length) {
      throw new Error('Selected country is out of stock for these filters. Please refresh and try again.');
    }
    // Pick cheapest verified item for the requested country
    let bestItem: Record<string, unknown> | undefined;
    let bestPrice = Infinity;
    for (const candidate of pool) {
      const p = computeLolzteamPricing(candidate, marginPct, usdtRate, serverCurrency, accountCurrency);
      if (p.rawPrice > 0 && p.sellingPriceInr > 0 && p.sellingPriceInr < bestPrice) {
        bestPrice = p.sellingPriceInr;
        bestItem = candidate;
      }
    }
    match = bestItem;
    if (!match) {
      throw new Error('Selected country is out of stock for these filters. Please refresh and try again.');
    }
    itemId = String(match.item_id ?? match.account_id ?? match.id ?? '');
  } else {
    const infoRes = await callLolzteamJson(cleanUrl, token, `/${encodeURIComponent(itemId)}?currency=usd`, {
      method: 'GET',
      timeoutMs: 20000,
      maxRetries: 3,
    });
    if (!infoRes.ok || !infoRes.data.item || typeof infoRes.data.item !== 'object') {
      throw new Error('Selected account is no longer available. Please refresh and choose another account.');
    }
    match = infoRes.data.item as Record<string, unknown>;
  }

  const pricing = computeLolzteamPricing(match, marginPct, usdtRate, serverCurrency, accountCurrency);
  if (
    !itemId ||
    !Number.isFinite(pricing.rawPrice) ||
    pricing.rawPrice <= 0 ||
    !Number.isFinite(pricing.providerCostInr) ||
    pricing.providerCostInr <= 0 ||
    pricing.sellingPriceInr < Math.ceil(pricing.providerCostInr)
  ) {
    throw new Error('Unable to verify live price for this account. Please refresh and try again.');
  }

  return {
    itemId,
    rawPrice: pricing.rawPrice,
    buyCurrency: pricing.buyCurrency,
    providerCostInr: pricing.providerCostInr,
    sellingPriceInr: pricing.sellingPriceInr,
    match,
  };
}

export async function buyLolzteamTelegram(
  baseUrl: string,
  token: string,
  quote: VerifiedLolzteamQuote,
): Promise<{ itemId: string; phone: string; credentials: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const { itemId, rawPrice, buyCurrency, match } = quote;

  if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
    throw new Error('Unable to verify live price for this account. Please refresh and try again.');
  }

  // Always pass exact verified live price AND its exact matching currency so provider rejects any price mismatch
  const buyPayload: Record<string, unknown> = {
    price: rawPrice,
  };
  const safeBuyCurrency = /^[a-z]{3}$/.test(buyCurrency || '') ? buyCurrency : 'usd';

  const buyCall = await callLolzteamJson(
    cleanUrl,
    token,
    `/${encodeURIComponent(itemId)}/fast-buy?currency=${encodeURIComponent(safeBuyCurrency)}`,
    {
      method: 'POST',
      payload: buyPayload,
      timeoutMs: 60000,
      maxRetries: 6,
    },
  );

  if (!buyCall.ok) {
    const errLower = buyCall.errorText.toLowerCase();
    if (/not enough|insufficient|balance/.test(errLower)) {
      throw new Error('Service temporarily unavailable. Please try again later or contact support.');
    }
    if (/price|cost|changed/.test(errLower)) {
      throw new Error('Account price just changed. Please refresh and try again.');
    }
    throw new Error('Selected account is no longer available. Please refresh and choose another account.');
  }

  const item = (buyCall.data.item || match || {}) as Record<string, unknown>;
  const finalItemId = String(item.item_id || itemId);
  const loginData = (item.loginData && typeof item.loginData === 'object' ? item.loginData : undefined) as
    | Record<string, unknown>
    | undefined;
  const phone = String(item.telegram_phone || loginData?.login || item.login || `TG-${finalItemId}`);
  const originLabel = formatOriginLabel(item.item_origin || item.origin, item.resale_item_origin || item.resale_origin);
  const premEnd = extractLolzteamPremiumEnd(item);
  const premLabel =
    getLolzteamPremiumFlag(item) || premEnd ? `Premium${premEnd ? ` (Ends ${premEnd})` : ''}` : 'Non-Premium';
  const creds = loginData
    ? `Login: ${loginData.login || phone} · 2FA: ${loginData.password || 'None'} · ${originLabel} · ${premLabel}`
    : `Account Ready · ${originLabel} · ${premLabel}`;
  return { itemId: finalItemId, phone, credentials: creds };
}

const TG_DC_IPS: Record<number, string> = {
  1: '149.154.175.53',
  2: '149.154.167.51',
  3: '149.154.175.100',
  4: '149.154.167.91',
  5: '91.108.56.130',
};

function buildTelethonStringSession(dcIdRaw: unknown, authKeyRaw: unknown): string {
  const dc = Number(dcIdRaw);
  const ip = TG_DC_IPS[dc];
  if (!ip) return '';
  const cleanHex = String(authKeyRaw || '').replace(/[^0-9a-fA-F]/g, '');
  if (cleanHex.length !== 512) return '';
  const ipParts = ip.split('.').map((n) => Number(n));
  if (ipParts.length !== 4 || ipParts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return '';

  const buf = Buffer.alloc(1 + 4 + 2 + 256);
  buf.writeUInt8(dc, 0);
  buf.writeUInt8(ipParts[0], 1);
  buf.writeUInt8(ipParts[1], 2);
  buf.writeUInt8(ipParts[2], 3);
  buf.writeUInt8(ipParts[3], 4);
  buf.writeUInt16BE(443, 5);
  Buffer.from(cleanHex, 'hex').copy(buf, 7);

  const b64Url = buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  return `1${b64Url}`;
}

export async function fetchLolzteamLoginCode(
  baseUrl: string,
  token: string,
  itemId: string,
): Promise<{ code: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const call = await callLolzteamJson(cleanUrl, token, `/${encodeURIComponent(itemId)}/telegram-login-code`, {
    method: 'GET',
    timeoutMs: 45000,
    maxRetries: 6,
  });

  if (call.status === 404) {
    throw new Error('Login code not received yet. Request the code in Telegram, then tap Get Login Code again.');
  }
  if (call.status === 403) {
    throw new Error('The session for this account is no longer valid. Please log in with the phone number directly.');
  }
  if (!call.ok) {
    throw new Error('Login code not received yet. Request the code in Telegram, then try again.');
  }

  const data = call.data as {
    codes?: Array<{ code?: string | number; date?: number } | string>;
    code?: string | number;
  };
  let rawCode: unknown = data.code;
  if (Array.isArray(data.codes) && data.codes.length > 0) {
    const dated = data.codes.filter(
      (c): c is { code?: string | number; date?: number } => typeof c === 'object' && c !== null && Boolean(c.date),
    );
    const chosen = dated.length
      ? dated.reduce((best, cur) => (Number(cur.date || 0) > Number(best.date || 0) ? cur : best))
      : data.codes[0];
    rawCode = typeof chosen === 'object' && chosen !== null ? chosen.code : chosen;
  } else if (rawCode && typeof rawCode === 'object') {
    rawCode = (rawCode as { code?: string | number }).code;
  }
  const code = String(rawCode || '').trim();
  if (!code) {
    throw new Error('Login code not received yet. Request the code in Telegram, then tap Get Login Code again.');
  }
  return { code };
}

export async function fetchLolzteamSessionString(
  baseUrl: string,
  token: string,
  itemId: string,
): Promise<{ stringSession: string; dcId: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const call = await callLolzteamJson(cleanUrl, token, `/${encodeURIComponent(itemId)}`, {
    method: 'GET',
    timeoutMs: 30000,
    maxRetries: 5,
  });

  if (call.status === 404) {
    throw new Error('Session string is not available for this account. Use Get Login Code to sign in via OTP.');
  }
  if (call.status === 403) {
    throw new Error('The session for this account is no longer valid. Use Get Login Code or contact support.');
  }
  if (!call.ok) {
    throw new Error('Session string is not available right now. Use Get Login Code to sign in via OTP.');
  }

  const data = call.data;
  const item = (data.item && typeof data.item === 'object' ? data.item : data) as Record<string, unknown>;
  const loginData = (item.loginData && typeof item.loginData === 'object' ? item.loginData : {}) as Record<
    string,
    unknown
  >;
  const dcId = item.telegram_dc_id || loginData.dc_id || '';
  const authKey = item.telegram_auth_key || loginData.auth_key || '';
  let sess = String(item.string_session || loginData.string_session || '').trim();
  if (!sess && dcId && authKey) {
    sess = buildTelethonStringSession(dcId, authKey);
  }
  if (!sess) {
    throw new Error('Session string is not available for this account. Use Get Login Code to sign in via OTP.');
  }
  return { stringSession: sess, dcId: dcId ? `DC ${String(dcId).replace(/^DC\s*/i, '')}` : '-' };
}

export async function resetLolzteamAuthorizations(
  baseUrl: string,
  token: string,
  itemId: string,
): Promise<{ ok: true }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const call = await callLolzteamJson(
    cleanUrl,
    token,
    `/${encodeURIComponent(itemId)}/telegram-reset-authorizations`,
    {
      method: 'POST',
      payload: {},
      timeoutMs: 45000,
      maxRetries: 6,
    },
  );

  if (!call.ok) {
    const errLower = call.errorText.toLowerCase();
    if (call.status === 403 || /invalid|expired|logged out|session_dead|auth_key_unregistered/.test(errLower)) {
      throw new Error(
        'This session has expired or is no longer active. Please terminate devices directly inside Telegram Settings.',
      );
    }
    if (/fresh_reset_authorisation|24|too recent|recently|hash/.test(errLower)) {
      throw new Error(
        'Telegram requires a short cooldown before resetting other authorizations from a new session. Try again later or reset inside Telegram Settings.',
      );
    }
    throw new Error(
      'Could not terminate other sessions right now. Please try again in a few seconds or reset inside Telegram Settings.',
    );
  }

  return { ok: true };
}

// ============================================================
// SERVER 2 & 3: OTP SMS API (ZERO-LOSS SERVER-LEVEL CURRENCY)
// ============================================================
const tigerCurrencyCache = new Map<string, { ts: number; currency: 'USD' | 'RUB' | 'INR' | 'EUR' }>();
const TIGER_CURRENCY_CACHE_TTL_MS = 10 * 60 * 1000;

export function clearProviderCurrencyCaches(): void {
  tigerCurrencyCache.clear();
  lztCountriesCache.clear();
  lztBatchCache.clear();
  lztAccountCurrencyCache.clear();
  smmCurrencyCache.clear();
  smmServicesCache.clear();
}

/**
 * Detects an OTP SMS server's billing currency at the WHOLE-CATALOG level (never per-row!).
 * - If ANY cheap entries (< 1.5) or >= 8% sub-2 entries exist, the API is mathematically proven USD/EUR
 *   (cannot be RUB or INR!), even overriding an accidental RUB/INR admin setting.
 * - Only infers RUB from a FULL multi-service catalog with ironclad RUB distribution
 *   (>= 25 rows, min >= 4, median >= 18, p90 >= 65, ZERO entries under 2).
 * - When uncertain, ALWAYS fails safe to USD so zero currency loss can ever occur.
 */
function inferCatalogCurrencyFromPrices(
  pricesJson: Record<string, Record<string, { cost?: number | string; price?: number | string; count?: number | string }>>,
  allowRubInference: boolean,
): 'USD' | 'RUB' | null {
  const costs: number[] = [];
  for (const svcMap of Object.values(pricesJson)) {
    if (!svcMap || typeof svcMap !== 'object') continue;
    for (const entry of Object.values(svcMap)) {
      const c = Number(entry?.cost ?? entry?.price ?? 0);
      if (Number.isFinite(c) && c > 0) costs.push(c);
    }
  }
  if (costs.length === 0) return null;
  costs.sort((a, b) => a - b);
  const minCost = costs[0];
  const medianCost = costs[Math.floor(costs.length / 2)];
  const p90Cost = costs[Math.min(costs.length - 1, Math.floor(costs.length * 0.9))];
  const subTwoCount = costs.filter((c) => c < 2).length;
  const subTwoRatio = subTwoCount / costs.length;

  // Mathematically impossible for a RUB or INR SMS API to sell numbers at 0.05–1.49!
  if (minCost < 1.5 || (costs.length >= 5 && (medianCost < 5 || subTwoRatio >= 0.08))) {
    return 'USD';
  }
  if (
    allowRubInference &&
    costs.length >= 25 &&
    minCost >= 4 &&
    medianCost >= 18 &&
    p90Cost >= 65 &&
    subTwoCount === 0
  ) {
    return 'RUB';
  }
  return allowRubInference ? 'USD' : null;
}

const KNOWN_RUB_SMS_HOSTS = /(tiger-sms|sms-activate|vak-sms|5sim|grizzlysms|sms-man|smshub|cheapsms)/i;

async function resolveTigerServerCurrency(
  cleanUrl: string,
  apiKey: string,
  configured: ServerProviderCurrency = 'auto',
  samplePricesJson?: Record<
    string,
    Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
  >,
): Promise<'USD' | 'RUB' | 'INR' | 'EUR'> {
  // Even if admin picked RUB or INR manually, verify sample doesn't prove USD (prevents 90x loss from a wrong dropdown!)
  const sampleProvenUsd =
    samplePricesJson && inferCatalogCurrencyFromPrices(samplePricesJson, false) === 'USD';
  if (configured === 'USD' || configured === 'EUR') return configured;
  if (configured === 'RUB' || configured === 'INR') {
    if (sampleProvenUsd) return 'USD';
    const isKnownRubHost = KNOWN_RUB_SMS_HOSTS.test(cleanUrl);
    const cacheKey = `${cleanUrl}|${apiKey.slice(-8)}|cfg:${configured}`;
    const cached = tigerCurrencyCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < TIGER_CURRENCY_CACHE_TTL_MS) {
      return cached.currency;
    }
    try {
      const fullRes = await fetch(
        `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getPrices`,
        { signal: AbortSignal.timeout(10000) },
      );
      if (fullRes.ok) {
        const fullJson = (await fullRes.json()) as Record<
          string,
          Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
        >;
        if (fullJson && typeof fullJson === 'object' && !Array.isArray(fullJson)) {
          const fullInferred = inferCatalogCurrencyFromPrices(fullJson, true);
          if (fullInferred === 'USD') {
            tigerCurrencyCache.set(cacheKey, { ts: Date.now(), currency: 'USD' });
            return 'USD';
          }
          if (configured === 'INR' && (isKnownRubHost || fullInferred === 'RUB')) {
            tigerCurrencyCache.set(cacheKey, { ts: Date.now(), currency: 'RUB' });
            return 'RUB';
          }
        }
      }
    } catch {
      // If check fails on a known RUB host with accidental INR, fail safe to RUB
      if (configured === 'INR' && isKnownRubHost) return 'RUB';
    }
    const safeConfigured = configured === 'INR' && isKnownRubHost ? 'RUB' : configured;
    tigerCurrencyCache.set(cacheKey, { ts: Date.now(), currency: safeConfigured });
    return safeConfigured;
  }

  const cacheKey = `${cleanUrl}|${apiKey.slice(-8)}`;
  const cached = tigerCurrencyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < TIGER_CURRENCY_CACHE_TTL_MS) {
    return cached.currency;
  }

  // Only accept USD early from a partial sample — NEVER accept RUB from a partial/single-service sample!
  let inferred: 'USD' | 'RUB' | null = sampleProvenUsd ? 'USD' : null;
  if (!inferred) {
    try {
      const fullRes = await fetch(
        `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getPrices`,
        { signal: AbortSignal.timeout(10000) },
      );
      if (fullRes.ok) {
        const fullJson = (await fullRes.json()) as Record<
          string,
          Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
        >;
        if (fullJson && typeof fullJson === 'object' && !Array.isArray(fullJson)) {
          inferred = inferCatalogCurrencyFromPrices(fullJson, true);
        }
      }
    } catch {
      // Fail safe to USD below
    }
  }

  // Always fail-safe to USD if ambiguous — never risk undercharging by 90x!
  const finalCurrency: 'USD' | 'RUB' = inferred || 'USD';
  tigerCurrencyCache.set(cacheKey, { ts: Date.now(), currency: finalCurrency });
  return finalCurrency;
}

export function computeTigerPricing(
  rawCost: number,
  serverCurrency: 'USD' | 'RUB' | 'INR' | 'EUR',
  marginPct: number,
  usdtRate: number,
): { providerCostInr: number; sellingPriceInr: number } {
  if (!Number.isFinite(rawCost) || rawCost <= 0) {
    return { providerCostInr: 0, sellingPriceInr: 0 };
  }
  const safeMargin = getSafeMarginPct(marginPct);
  const providerCostInr = convertCurrencyToInr(rawCost, serverCurrency, usdtRate);
  const minBreakEven = Math.ceil(providerCostInr);
  const withMargin = Math.ceil(providerCostInr * (1 + safeMargin / 100));
  const sellingPriceInr = Math.max(5, minBreakEven, withMargin);
  return {
    providerCostInr: Number(providerCostInr.toFixed(2)),
    sellingPriceInr,
  };
}

export async function testTigerSms(baseUrl: string, apiKey: string): Promise<{ ok: boolean; detail: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const url = `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getBalance`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const text = (await res.text()).trim();
  if (!text.startsWith('ACCESS_BALANCE:')) {
    throw new Error(text || `HTTP ${res.status}`);
  }
  const bal = text.split(':')[1] || '0';
  return { ok: true, detail: `Connected · Balance: ${bal}` };
}

export async function fetchTigerServices(
  baseUrl: string,
  apiKey: string,
  marginPct: number,
  usdtRate: number,
  configuredCurrency: ServerProviderCurrency = 'auto',
): Promise<ProviderAppItem[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const [servicesRes, pricesRes] = await Promise.all([
    fetch(`${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getServicesList`, {
      signal: AbortSignal.timeout(12000),
    }).catch(() => null),
    fetch(`${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getPrices`, {
      signal: AbortSignal.timeout(12000),
    }).catch(() => null),
  ]);

  const serviceMap = new Map<string, { name: string; stock: number; minPrice: number | null }>();

  // 1. Parse getServicesList (supports { services: [...] }, [...], or { code: name })
  if (servicesRes && servicesRes.ok) {
    try {
      const raw = (await servicesRes.json()) as unknown;
      if (Array.isArray(raw)) {
        for (const row of raw) {
          if (!row || typeof row !== 'object') continue;
          const r = row as Record<string, unknown>;
          const code = String(r.code || r.service || '').trim().toLowerCase();
          const name = String(r.name || r.title || '').trim();
          if (code) {
            serviceMap.set(code, {
              name: name || KNOWN_APP_NAMES[code] || code.toUpperCase(),
              stock: 0,
              minPrice: null,
            });
          }
        }
      } else if (raw && typeof raw === 'object') {
        const obj = raw as Record<string, unknown>;
        if (Array.isArray(obj.services)) {
          for (const row of obj.services) {
            if (!row || typeof row !== 'object') continue;
            const r = row as Record<string, unknown>;
            const code = String(r.code || r.service || '').trim().toLowerCase();
            const name = String(r.name || r.title || '').trim();
            if (code) {
              serviceMap.set(code, {
                name: name || KNOWN_APP_NAMES[code] || code.toUpperCase(),
                stock: 0,
                minPrice: null,
              });
            }
          }
        } else {
          for (const [k, v] of Object.entries(obj)) {
            if (k === 'status') continue;
            const code = k.trim().toLowerCase();
            if (typeof v === 'string' && code) {
              serviceMap.set(code, {
                name: v.trim() || KNOWN_APP_NAMES[code] || code.toUpperCase(),
                stock: 0,
                minPrice: null,
              });
            }
          }
        }
      }
    } catch {
      // Fallback to getPrices below
    }
  }

  // 2. Parse getPrices across all countries using server-level currency (NEVER per-row < 5!)
  if (pricesRes && pricesRes.ok) {
    try {
      const pricesJson = (await pricesRes.json()) as Record<
        string,
        Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
      >;
      if (pricesJson && typeof pricesJson === 'object' && !Array.isArray(pricesJson)) {
        const serverCurrency = await resolveTigerServerCurrency(
          cleanUrl,
          apiKey,
          configuredCurrency,
          pricesJson,
        );
        for (const svcMap of Object.values(pricesJson)) {
          if (!svcMap || typeof svcMap !== 'object') continue;
          for (const [rawCode, entry] of Object.entries(svcMap)) {
            const code = rawCode.trim().toLowerCase();
            const count = Number(entry?.count || 0);
            const rawCost = Number(entry?.cost ?? entry?.price ?? 0);
            if (!code || count <= 0 || !Number.isFinite(rawCost) || rawCost <= 0) continue;

            const { sellingPriceInr: finalPrice } = computeTigerPricing(
              rawCost,
              serverCurrency,
              marginPct,
              usdtRate,
            );
            if (finalPrice <= 0) continue;

            const existing = serviceMap.get(code);
            if (!existing) {
              serviceMap.set(code, {
                name: KNOWN_APP_NAMES[code] || code.toUpperCase(),
                stock: count,
                minPrice: finalPrice,
              });
            } else {
              existing.stock += count;
              if (existing.minPrice === null || finalPrice < existing.minPrice) {
                existing.minPrice = finalPrice;
              }
            }
          }
        }
      }
    } catch {
      // Optional price enrichment
    }
  }

  if (serviceMap.size === 0) {
    throw new Error('Could not load app catalog from live server');
  }

  const out: ProviderAppItem[] = Array.from(serviceMap.entries()).map(([code, info]) => ({
    code,
    name: info.name,
    stock: info.stock,
    minPrice: info.minPrice,
  }));

  return out.sort((a, b) => {
    const aHasStock = a.stock > 0 ? 1 : 0;
    const bHasStock = b.stock > 0 ? 1 : 0;
    if (aHasStock !== bHasStock) return bHasStock - aHasStock;

    const aPop = POPULAR_APP_ORDER.indexOf(a.code);
    const bPop = POPULAR_APP_ORDER.indexOf(b.code);
    if (aPop !== -1 && bPop !== -1) return aPop - bPop;
    if (aPop !== -1) return -1;
    if (bPop !== -1) return 1;

    return a.name.localeCompare(b.name);
  });
}

export async function resolveTigerWaService(
  baseUrl: string,
  apiKey: string,
  configured = 'wa',
): Promise<string> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  try {
    const res = await fetch(
      `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getServicesList`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!res.ok) return configured;
    const raw = (await res.json()) as unknown;
    const rows: Array<{ code: string; name: string }> = [];
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === 'object' && Array.isArray((raw as { services?: unknown[] }).services)
        ? (raw as { services: unknown[] }).services
        : [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const code = String(r.code || r.service || '').trim();
      const name = String(r.name || r.title || '').toLowerCase();
      if (code) rows.push({ code, name });
    }
    if (!rows.length) return configured;
    if (rows.some((r) => r.code.toLowerCase() === configured.toLowerCase())) return configured;
    const byName = rows.find((r) => r.name.includes('whats'));
    if (byName) return byName.code;
    const byCommon = rows.find((r) => ['wa', 'whatsapp', 'wa_', 'wb'].includes(r.code.toLowerCase()));
    if (byCommon) return byCommon.code;
  } catch {
    // fallback to configured
  }
  return configured;
}

export async function fetchTigerCountries(
  baseUrl: string,
  apiKey: string,
  serviceCode: string,
  marginPct: number,
  usdtRate: number,
  configuredCurrency: ServerProviderCurrency = 'auto',
): Promise<ProviderCountryItem[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const resolvedService =
    serviceCode.toLowerCase() === 'wa' ? await resolveTigerWaService(cleanUrl, apiKey, 'wa') : serviceCode;

  const countriesResPromise = fetch(
    `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getCountries`,
    { signal: AbortSignal.timeout(12000) },
  ).catch(() => null);

  const tryPriceEndpoint = async (action: 'getPrices' | 'getPricesV3', withService: boolean) => {
    const qs = new URLSearchParams({ api_key: apiKey, action });
    if (withService) qs.set('service', resolvedService);
    const res = await fetch(`${cleanUrl}/stubs/handler_api.php?${qs.toString()}`, {
      signal: AbortSignal.timeout(12000),
    });
    const text = await res.text();
    const parsed = JSON.parse(text) as Record<
      string,
      Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
    >;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(text || 'Invalid country price response');
    }
    return parsed;
  };

  let pricesJson: Record<
    string,
    Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
  > = {};
  let lastErr: unknown = null;
  const attempts: Array<['getPrices' | 'getPricesV3', boolean]> = [
    ['getPrices', true],
    ['getPricesV3', true],
    ['getPrices', false],
    ['getPricesV3', false],
  ];
  for (const [action, withSvc] of attempts) {
    try {
      const candidate = await tryPriceEndpoint(action, withSvc);
      const hasAny = Object.values(candidate).some((svcMap) => {
        if (!svcMap || typeof svcMap !== 'object') return false;
        const e =
          svcMap[resolvedService] ||
          svcMap[serviceCode] ||
          (resolvedService.toLowerCase() === 'wa' ? svcMap.wa || svcMap.whatsapp || svcMap.wb : undefined);
        return Boolean(e && Number(e.count || 0) > 0);
      });
      if (hasAny) {
        pricesJson = candidate;
        break;
      }
    } catch (err) {
      lastErr = err;
    }
  }

  if (Object.keys(pricesJson).length === 0 && lastErr) {
    throw lastErr instanceof Error ? lastErr : new Error('Invalid country price response');
  }

  const serverCurrency = await resolveTigerServerCurrency(
    cleanUrl,
    apiKey,
    configuredCurrency,
    pricesJson,
  );

  const countriesRes = await countriesResPromise;
  const countryNames: Record<string, string> = {};
  const countryRetry: Record<string, boolean> = {};
  if (countriesRes && countriesRes.ok) {
    try {
      const cJson = (await countriesRes.json()) as Array<{
        id: number | string;
        eng?: string;
        rus?: string;
        retry?: number | boolean;
      }>;
      if (Array.isArray(cJson)) {
        for (const c of cJson) {
          const cid = String(c.id);
          countryNames[cid] = c.eng || c.rus || '';
          countryRetry[cid] = Boolean(c.retry);
        }
      }
    } catch {
      // Optional mapping
    }
  }

  const out: ProviderCountryItem[] = [];
  for (const [countryId, svcMap] of Object.entries(pricesJson)) {
    if (!svcMap || typeof svcMap !== 'object') continue;
    const entry =
      svcMap[resolvedService] ||
      svcMap[serviceCode] ||
      (resolvedService.toLowerCase() === 'wa' ? svcMap.wa || svcMap.whatsapp || svcMap.wb : undefined);
    if (!entry || Number(entry.count || 0) <= 0) continue;
    const rawCost = Number(entry.cost ?? entry.price ?? 0) || 0;
    if (rawCost <= 0) continue;
    const { sellingPriceInr: finalPrice } = computeTigerPricing(
      rawCost,
      serverCurrency,
      marginPct,
      usdtRate,
    );
    if (finalPrice <= 0) continue;
    const meta = resolveCountryMeta({
      code: countryId,
      name: countryNames[countryId],
    });
    out.push({
      code: countryId,
      iso: meta.iso || undefined,
      name: meta.name,
      flag: meta.flag,
      price: finalPrice,
      stock: Number(entry.count || 0),
      retry: countryRetry[countryId] ?? false,
      source: 'api',
    });
  }

  return out.sort((a, b) => a.price - b.price);
}

export interface VerifiedTigerQuote {
  resolvedService: string;
  countryId: string;
  rawCost: number;
  serverCurrency: 'USD' | 'RUB' | 'INR' | 'EUR';
  providerCostInr: number;
  sellingPriceInr: number;
}

/**
 * Mandatory pre-buy live price resolver for Server 2 & 3 (Tiger SMS / SMS-Activate).
 * Verifies live stock & exact raw cost directly from the provider and enforces zero-loss selling price.
 */
export async function resolveTigerBuyQuote(
  baseUrl: string,
  apiKey: string,
  serviceCode: string,
  countryId: string,
  marginPct: number,
  usdtRate: number,
  configuredCurrency: ServerProviderCurrency = 'auto',
): Promise<VerifiedTigerQuote> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const resolvedService =
    serviceCode.toLowerCase() === 'wa' ? await resolveTigerWaService(cleanUrl, apiKey, 'wa') : serviceCode;

  const tryFetch = async (action: 'getPrices' | 'getPricesV3', withCountry: boolean) => {
    const qs = new URLSearchParams({ api_key: apiKey, action, service: resolvedService });
    if (withCountry) qs.set('country', countryId);
    const res = await fetch(`${cleanUrl}/stubs/handler_api.php?${qs.toString()}`, {
      signal: AbortSignal.timeout(12000),
    });
    const text = await res.text();
    const parsed = JSON.parse(text) as Record<
      string,
      Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
    >;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Invalid live price response');
    }
    return parsed;
  };

  let pricesJson: Record<
    string,
    Record<string, { cost?: number | string; price?: number | string; count?: number | string }>
  > | null = null;
  for (const [action, withCountry] of [
    ['getPrices', true],
    ['getPricesV3', true],
    ['getPrices', false],
  ] as const) {
    try {
      const candidate = await tryFetch(action, withCountry);
      if (candidate[countryId]) {
        pricesJson = candidate;
        break;
      }
    } catch {
      // try next variant
    }
  }

  const svcMap = pricesJson?.[countryId];
  const entry = svcMap
    ? svcMap[resolvedService] ||
      svcMap[serviceCode] ||
      (resolvedService.toLowerCase() === 'wa' ? svcMap.wa || svcMap.whatsapp || svcMap.wb : undefined)
    : undefined;

  if (!entry || Number(entry.count || 0) <= 0) {
    throw new Error('Currently out of stock for this country. Please choose another country.');
  }

  const rawCost = Number(entry.cost ?? entry.price ?? 0);
  if (!Number.isFinite(rawCost) || rawCost <= 0) {
    throw new Error('Unable to verify live price right now. Please refresh and try again.');
  }

  const serverCurrency = await resolveTigerServerCurrency(
    cleanUrl,
    apiKey,
    configuredCurrency,
    pricesJson || undefined,
  );
  const { providerCostInr, sellingPriceInr } = computeTigerPricing(
    rawCost,
    serverCurrency,
    marginPct,
    usdtRate,
  );

  if (
    !Number.isFinite(providerCostInr) ||
    providerCostInr <= 0 ||
    sellingPriceInr < Math.ceil(providerCostInr)
  ) {
    throw new Error('Unable to verify safe live price right now. Please try again later.');
  }

  return {
    resolvedService,
    countryId,
    rawCost,
    serverCurrency,
    providerCostInr,
    sellingPriceInr,
  };
}

export async function buyTigerNumber(
  baseUrl: string,
  apiKey: string,
  quote: VerifiedTigerQuote,
): Promise<{ activationId: string; phone: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  // Always pass maxPrice = exact verified live rawCost so the provider REJECTS if price spiked!
  const qs = new URLSearchParams({
    api_key: apiKey,
    action: 'getNumber',
    service: quote.resolvedService,
    country: quote.countryId,
    maxPrice: String(quote.rawCost),
  });
  const url = `${cleanUrl}/stubs/handler_api.php?${qs.toString()}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const text = (await res.text()).trim();
  if (!text.startsWith('ACCESS_NUMBER:')) {
    if (/WRONG_MAX_PRICE|MAX_PRICE/i.test(text)) {
      throw new Error('Live price just changed. Please refresh and try again.');
    }
    throw new Error(text || 'Number unavailable for this selection');
  }
  const [, activationId, phone] = text.split(':');
  return {
    activationId,
    phone: phone.startsWith('+') ? phone : `+${phone}`,
  };
}

export async function checkTigerOtp(
  baseUrl: string,
  apiKey: string,
  activationId: string,
): Promise<{ status: 'WAIT_CODE' | 'WAIT_RETRY' | 'DONE' | 'CANCELLED'; code?: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const url = `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=getStatus&id=${encodeURIComponent(activationId)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const text = (await res.text()).trim();
  if (text.startsWith('STATUS_OK:')) {
    const code = text.slice('STATUS_OK:'.length).trim();
    void fetch(
      `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=setStatus&status=6&id=${encodeURIComponent(activationId)}`,
      { signal: AbortSignal.timeout(8000) },
    ).catch(() => {});
    return { status: 'DONE', code };
  }
  if (text.startsWith('STATUS_WAIT_RETRY:')) {
    const code = text.slice('STATUS_WAIT_RETRY:'.length).trim();
    if (code) {
      // Auto-complete immediately when OTP code is received
      void fetch(
        `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=setStatus&status=6&id=${encodeURIComponent(activationId)}`,
        { signal: AbortSignal.timeout(8000) },
      ).catch(() => {});
      return { status: 'DONE', code };
    }
    return { status: 'WAIT_RETRY' };
  }
  if (text === 'STATUS_CANCEL' || text.startsWith('ACCESS_CANCEL')) {
    return { status: 'CANCELLED' };
  }
  return { status: 'WAIT_CODE' };
}

export async function retryTigerOtp(baseUrl: string, apiKey: string, activationId: string): Promise<void> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const url = `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=setStatus&status=3&id=${encodeURIComponent(activationId)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const text = (await res.text()).trim();
  if (text && text !== 'ACCESS_RETRY_GET' && text !== 'ACCESS_ACTIVATION' && !text.startsWith('ACCESS_')) {
    throw new Error('Retry SMS could not be requested right now.');
  }
}

export async function cancelTigerOtp(
  baseUrl: string,
  apiKey: string,
  activationId: string,
): Promise<{ outcome: 'CANCELLED' | 'DONE'; code?: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const url = `${cleanUrl}/stubs/handler_api.php?api_key=${encodeURIComponent(apiKey)}&action=setStatus&status=8&id=${encodeURIComponent(activationId)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const text = (await res.text()).trim();
  if (text.startsWith('STATUS_OK:')) {
    const code = text.slice('STATUS_OK:'.length).trim();
    return { outcome: 'DONE', code };
  }
  if (text === 'ACCESS_CANCEL' || text === 'STATUS_CANCEL') {
    return { outcome: 'CANCELLED' };
  }
  if (/EARLY_CANCEL/i.test(text)) {
    throw new Error('Cancellation is not allowed yet. Please wait a minute and try again.');
  }
  throw new Error('Cancellation could not be confirmed yet. Please wait a moment and try again.');
}

// ============================================================
// SMM PANEL v2 API (WITH LIVE COST & CURRENCY ZERO-LOSS GUARD)
// ============================================================
const smmCurrencyCache = new Map<string, { ts: number; currency: ExtendedCurrency }>();
const smmServicesCache = new Map<string, { ts: number; services: RemoteSmmService[] }>();

export async function testSmmPanel(
  baseUrl: string,
  apiKey: string,
): Promise<{ ok: boolean; detail: string; currency?: ExtendedCurrency }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const body = new URLSearchParams({ key: apiKey, action: 'balance' });
  const res = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(12000),
  });
  const data = (await res.json().catch(() => ({}))) as { balance?: string; currency?: string; error?: string };
  if (!res.ok || data.error) {
    throw new Error(data.error || `SMM HTTP ${res.status}`);
  }
  const rawCurr = String(data.currency || '').trim().toUpperCase();
  const currency: ExtendedCurrency =
    rawCurr === 'INR'
      ? 'INR'
      : rawCurr === 'RUB'
        ? 'RUB'
        : rawCurr === 'EUR'
          ? 'EUR'
          : rawCurr === 'GBP'
            ? 'GBP'
            : rawCurr === 'USD' || rawCurr === 'USDT'
              ? 'USD'
              : 'EUR'; // Unknown foreign currency fails safe above USD
  smmCurrencyCache.set(`${cleanUrl}|${apiKey.slice(-8)}`, { ts: Date.now(), currency });
  return { ok: true, detail: `Connected · Balance: ${data.balance ?? '0'} ${data.currency ?? ''}`.trim(), currency };
}

export async function resolveSmmPanelCurrency(
  baseUrl: string,
  apiKey: string,
): Promise<ExtendedCurrency> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const cacheKey = `${cleanUrl}|${apiKey.slice(-8)}`;
  const cached = smmCurrencyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 5 * 60 * 1000) {
    return cached.currency;
  }
  try {
    const info = await testSmmPanel(cleanUrl, apiKey);
    return info.currency || 'USD';
  } catch {
    // Always fail safe to EUR/USD upper bound so zero loss occurs
    return 'EUR';
  }
}

export interface RemoteSmmService {
  service: number;
  name: string;
  rate: number;
  min: number;
  max: number;
  category: string;
}

export async function fetchSmmPanelServices(baseUrl: string, apiKey: string): Promise<RemoteSmmService[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const cacheKey = `${cleanUrl}|${apiKey.slice(-8)}`;
  const body = new URLSearchParams({ key: apiKey, action: 'services' });
  const res = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json().catch(() => null)) as Array<Record<string, unknown>> | { error?: string } | null;
  if (!res.ok || !Array.isArray(data)) {
    const errMsg = data && !Array.isArray(data) ? data.error : undefined;
    throw new Error(errMsg || `HTTP ${res.status}`);
  }
  const parsed = data.map((s) => ({
    service: Number(s.service),
    name: String(s.name || `Service ${s.service}`),
    rate: Number(s.rate || 0),
    min: Number(s.min || 10),
    max: Number(s.max || 10000),
    category: String(s.category || ''),
  }));
  smmServicesCache.set(cacheKey, { ts: Date.now(), services: parsed });
  return parsed;
}

export async function verifySmmOrderCostInr(
  baseUrl: string,
  apiKey: string,
  serviceId: number,
  quantity: number,
  usdtRate: number,
): Promise<{ providerCostInr: number; currency: ExtendedCurrency; remoteRate: number }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const cacheKey = `${cleanUrl}|${apiKey.slice(-8)}`;
  let services = smmServicesCache.get(cacheKey);
  if (!services || Date.now() - services.ts > 60_000) {
    const fresh = await fetchSmmPanelServices(cleanUrl, apiKey);
    services = { ts: Date.now(), services: fresh };
  }
  const remoteSvc = services.services.find((s) => s.service === serviceId);
  if (!remoteSvc || !Number.isFinite(remoteSvc.rate) || remoteSvc.rate <= 0) {
    throw new Error('This service is temporarily unavailable. Please try again later.');
  }
  const currency = await resolveSmmPanelCurrency(cleanUrl, apiKey);
  const costPer1000Inr = convertCurrencyToInr(remoteSvc.rate, currency, usdtRate);
  const providerCostInr = Number(((quantity / 1000) * costPer1000Inr).toFixed(2));
  return { providerCostInr, currency, remoteRate: remoteSvc.rate };
}

export async function placeSmmPanelOrder(
  baseUrl: string,
  apiKey: string,
  serviceId: number,
  link: string,
  quantity: number,
): Promise<{ orderId: string }> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const body = new URLSearchParams({
    key: apiKey,
    action: 'add',
    service: String(serviceId),
    link,
    quantity: String(quantity),
  });
  const res = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(15000),
  });
  const data = (await res.json().catch(() => ({}))) as { order?: number | string; error?: string };
  if (!res.ok || data.error || !data.order) {
    throw new Error(data.error || `Order error (HTTP ${res.status})`);
  }
  return { orderId: String(data.order) };
}
