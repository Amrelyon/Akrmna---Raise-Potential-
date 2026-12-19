import React, { useState } from 'react';
import { Eye, EyeOff, Megaphone, Pencil, Plus, Trash2, ExternalLink } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { sanitizeHttpUrl } from './MediaBlock';
import type { PlatformAnnouncement } from '../types/akrmna';

export const AdminAnnouncementsPanel: React.FC = () => {
  const {
    currentUser,
    isAdminUser,
    announcements,
    setAnnouncements,
    syncRecordToFirestore,
    deleteRecordFromFirestore,
    showToast,
  } = useAkrmna();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [buttonLabel, setButtonLabel] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  if (!isAdminUser) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setButtonLabel('');
    setButtonUrl('');
    setIsActive(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle || !cleanMessage) {
      showToast('Enter both an announcement title and message.', 'error');
      return;
    }
    const rawUrl = buttonUrl.trim();
    const safeUrl = rawUrl ? sanitizeHttpUrl(rawUrl) : undefined;
    if (rawUrl && !safeUrl) {
      showToast('Button link must be a valid http:// or https:// URL.', 'error');
      return;
    }
    const nowIso = new Date().toISOString();
    if (editingId) {
      const existing = announcements.find((a) => a.id === editingId);
      if (!existing) return;
      const updated: PlatformAnnouncement = {
        ...existing,
        title: cleanTitle.slice(0, 140),
        message: cleanMessage.slice(0, 600),
        buttonLabel: buttonLabel.trim().slice(0, 48) || undefined,
        buttonUrl: safeUrl,
        isActive,
        updatedAt: nowIso,
      };
      setAnnouncements((prev) => prev.map((a) => (a.id === editingId ? updated : a)));
      await syncRecordToFirestore('platform_announcement', updated.id, updated.title, updated, false, currentUser.uid);
      showToast('Announcement updated and republished.', 'success');
    } else {
      const item: PlatformAnnouncement = {
        id: `ann-${Date.now()}`,
        title: cleanTitle.slice(0, 140),
        message: cleanMessage.slice(0, 600),
        buttonLabel: buttonLabel.trim().slice(0, 48) || undefined,
        buttonUrl: safeUrl,
        isActive,
        createdByUid: currentUser.uid,
        createdByName: currentUser.displayName,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setAnnouncements((prev) => [item, ...prev]);
      await syncRecordToFirestore('platform_announcement', item.id, item.title, item, false, currentUser.uid);
      showToast(isActive ? 'Announcement published live.' : 'Announcement saved as hidden.', 'success');
    }
    resetForm();
  };

  const handleToggleActive = async (item: PlatformAnnouncement) => {
    const updated: PlatformAnnouncement = {
      ...item,
      isActive: !item.isActive,
      updatedAt: new Date().toISOString(),
    };
    setAnnouncements((prev) => prev.map((a) => (a.id === item.id ? updated : a)));
    await syncRecordToFirestore('platform_announcement', updated.id, updated.title, updated, false, currentUser.uid);
    showToast(updated.isActive ? 'Announcement is now visible.' : 'Announcement hidden.', 'info');
  };

  const handleDelete = async (id: string) => {
    setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    await deleteRecordFromFirestore('platform_records', id);
    if (editingId === id) resetForm();
    showToast('Announcement deleted.', 'info');
  };

  const startEdit = (item: PlatformAnnouncement) => {
    setEditingId(item.id);
    setTitle(item.title);
    setMessage(item.message);
    setButtonLabel(item.buttonLabel || '');
    setButtonUrl(item.buttonUrl || '');
    setIsActive(item.isActive);
  };

  return (
    <div className="ak-surface border border-[#C5A059] rounded-2xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-[#C5A059]" />
          <div>
            <h2 className="font-cinzel font-bold text-lg">Platform Announcements</h2>
            <p className="text-xs ak-text-muted">
              Publish site-wide notices with an optional link button. Hide, show, edit, or delete anytime. Users can close them.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="p-4 rounded-xl border border-[var(--ak-border)] space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Scheduled Maintenance or New Feature"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
              required
            />
          </label>
          <label className="text-xs space-y-1 flex items-end pb-1 gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-[#C5A059]"
            />
            <span className="font-semibold">Show immediately on platform</span>
          </label>
        </div>

        <label className="text-xs space-y-1 block">
          <span className="font-semibold">Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder="Write the announcement details shown to all users..."
            className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            required
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Optional Button Label</span>
            <input
              type="text"
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              placeholder="e.g., Learn More"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
          <label className="text-xs space-y-1 block">
            <span className="font-semibold">Optional Button URL (https://)</span>
            <input
              type="url"
              value={buttonUrl}
              onChange={(e) => setButtonUrl(e.target.value)}
              placeholder="https://akrmna.com/details"
              className="w-full px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg ak-gold-btn text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {editingId ? 'Save Changes' : 'Publish Announcement'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-2 rounded-lg border border-[var(--ak-border)] text-xs font-semibold cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <div className="space-y-2.5">
        {announcements.length === 0 ? (
          <p className="text-xs ak-text-muted text-center py-4">No announcements created yet.</p>
        ) : (
          announcements.map((a) => {
            const safeUrl = sanitizeHttpUrl(a.buttonUrl);
            return (
              <div
                key={a.id}
                className={`p-3.5 rounded-xl border space-y-2 ${
                  a.isActive ? 'border-[#C5A059] bg-[#C5A059]/5' : 'border-[var(--ak-border)] opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{a.title}</span>
                      <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${a.isActive ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-gray-500/15 ak-text-muted'}`}>
                        {a.isActive ? 'Visible' : 'Hidden'}
                      </span>
                    </div>
                    <p className="text-xs ak-text-muted break-words">{a.message}</p>
                    {safeUrl && a.buttonLabel && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B89246] hover:underline pt-1"
                      >
                        {a.buttonLabel} <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <div className="text-[10px] ak-text-muted pt-0.5">
                      Updated {new Date(a.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(a)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      {a.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {a.isActive ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(a)}
                      title="Edit"
                      className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-[#C5A059] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(a.id)}
                      title="Delete"
                      className="p-1.5 rounded-lg border border-[var(--ak-border)] hover:border-red-500 text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
