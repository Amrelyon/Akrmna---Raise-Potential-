import type { CommunityFeeMode } from '../types/akrmna';
import { getAppBaseUrl, sanitizeSafeToken } from './akrmnaPayLinks';

/** Strips protocol, path, query, hash, port, and trailing dots, returning a lowercase hostname. */
export function normalizeDomain(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let value = raw.trim().toLowerCase();
  if (!value) return '';

  // Remove wildcard prefix if a user pastes "*.example.com"
  value = value.replace(/^\*\./, '');

  // If it looks like a URL or starts with protocol, parse safely
  if (/^https?:\/\//.test(value)) {
    try {
      const parsed = new URL(value);
      value = parsed.hostname.toLowerCase();
    } catch {
      return '';
    }
  } else {
    // Strip path/query/hash and port
    value = value.split('/')[0].split('?')[0].split('#')[0];
    value = value.split(':')[0];
  }

  // Remove trailing dots
  value = value.replace(/\.+$/, '').trim();
  return value;
}

/** Validates standard domain names (plus localhost for local testing). */
export function isValidDomainHostname(raw?: string | null): boolean {
  const host = normalizeDomain(raw);
  if (!host) return false;
  if (host === 'localhost') return true;
  if (host.length > 253) return false;
  const labels = host.split('.');
  if (labels.length < 2) return false;
  return labels.every((label) => {
    if (!label || label.length > 63) return false;
    return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label);
  });
}

/**
 * Returns true ONLY if targetDomain is an exact match for platformDomain
 * OR a genuine subdomain of platformDomain (e.g. "shop.example.com" for "example.com").
 * Blocks suffix spoofing like "evil-example.com".
 */
export function isDomainAllowedForPlatform(
  targetRaw?: string | null,
  platformRaw?: string | null
): boolean {
  const target = normalizeDomain(targetRaw);
  const platform = normalizeDomain(platformRaw);
  if (!target || !platform) return false;
  if (!isValidDomainHostname(target) || !isValidDomainHostname(platform)) return false;
  return target === platform || target.endsWith(`.${platform}`);
}

/** Extracts normalized hostname from a full origin/URL string. */
export function extractHostnameFromUrl(urlOrOrigin?: string | null): string {
  if (!urlOrOrigin || typeof urlOrOrigin !== 'string') return '';
  try {
    const parsed = new URL(urlOrOrigin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return normalizeDomain(parsed.hostname);
  } catch {
    return normalizeDomain(urlOrOrigin);
  }
}

export interface OriginCheckResult {
  allowed: boolean;
  detectedHost: string;
  isEmbedded: boolean;
  isAkrmnaHost: boolean;
  reason?: string;
}

/**
 * Checks whether the caller origin (from iframe `origin` query param or `document.referrer`)
 * is authorized for a community payment link/generator locked to `allowedDomain` and/or `platformDomain`.
 * Always permits direct same-origin Akrmna app usage so users can open/preview/pay links on Akrmna directly.
 */
export function isOriginAllowedForDomain(params: {
  parentOrigin?: string | null;
  referrer?: string | null;
  allowedDomain?: string | null;
  platformDomain?: string | null;
}): OriginCheckResult {
  const normalizedAllowed = normalizeDomain(params.allowedDomain);
  const normalizedPlatform = normalizeDomain(params.platformDomain);
  const currentHost =
    typeof window !== 'undefined' ? normalizeDomain(window.location.hostname) : '';
  const isIframe =
    typeof window !== 'undefined' ? window.parent !== window : false;

  const detectedHost =
    extractHostnameFromUrl(params.parentOrigin) ||
    extractHostnameFromUrl(params.referrer) ||
    '';

  const isEmbedded = Boolean(detectedHost && currentHost && detectedHost !== currentHost) || isIframe;

  // No domain restriction configured on either the invoice or PID
  if (!normalizedAllowed && !normalizedPlatform) {
    return {
      allowed: true,
      detectedHost: detectedHost || currentHost,
      isEmbedded,
      isAkrmnaHost: Boolean(detectedHost && detectedHost === currentHost),
    };
  }

  // Direct open on Akrmna itself (not embedded inside an external site)
  if (!isEmbedded) {
    return {
      allowed: true,
      detectedHost: currentHost,
      isEmbedded: false,
      isAkrmnaHost: true,
    };
  }

  // If embedded inside an iframe, we must verify the embedding origin
  if (!detectedHost) {
    return {
      allowed: false,
      detectedHost: '',
      isEmbedded: true,
      isAkrmnaHost: false,
      reason: `This community link is locked to ${normalizedAllowed || normalizedPlatform}. External or unverified embedding origins are blocked.`,
    };
  }

  // Allow Akrmna's own origin (e.g., previewing inside AI Studio / Akrmna itself)
  if (detectedHost === currentHost) {
    return {
      allowed: true,
      detectedHost,
      isEmbedded: true,
      isAkrmnaHost: true,
    };
  }

  if (normalizedPlatform && !isDomainAllowedForPlatform(detectedHost, normalizedPlatform)) {
    return {
      allowed: false,
      detectedHost,
      isEmbedded: true,
      isAkrmnaHost: false,
      reason: `Domain "${detectedHost}" is NOT authorized. Only "${normalizedPlatform}" or its subdomains (*.${normalizedPlatform}) can use this PID community payment link.`,
    };
  }

  if (normalizedAllowed && !isDomainAllowedForPlatform(detectedHost, normalizedAllowed)) {
    return {
      allowed: false,
      detectedHost,
      isEmbedded: true,
      isAkrmnaHost: false,
      reason: `Invoice domain mismatch: "${detectedHost}" is not allowed for this payment link (locked to "${normalizedAllowed}" or its subdomains).`,
    };
  }

  return {
    allowed: true,
    detectedHost,
    isEmbedded: true,
    isAkrmnaHost: false,
  };
}

/** Computes the main user's PID community fee cut and the net amount routed directly to the member UIN. */
export function computeCommunityFee(
  grossAmountKaram: number,
  feeMode?: CommunityFeeMode,
  feeValue?: number
): { feeKaram: number; netToMemberKaram: number; clamped: boolean } {
  const gross = Number.isFinite(grossAmountKaram) && grossAmountKaram > 0
    ? Number(grossAmountKaram.toFixed(2))
    : 0;
  if (gross <= 0 || !feeMode || feeMode === 'none') {
    return { feeKaram: 0, netToMemberKaram: gross, clamped: false };
  }
  const val = Number.isFinite(Number(feeValue)) && Number(feeValue) > 0 ? Number(feeValue) : 0;
  if (val <= 0) {
    return { feeKaram: 0, netToMemberKaram: gross, clamped: false };
  }

  let rawFee = 0;
  if (feeMode === 'percentage') {
    const pct = Math.min(99, val);
    rawFee = (gross * pct) / 100;
  } else {
    rawFee = val;
  }

  // Always preserve at least 0.01 K net to the community member when gross >= 0.02 K
  const maxFee = gross >= 0.02 ? Number((gross - 0.01).toFixed(2)) : 0;
  const clamped = rawFee > maxFee;
  const feeKaram = Number(Math.max(0, Math.min(maxFee, rawFee)).toFixed(2));
  const netToMemberKaram = Number(Math.max(0, gross - feeKaram).toFixed(2));

  return { feeKaram, netToMemberKaram, clamped };
}

export function formatCommunityFeeLabel(mode?: CommunityFeeMode, value?: number): string {
  if (!mode || mode === 'none' || !value || value <= 0) return 'No PID Fee (0%)';
  if (mode === 'percentage') return `${Number(value.toFixed(2))}% PID Fee`;
  return `${Number(value.toFixed(2))} K Fixed PID Fee`;
}

/** Builds a standalone URL for embedding or opening the Community Link Generator for a PID. */
export function buildCommunityLinkGeneratorUrl(params: {
  pid: string;
  baseUrl?: string;
  allowedDomain?: string;
  origin?: string;
}): string {
  const base = params.baseUrl || getAppBaseUrl();
  const qs = new URLSearchParams();
  qs.set('communityLinkGen', '1');
  const safePid = sanitizeSafeToken(params.pid, 64);
  if (safePid) qs.set('pid', safePid);
  const normDomain = normalizeDomain(params.allowedDomain);
  if (normDomain) qs.set('domain', normDomain);
  if (params.origin) qs.set('origin', params.origin);
  return `${base}?${qs.toString()}`;
}

function escapeAttr(v: string): string {
  return v
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Generates a ready-to-paste iframe embed snippet for a PID owner's platform domain. */
export function buildCommunityLinkGenEmbedSnippet(params: {
  pid: string;
  platformName: string;
  platformDomain?: string;
  baseUrl?: string;
}): string {
  const base = params.baseUrl || getAppBaseUrl();
  const safePid = sanitizeSafeToken(params.pid, 64);
  const normDomain = normalizeDomain(params.platformDomain);
  const srcBase = `${base}?communityLinkGen=1&pid=${encodeURIComponent(safePid)}${
    normDomain ? `&domain=${encodeURIComponent(normDomain)}` : ''
  }`;
  return `<!-- Akrmna Pay Community Link Generator (${escapeAttr(params.platformName)} · PID: ${escapeAttr(safePid)}) -->
<!-- Allowed ONLY on ${escapeAttr(normDomain || 'your registered PID domain')} and its subdomains -->
<div id="akrmna-community-link-gen-${escapeAttr(safePid)}"></div>
<script>
(function () {
  var target = document.getElementById('akrmna-community-link-gen-${escapeAttr(safePid)}');
  if (!target) return;
  var frame = document.createElement('iframe');
  frame.src = '${srcBase}&origin=' + encodeURIComponent(window.location.origin);
  frame.title = 'Akrmna Pay Community Link Generator (${escapeAttr(safePid)})';
  frame.allow = 'clipboard-write; identity-credentials-get';
  frame.style.cssText = 'width:100%;max-width:680px;height:680px;border:1px solid #C5A059;border-radius:16px;background:#FAF7F0;';
  target.appendChild(frame);
})();
</script>`;
}
