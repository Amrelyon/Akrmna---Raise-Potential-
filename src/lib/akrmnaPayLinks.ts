import type { AkrmnaPayLink, AkrmnaPayLinkOptionType } from '../types/akrmna';

export interface AkrmnaPayOptionMeta {
  id: AkrmnaPayLinkOptionType;
  shortLabel: string;
  title: string;
  description: string;
  badgeColor: string;
}

export const AKRMNA_PAY_FIVE_OPTIONS: AkrmnaPayOptionMeta[] = [
  {
    id: 'Option1',
    shortLabel: 'Option 1',
    title: 'Single Owner Inventory (PID & PN)',
    description: 'Link locked to your UIN and Platform ID (PID) for selling your own products (PNs) with stock verification and automatic TID reference.',
    badgeColor: 'bg-amber-500/15 text-amber-800 border-amber-500/40',
  },
  {
    id: 'Option2',
    shortLabel: 'Option 2',
    title: 'Multi-Receiver UINs (PID Split)',
    description: 'Link locked to your issuer UIN and multi-receiver PID so buyers check out items across authorized receiving UINs in one payment.',
    badgeColor: 'bg-sky-500/15 text-sky-800 border-sky-500/40',
  },
  {
    id: 'Option3',
    shortLabel: 'Option 3',
    title: 'Recurring Subscriptions',
    description: 'Link locked to your UIN and subscription plan (Weekly, Monthly, or Yearly) with explicit subscriber authorization and billing TID.',
    badgeColor: 'bg-violet-500/15 text-violet-800 border-violet-500/40',
  },
  {
    id: 'Option4',
    shortLabel: 'Option 4',
    title: 'Direct P2P Transfer',
    description: 'Direct Karam payment link locked strictly to your receiving UIN with either a fixed amount or payer-entered amount and TID receipt.',
    badgeColor: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/40',
  },
  {
    id: 'Option5',
    shortLabel: 'Option 5',
    title: 'Community Service Order',
    description: 'Service order link locked to your UIN following Payment → Delivery → Confirmation before refund examination eligibility.',
    badgeColor: 'bg-rose-500/15 text-rose-800 border-rose-500/40',
  },
];

export const PAY_OPTION_META_BY_ID: Record<AkrmnaPayLinkOptionType, AkrmnaPayOptionMeta> = {
  Option1: AKRMNA_PAY_FIVE_OPTIONS[0],
  Option2: AKRMNA_PAY_FIVE_OPTIONS[1],
  Option3: AKRMNA_PAY_FIVE_OPTIONS[2],
  Option4: AKRMNA_PAY_FIVE_OPTIONS[3],
  Option5: AKRMNA_PAY_FIVE_OPTIONS[4],
};

export function isValidPayLinkOption(val: string | null | undefined): val is AkrmnaPayLinkOptionType {
  return typeof val === 'string' && /^Option[1-5]$/.test(val.trim());
}

export function sanitizeSafeToken(val: string | null | undefined, maxLen = 80): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, maxLen);
  return /^[a-zA-Z0-9_-]+$/.test(trimmed) ? trimmed : '';
}

export function sanitizeSafeUinList(val: string | null | undefined, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, maxLen);
  return /^[a-zA-Z0-9_, -]+$/.test(trimmed) ? trimmed : '';
}

export function getAppBaseUrl(): string {
  if (typeof window === 'undefined') return 'https://akrmna.org';
  return `${window.location.origin}${window.location.pathname}`;
}

export interface BuildPayLinkParams {
  optionType: AkrmnaPayLinkOptionType;
  issuerUin: string;
  receiverUin?: string;
  linkId?: string;
  pid?: string;
  pn?: string;
  subscriptionPlanId?: string;
  amountKaram?: number;
  reference?: string;
  domain?: string;
  baseUrl?: string;
}

export function buildAkrmnaPayLinkUrl(params: BuildPayLinkParams): string {
  const base = params.baseUrl || getAppBaseUrl();
  const qs = new URLSearchParams();
  qs.set('widgetCheckout', '1');
  qs.set('payLink', '1');
  qs.set('lockOption', '1');
  qs.set('optionType', params.optionType);
  const safeIssuer = sanitizeSafeToken(params.issuerUin, 64);
  const safeReceiver = sanitizeSafeUinList(params.receiverUin || params.issuerUin, 200);
  if (safeIssuer) qs.set('issuerUin', safeIssuer);
  if (safeReceiver) qs.set('receiverUin', safeReceiver);
  const safeLinkId = sanitizeSafeToken(params.linkId, 80);
  if (safeLinkId) qs.set('linkId', safeLinkId);
  const safePid = sanitizeSafeToken(params.pid, 64);
  if (safePid) qs.set('pid', safePid);
  const safePn = sanitizeSafeToken(params.pn, 64);
  if (safePn) qs.set('pn', safePn);
  const safePlanId = sanitizeSafeToken(params.subscriptionPlanId, 100);
  if (safePlanId) qs.set('subscriptionPlanId', safePlanId);
  if (typeof params.amountKaram === 'number' && Number.isFinite(params.amountKaram) && params.amountKaram > 0) {
    qs.set('amountKaram', String(Number(params.amountKaram.toFixed(2))));
  }
  if (params.reference && params.reference.trim()) {
    qs.set('reference', params.reference.trim().slice(0, 160));
  }
  if (params.domain && params.domain.trim()) {
    qs.set('domain', params.domain.trim().toLowerCase().slice(0, 180));
  }
  return `${base}?${qs.toString()}`;
}

export function buildPayLinkFromRecord(link: AkrmnaPayLink, baseUrl?: string): string {
  return buildAkrmnaPayLinkUrl({
    optionType: link.optionType,
    issuerUin: link.issuerUin,
    receiverUin: link.receiverUin || link.issuerUin,
    linkId: link.id,
    pid: link.pid,
    pn: link.pn,
    subscriptionPlanId: link.subscriptionPlanId,
    amountKaram: link.amountKaram,
    reference: link.reference,
    domain: link.allowedDomain || link.platformDomain,
    baseUrl,
  });
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildPayLinkWidgetSnippet(link: AkrmnaPayLink): string {
  const url = buildPayLinkFromRecord(link);
  const meta = PAY_OPTION_META_BY_ID[link.optionType];
  const label = `Pay with Akrmna (${meta.shortLabel} · ${link.issuerUin})`;
  return `<a href="${escapeHtmlAttr(url)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:10px;background:#C5A059;color:#1A1610;font-weight:700;text-decoration:none;font-family:sans-serif;border:1px solid #96722D;">
  ${escapeHtmlAttr(label)}
</a>`;
}
