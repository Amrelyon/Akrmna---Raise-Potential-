import type { EditLogEntry, EditSnapshot, MediaAttachment, StepGuideItem } from '../types/akrmna';

/** Recursively removes undefined values so objects are safe to persist to Firestore. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function cleanMedia(media?: MediaAttachment): MediaAttachment {
  if (!media) return {};
  const cleaned: MediaAttachment = {};
  if (media.text?.trim()) cleaned.text = media.text.trim();
  if (media.videoUrl?.trim()) cleaned.videoUrl = media.videoUrl.trim();
  if (media.imageUrl?.trim()) cleaned.imageUrl = media.imageUrl.trim();
  if (media.documentUrl?.trim()) cleaned.documentUrl = media.documentUrl.trim();
  if (media.linkUrl?.trim()) cleaned.linkUrl = media.linkUrl.trim();
  return cleaned;
}

export function cleanSteps(steps?: StepGuideItem[]): StepGuideItem[] {
  if (!Array.isArray(steps)) return [];
  return steps.map((s, idx) => {
    const item: StepGuideItem = {
      id: s.id || `step_${Date.now()}_${idx}`,
      stepNumber: idx + 1,
      title: (s.title || `Step ${idx + 1}`).trim(),
    };
    if (s.text?.trim()) item.text = s.text.trim();
    if (s.videoUrl?.trim()) item.videoUrl = s.videoUrl.trim();
    if (s.imageUrl?.trim()) item.imageUrl = s.imageUrl.trim();
    if (s.documentUrl?.trim()) item.documentUrl = s.documentUrl.trim();
    if (s.linkUrl?.trim()) item.linkUrl = s.linkUrl.trim();
    if (s.youtubeTitle?.trim()) item.youtubeTitle = s.youtubeTitle.trim();
    if (s.measurement?.trim()) item.measurement = s.measurement.trim();
    if (s.tools?.trim()) item.tools = s.tools.trim();
    if (s.materials?.trim()) item.materials = s.materials.trim();
    if (s.warnings?.trim()) item.warnings = s.warnings.trim();
    if (typeof s.estimatedCost === 'number' && !Number.isNaN(s.estimatedCost)) {
      item.estimatedCost = s.estimatedCost;
    }
    if (typeof s.estimatedCostUsd === 'number' && !Number.isNaN(s.estimatedCostUsd)) {
      item.estimatedCostUsd = s.estimatedCostUsd;
    }
    if (Array.isArray(s.shoppingLinks) && s.shoppingLinks.length > 0) {
      item.shoppingLinks = s.shoppingLinks;
    }
    return stripUndefined(item);
  });
}

export function cleanMetadata(
  meta?: Record<string, string | number | boolean | undefined>
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      out[k] = v.trim();
    } else if (typeof v === 'number') {
      if (!Number.isNaN(v)) out[k] = v;
    } else {
      out[k] = v;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function buildSnapshot(params: {
  title?: string;
  text?: string;
  media?: MediaAttachment;
  steps?: StepGuideItem[];
  metadata?: Record<string, string | number | boolean | undefined>;
}): EditSnapshot {
  const snapshot: EditSnapshot = {};
  if (params.title !== undefined) snapshot.title = params.title;
  const cleanedMedia = cleanMedia(params.media);
  const resolvedText = params.text !== undefined ? params.text : cleanedMedia.text;
  if (resolvedText !== undefined) snapshot.text = resolvedText;
  if (Object.keys(cleanedMedia).length > 0) snapshot.media = cleanedMedia;
  if (params.steps !== undefined) snapshot.steps = cleanSteps(params.steps);
  const cleanedMeta = cleanMetadata(params.metadata);
  if (cleanedMeta) snapshot.metadata = cleanedMeta;
  return stripUndefined(snapshot);
}

export function computeChangedFields(prev: EditSnapshot, next?: EditSnapshot): string[] {
  if (!next) return [];
  const changes: string[] = [];

  if ((prev.title || '') !== (next.title || '')) {
    changes.push('Title');
  }

  const prevText = prev.text ?? prev.media?.text ?? '';
  const nextText = next.text ?? next.media?.text ?? '';
  if (prevText !== nextText) {
    changes.push('Description');
  }

  if ((prev.media?.videoUrl || '') !== (next.media?.videoUrl || '')) {
    changes.push('Video');
  }
  if ((prev.media?.imageUrl || '') !== (next.media?.imageUrl || '')) {
    changes.push('Image');
  }
  if ((prev.media?.documentUrl || '') !== (next.media?.documentUrl || '')) {
    changes.push('Document');
  }
  if ((prev.media?.linkUrl || '') !== (next.media?.linkUrl || '')) {
    changes.push('Link');
  }

  if (prev.steps !== undefined || next.steps !== undefined) {
    const pSteps = prev.steps || [];
    const nSteps = next.steps || [];
    if (pSteps.length !== nSteps.length) {
      changes.push(`Steps (${pSteps.length} → ${nSteps.length})`);
    } else if (JSON.stringify(pSteps) !== JSON.stringify(nSteps)) {
      changes.push('Steps');
    }
  }

  const allMetaKeys = new Set([
    ...Object.keys(prev.metadata || {}),
    ...Object.keys(next.metadata || {}),
  ]);
  for (const key of allMetaKeys) {
    const pVal = prev.metadata?.[key];
    const nVal = next.metadata?.[key];
    if (String(pVal ?? '') !== String(nVal ?? '')) {
      changes.push(key);
    }
  }

  return changes;
}

export function buildEditLogEntry(params: {
  editorName: string;
  editorUin?: string;
  summary?: string;
  previousSnapshot: EditSnapshot;
  nextSnapshot?: EditSnapshot;
}): EditLogEntry {
  const prevSnap = stripUndefined(params.previousSnapshot);
  const changedFields = computeChangedFields(prevSnap, params.nextSnapshot);
  const defaultSummary =
    changedFields.length > 0
      ? `Updated ${changedFields.join(', ')}`
      : 'Updated content & attachments';

  const entry: EditLogEntry = {
    editedAt: new Date().toISOString(),
    editorName: params.editorName || 'Member',
    summary: params.summary?.trim() || defaultSummary,
    previousSnapshot: prevSnap,
  };

  if (params.editorUin) entry.editorUin = params.editorUin;
  const prevText = prevSnap.text ?? prevSnap.media?.text;
  if (prevText) entry.previousText = prevText;
  if (changedFields.length > 0) entry.changedFields = changedFields;

  return stripUndefined(entry);
}

export function getSnapshotFallbackText(entry: EditLogEntry): string | undefined {
  return entry.previousSnapshot?.text ?? entry.previousSnapshot?.media?.text ?? entry.previousText;
}

/** Ensures a step array from a restored snapshot has valid sequential step numbers and IDs. */
export function normalizeRestoredSteps(steps?: StepGuideItem[]): StepGuideItem[] {
  return cleanSteps(steps);
}

/** Helper to turn a string or {label, url} array safely into comma text or links. */
export function formatMetadataLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^\w/, (c) => c.toUpperCase());
}
