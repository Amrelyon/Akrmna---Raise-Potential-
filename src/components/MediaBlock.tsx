import React from 'react';
import { ExternalLink, FileText, Video, Image as ImageIcon } from 'lucide-react';
import type { MediaAttachment } from '../types/akrmna';

export function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function resolveVideoEmbed(url: string): { kind: 'iframe' | 'video'; src: string } | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch' && u.searchParams.get('v')) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${u.searchParams.get('v')}` };
      }
      if (u.pathname.startsWith('/shorts/') || u.pathname.startsWith('/embed/')) {
        const id = u.pathname.split('/')[2];
        if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
      }
    }
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` };
    }
    if (host === 'vimeo.com') {
      const id = u.pathname.slice(1).split('/')[0];
      if (id && /^\d+$/.test(id)) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
    }
    if (/\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(u.pathname)) {
      return { kind: 'video', src: url };
    }
    return { kind: 'iframe', src: url };
  } catch {
    return null;
  }
}

export const MediaBlock: React.FC<{ media?: MediaAttachment; compact?: boolean }> = ({ media, compact }) => {
  if (!media) return null;
  const safeVideo = sanitizeHttpUrl(media.videoUrl);
  const safeImage = sanitizeHttpUrl(media.imageUrl);
  const safeDoc = sanitizeHttpUrl(media.documentUrl);
  const safeLink = sanitizeHttpUrl(media.linkUrl);

  const hasAny = media.text || safeImage || safeVideo || safeDoc || safeLink;
  if (!hasAny) return null;

  const videoEmbed = safeVideo ? resolveVideoEmbed(safeVideo) : null;

  return (
    <div className={`space-y-2 mt-2 ${compact ? 'text-xs' : 'text-sm'}`}>
      {media.text && <p className="leading-relaxed opacity-90 whitespace-pre-wrap">{media.text}</p>}

      {videoEmbed && (
        <div className="rounded-xl overflow-hidden border border-[#C5A059]/40 bg-black max-w-lg aspect-video">
          {videoEmbed.kind === 'video' ? (
            <video src={videoEmbed.src} controls className="w-full h-full object-contain" />
          ) : (
            <iframe
              src={videoEmbed.src}
              title="Linked Video Frame"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation"
              className="w-full h-full border-0"
            />
          )}
        </div>
      )}

      {safeImage && (
        <div className="rounded-xl overflow-hidden border border-[#C5A059]/40 max-w-md bg-black/5">
          <a href={safeImage} target="_blank" rel="noopener noreferrer" title="Open linked image">
            <img
              src={safeImage}
              alt="Linked attachment preview"
              referrerPolicy="no-referrer"
              className="w-full max-h-56 object-cover"
            />
          </a>
        </div>
      )}

      {(safeVideo || safeImage || safeDoc || safeLink) && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {safeVideo && (
            <a
              href={safeVideo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <Video className="w-3.5 h-3.5 text-[#C5A059]" /> Video Link
            </a>
          )}
          {safeImage && (
            <a
              href={safeImage}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#C5A059]" /> Image Link
            </a>
          )}
          {safeDoc && (
            <a
              href={safeDoc}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <FileText className="w-3.5 h-3.5 text-[#C5A059]" /> Document Link
            </a>
          )}
          {safeLink && (
            <a
              href={safeLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline hover:opacity-80"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#C5A059]" /> Web Link
            </a>
          )}
        </div>
      )}
    </div>
  );
};

interface MediaAttachmentFieldsProps {
  value: MediaAttachment;
  onChange: (next: MediaAttachment) => void;
  includeText?: boolean;
  textPlaceholder?: string;
  compact?: boolean;
}

export const MediaAttachmentFields: React.FC<MediaAttachmentFieldsProps> = ({
  value,
  onChange,
  includeText = false,
  textPlaceholder = 'Participation text / details...',
  compact = false,
}) => {
  const inputCls = compact
    ? 'w-full px-2.5 py-1.5 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs'
    : 'w-full px-3 py-2 rounded-lg bg-white text-[#1A1610] border border-[#C5A059] text-xs';

  return (
    <div className="space-y-2">
      {includeText && (
        <textarea
          rows={compact ? 2 : 3}
          value={value.text || ''}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
          placeholder={textPlaceholder}
          className={inputCls}
        />
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <input
          type="url"
          value={value.videoUrl || ''}
          onChange={(e) => onChange({ ...value, videoUrl: e.target.value })}
          placeholder="Video URL (shows video frame)"
          className={inputCls}
        />
        <input
          type="url"
          value={value.imageUrl || ''}
          onChange={(e) => onChange({ ...value, imageUrl: e.target.value })}
          placeholder="Image URL (shows linked image)"
          className={inputCls}
        />
        <input
          type="url"
          value={value.documentUrl || ''}
          onChange={(e) => onChange({ ...value, documentUrl: e.target.value })}
          placeholder="Document URL"
          className={inputCls}
        />
        <input
          type="url"
          value={value.linkUrl || ''}
          onChange={(e) => onChange({ ...value, linkUrl: e.target.value })}
          placeholder="Web Link URL"
          className={inputCls}
        />
      </div>
    </div>
  );
};
