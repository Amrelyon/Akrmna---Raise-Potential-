import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  Search,
  Send,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
  ArrowLeft,
  Plus,
  Eye,
} from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext';
import { resolveDisplayImageUrl } from './MediaBlock';
import { ASSETS } from '../data/seedData';

interface ThreadSummary {
  otherUid: string;
  otherName: string;
  otherUin: string;
  otherAvatar?: string;
  lastMessage: string;
  lastCreatedAt: string;
  unreadCount: number;
  isMuted: boolean;
}

export const PrivateChatDrawer: React.FC = () => {
  const {
    privateChatOpen,
    closePrivateChat,
    activePrivateChatUid,
    openPrivateChat,
    privateMessages,
    mutedChatUids,
    toggleMuteChatUser,
    sendPrivateMessage,
    markPrivateThreadRead,
    currentUser,
    users,
    openProfileModal,
  } = useAkrmna();

  const [selectedUid, setSelectedUid] = useState<string | null>(activePrivateChatUid);
  const [showDirectory, setShowDirectory] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [revealMuted, setRevealMuted] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (privateChatOpen && activePrivateChatUid) {
      setSelectedUid(activePrivateChatUid);
      setShowDirectory(false);
      void markPrivateThreadRead(activePrivateChatUid);
    }
  }, [privateChatOpen, activePrivateChatUid, markPrivateThreadRead]);

  const threads = useMemo<ThreadSummary[]>(() => {
    const myUid = currentUser.uid;
    const map = new Map<string, ThreadSummary>();
    privateMessages.forEach((m) => {
      if (!m.participants.includes(myUid)) return;
      const otherUid = m.senderUid === myUid ? m.receiverUid : m.senderUid;
      const matchedUser = users.find((u) => u.uid === otherUid);
      const isMuted = mutedChatUids.includes(otherUid);
      const existing = map.get(otherUid);
      const isUnread = m.receiverUid === myUid && !m.readByReceiver && !isMuted;
      if (!existing) {
        map.set(otherUid, {
          otherUid,
          otherName: matchedUser?.displayName || (m.senderUid === myUid ? m.receiverName : m.senderName),
          otherUin: matchedUser?.uin || (m.senderUid === myUid ? m.receiverUin : m.senderUin),
          otherAvatar: matchedUser?.avatarUrl,
          lastMessage: m.text,
          lastCreatedAt: m.createdAt,
          unreadCount: isUnread ? 1 : 0,
          isMuted,
        });
      } else {
        if ((m.createdAt || '') >= (existing.lastCreatedAt || '')) {
          existing.lastMessage = m.text;
          existing.lastCreatedAt = m.createdAt;
        }
        if (isUnread) existing.unreadCount += 1;
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      (b.lastCreatedAt || '').localeCompare(a.lastCreatedAt || '')
    );
  }, [currentUser.uid, mutedChatUids, privateMessages, users]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users
      .filter((u) => u.uid !== currentUser.uid && u.uid !== 'guest')
      .filter((u) => {
        if (!q) return true;
        return `${u.displayName} ${u.uin} ${u.city} ${u.country}`.toLowerCase().includes(q);
      })
      .slice(0, 60);
  }, [currentUser.uid, searchQuery, users]);

  const activeThreadMessages = useMemo(() => {
    if (!selectedUid) return [];
    const pair = [currentUser.uid, selectedUid].sort();
    const tid = `${pair[0]}__${pair[1]}`;
    return privateMessages
      .filter((m) => m.threadId === tid)
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  }, [currentUser.uid, privateMessages, selectedUid]);

  const activeOtherUser = useMemo(() => {
    if (!selectedUid) return null;
    const fromDir = users.find((u) => u.uid === selectedUid);
    if (fromDir) {
      return {
        uid: fromDir.uid,
        name: fromDir.displayName,
        uin: fromDir.uin,
        avatar: fromDir.avatarUrl,
      };
    }
    const fromThread = threads.find((t) => t.otherUid === selectedUid);
    return fromThread
      ? {
          uid: fromThread.otherUid,
          name: fromThread.otherName,
          uin: fromThread.otherUin,
          avatar: fromThread.otherAvatar,
        }
      : { uid: selectedUid, name: 'Akrmna Member', uin: 'USER', avatar: undefined };
  }, [selectedUid, threads, users]);

  const activeIsMuted = Boolean(selectedUid && mutedChatUids.includes(selectedUid));

  useEffect(() => {
    if (privateChatOpen && selectedUid) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeThreadMessages.length, privateChatOpen, selectedUid]);

  if (!privateChatOpen) return null;

  const handleSelectThread = (uid: string) => {
    setSelectedUid(uid);
    setShowDirectory(false);
    openPrivateChat(uid);
    void markPrivateThreadRead(uid);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUid || !draft.trim() || sending) return;
    setSending(true);
    const ok = await sendPrivateMessage(selectedUid, draft);
    setSending(false);
    if (ok) {
      setDraft('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55"
      onClick={closePrivateChat}
      role="dialog"
      aria-label="Private Messages"
    >
      <div
        className="w-full max-w-3xl h-full ak-surface border-l border-[#C5A059] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--ak-border)] ak-gold-container flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageCircle className="w-5 h-5 text-[#96722D] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-cinzel font-bold text-base truncate">Private Messages</h2>
              <p className="text-[11px] opacity-80 truncate">
                Participant-only encrypted access · Mute or unmute anyone anytime
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDirectory((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#96722D]/60 bg-white/80 text-[#1A1610] hover:bg-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Chat
            </button>
            <button
              type="button"
              onClick={closePrivateChat}
              aria-label="Close private messages"
              className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left pane: Threads or Directory */}
          <div
            className={`${
              selectedUid && !showDirectory ? 'hidden md:flex' : 'flex'
            } flex-col w-full md:w-72 border-r border-[var(--ak-border)] min-h-0 shrink-0`}
          >
            <div className="p-2.5 border-b border-[var(--ak-border)] space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-55" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={showDirectory ? 'Search members by name or UIN...' : 'Filter open chats...'}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059]"
                />
              </div>
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setShowDirectory(false)}
                  className={`flex-1 py-1 rounded font-semibold cursor-pointer ${
                    !showDirectory ? 'ak-gold-btn' : 'border border-[var(--ak-border)] opacity-80'
                  }`}
                >
                  Open Chats ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowDirectory(true)}
                  className={`flex-1 py-1 rounded font-semibold cursor-pointer ${
                    showDirectory ? 'ak-gold-btn' : 'border border-[var(--ak-border)] opacity-80'
                  }`}
                >
                  Directory
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[var(--ak-border)]/60">
              {showDirectory ? (
                filteredDirectory.length === 0 ? (
                  <p className="p-4 text-xs ak-text-muted text-center">No matching members found.</p>
                ) : (
                  filteredDirectory.map((u) => {
                    const isMuted = mutedChatUids.includes(u.uid);
                    return (
                      <div
                        key={u.uid}
                        className="p-2.5 flex items-center justify-between gap-2 hover:bg-[#C5A059]/10"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectThread(u.uid)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <img
                            src={resolveDisplayImageUrl(u.avatarUrl) || ASSETS.certificateSeal}
                            alt={u.displayName}
                            className="w-8 h-8 rounded-full object-cover border border-[#C5A059]/60 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{u.displayName}</div>
                            <div className="text-[10px] ak-text-muted font-mono-num truncate">
                              {u.uin} · {u.city}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleMuteChatUser(u.uid, u.displayName)}
                          title={isMuted ? 'Unmute user' : 'Mute user'}
                          className={`p-1.5 rounded-lg border text-[10px] cursor-pointer shrink-0 ${
                            isMuted
                              ? 'border-amber-500/70 bg-amber-500/15 text-amber-700'
                              : 'border-[var(--ak-border)] opacity-70 hover:opacity-100'
                          }`}
                        >
                          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    );
                  })
                )
              ) : (
                threads
                  .filter((t) => {
                    const q = searchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return `${t.otherName} ${t.otherUin} ${t.lastMessage}`.toLowerCase().includes(q);
                  })
                  .map((t) => (
                    <div
                      key={t.otherUid}
                      className={`p-2.5 flex items-center justify-between gap-2 transition ${
                        selectedUid === t.otherUid ? 'bg-[#C5A059]/20' : 'hover:bg-[#C5A059]/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectThread(t.otherUid)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <img
                          src={resolveDisplayImageUrl(t.otherAvatar) || ASSETS.certificateSeal}
                          alt={t.otherName}
                          className="w-9 h-9 rounded-full object-cover border border-[#C5A059]/60 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{t.otherName}</span>
                            {t.unreadCount > 0 && !t.isMuted && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold font-mono-num shrink-0">
                                {t.unreadCount}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] ak-text-muted truncate">
                            {t.isMuted ? 'Muted conversation' : t.lastMessage}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleMuteChatUser(t.otherUid, t.otherName)}
                        title={t.isMuted ? 'Unmute user' : 'Mute user'}
                        className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                          t.isMuted
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-700'
                            : 'border-[var(--ak-border)] opacity-60 hover:opacity-100'
                        }`}
                      >
                        {t.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))
              )}
              {!showDirectory && threads.length === 0 && (
                <div className="p-5 text-center space-y-2">
                  <p className="text-xs ak-text-muted">No open private conversations yet.</p>
                  <button
                    type="button"
                    onClick={() => setShowDirectory(true)}
                    className="ak-gold-btn px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    Message a Member
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right pane: Active conversation */}
          <div className={`${selectedUid ? 'flex' : 'hidden md:flex'} flex-col flex-1 min-w-0 min-h-0`}>
            {!selectedUid || !activeOtherUser ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
                <MessageCircle className="w-10 h-10 text-[#C5A059] opacity-60" />
                <p className="font-semibold text-sm">Select an open chat or pick any member</p>
                <p className="text-xs ak-text-muted max-w-sm">
                  You can message anyone directly from their profile card or from the Directory tab, and mute or unmute users whenever you choose.
                </p>
              </div>
            ) : (
              <>
                <div className="px-3 py-2.5 border-b border-[var(--ak-border)] flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedUid(null)}
                      className="md:hidden p-1 rounded hover:bg-[#C5A059]/20 cursor-pointer"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <img
                      src={resolveDisplayImageUrl(activeOtherUser.avatar) || ASSETS.certificateSeal}
                      alt={activeOtherUser.name}
                      className="w-8 h-8 rounded-full object-cover border border-[#C5A059] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate flex items-center gap-1.5">
                        <span>{activeOtherUser.name}</span>
                        {activeIsMuted && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 text-[10px] font-semibold">
                            Muted
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] ak-text-muted font-mono-num">{activeOtherUser.uin}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleMuteChatUser(activeOtherUser.uid, activeOtherUser.name)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                        activeIsMuted
                          ? 'border-amber-500/70 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25'
                          : 'border-[var(--ak-border)] hover:border-[#C5A059]'
                      }`}
                    >
                      {activeIsMuted ? (
                        <><Volume2 className="w-3.5 h-3.5" /> Unmute</>
                      ) : (
                        <><VolumeX className="w-3.5 h-3.5" /> Mute</>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closePrivateChat();
                        openProfileModal(activeOtherUser.uid);
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--ak-border)] hover:border-[#C5A059] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserIcon className="w-3.5 h-3.5" /> Profile
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
                  {activeThreadMessages.length === 0 ? (
                    <p className="text-xs ak-text-muted text-center py-8">
                      Start your private conversation with {activeOtherUser.name}.
                    </p>
                  ) : (
                    activeThreadMessages.map((m) => {
                      const isMine = m.senderUid === currentUser.uid;
                      const isHiddenByMute = !isMine && activeIsMuted && !revealMuted[m.id];
                      return (
                        <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] rounded-xl px-3 py-2 text-xs border space-y-1 ${
                              isMine
                                ? 'ak-gold-container border-[#C5A059]'
                                : 'border-[var(--ak-border)] bg-transparent'
                            }`}
                          >
                            {isHiddenByMute ? (
                              <button
                                type="button"
                                onClick={() => setRevealMuted((p) => ({ ...p, [m.id]: true }))}
                                className="inline-flex items-center gap-1 text-[11px] italic ak-text-muted hover:opacity-100 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> Message hidden (user muted) — click to view
                              </button>
                            ) : (
                              <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>
                            )}
                            <div className="text-[10px] opacity-60 font-mono-num">
                              {new Date(m.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="p-3 border-t border-[var(--ak-border)] flex items-end gap-2 shrink-0"
                >
                  <textarea
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend(e);
                      }
                    }}
                    placeholder={`Message ${activeOtherUser.name}...`}
                    className="flex-1 px-3 py-2 rounded-lg border border-[var(--ak-border)] bg-transparent text-xs focus:outline-none focus:border-[#C5A059] resize-none max-h-28"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="ak-gold-btn px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
