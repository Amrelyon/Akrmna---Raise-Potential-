import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Wifi, WifiOff, AlertTriangle, RefreshCw, Users, Circle, Square, Download, Hand, Volume2, ShieldCheck } from 'lucide-react';
import { db } from '../lib/firebase';
import { useAkrmna } from '../context/AkrmnaContext';
import type { RoomRaisedHand, RoomRecording } from '../types/akrmna';

interface RemotePeer {
  peerId: string;
  userUid?: string;
  displayName: string;
  uin?: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isSpeaking?: boolean;
  handRaised?: boolean;
  stream: MediaStream | null;
  connectionState?: RTCPeerConnectionState;
}

interface RoomPeerPayload {
  roomId: string;
  peerId: string;
  userUid?: string;
  displayName: string;
  uin: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isSpeaking?: boolean;
  handRaised?: boolean;
  joinedAt: number;
  lastSeen: number;
}

interface RoomSignalPayload {
  roomId: string;
  fromPeerId: string;
  toPeerId: string;
  offer?: { type: RTCSdpType; sdp?: string };
  answer?: { type: RTCSdpType; sdp?: string };
  candidates?: Array<{
    candidate?: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
    usernameFragment?: string | null;
  }>;
  updatedAt: number;
}

interface LiveVideoRoomProps {
  roomId: string;
  roomTitle: string;
  userUid: string;
  displayName: string;
  uin?: string;
  fallbackAttendeeCount: number;
  allowRecording?: boolean;
  roomEndDate?: string;
  onRecordingSaved?: (recording: RoomRecording) => void;
  moderatedSpeakers?: boolean;
  isModerator?: boolean;
  allowedSpeakerUids?: string[];
  raisedHandUsers?: RoomRaisedHand[];
  onToggleHand?: (raised: boolean) => void;
  onGrantMic?: (targetUid: string, targetName: string) => void;
  onMuteSpeaker?: (targetUid: string, targetName: string) => void;
  onGrantMultipleSpeakers?: (targetUids: string[]) => void;
  onMuteAllSpeakers?: () => void;
  onToggleModeratedMode?: () => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

const PEER_STALE_MS = 65_000;
const HEARTBEAT_MS = 20_000;

function safeToken(raw: string, maxLen: number): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned || 'x';
}

const RemoteAudioKeepAlive: React.FC<{ stream: MediaStream | null }> = ({ stream }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (stream && stream.getAudioTracks().length > 0) {
      el.srcObject = stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream]);
  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
};

const RemoteVideoTile: React.FC<{ peer: RemotePeer; isSpeaking: boolean }> = ({ peer, isSpeaking }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasVideoTrack, setHasVideoTrack] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    const stream = peer.stream;
    if (!el) return;
    if (stream) {
      el.srcObject = stream;
      setHasVideoTrack(stream.getVideoTracks().length > 0);
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
      setHasVideoTrack(false);
    }
  }, [peer.stream, peer.videoEnabled]);

  const showVideo = Boolean(peer.stream && hasVideoTrack && peer.videoEnabled);

  return (
    <div
      className={`relative rounded-lg overflow-hidden bg-neutral-950 border aspect-video flex items-center justify-center transition-all ${
        isSpeaking
          ? 'border-emerald-400 ring-2 ring-emerald-400/60 shadow-lg shadow-emerald-500/20'
          : 'border-[#C5A059]/30'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`w-full h-full object-cover ${showVideo ? 'block' : 'hidden'}`}
      />
      {!showVideo && (
        <div className="flex flex-col items-center justify-center gap-1 text-white/80 p-2 text-center">
          <div className={`w-10 h-10 rounded-full bg-[#C5A059]/25 border flex items-center justify-center text-sm font-bold text-[#E6C77A] ${isSpeaking ? 'border-emerald-400 animate-pulse' : 'border-[#C5A059]/60'}`}>
            {peer.displayName.slice(0, 2).toUpperCase()}
          </div>
          <span className="text-[11px] truncate max-w-[140px]">{peer.displayName}</span>
          <span className="text-[10px] opacity-65">
            {peer.connectionState === 'connected'
              ? peer.videoEnabled
                ? 'Speaking (audio only)'
                : 'Camera off'
              : 'Connecting video…'}
          </span>
        </div>
      )}
      {isSpeaking && (
        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-bold inline-flex items-center gap-1">
          <Volume2 className="w-2.5 h-2.5" /> Speaking
        </span>
      )}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 text-[10px] text-white">
        <span className="px-1.5 py-0.5 rounded bg-black/70 truncate max-w-[140px]">
          {peer.displayName}
          {peer.uin ? ` · ${peer.uin}` : ''}
        </span>
        <span className="p-1 rounded bg-black/70 shrink-0">
          {peer.audioEnabled ? (
            <Mic className="w-3 h-3 text-emerald-400" />
          ) : (
            <MicOff className="w-3 h-3 text-rose-400" />
          )}
        </span>
      </div>
    </div>
  );
};

export const LiveVideoRoom: React.FC<LiveVideoRoomProps> = ({
  roomId,
  roomTitle,
  userUid,
  displayName,
  uin,
  fallbackAttendeeCount,
  allowRecording = false,
  roomEndDate,
  onRecordingSaved,
  moderatedSpeakers = true,
  isModerator = false,
  allowedSpeakerUids = [],
  raisedHandUsers = [],
  onToggleHand,
  onGrantMic,
  onMuteSpeaker,
  onGrantMultipleSpeakers,
  onMuteAllSpeakers,
  onToggleModeratedMode,
}) => {
  const { requireAuth, firebaseUser } = useAkrmna();

  const [status, setStatus] = useState<'idle' | 'requesting_media' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioOnly, setAudioOnly] = useState(false);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingRecording, setIsUploadingRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingNotice, setRecordingNotice] = useState('');
  const [lastLocalRecordingUrl, setLastLocalRecordingUrl] = useState<string | null>(null);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [remoteSpeakingIds, setRemoteSpeakingIds] = useState<Record<string, boolean>>({});
  const [selectedSpeakerUids, setSelectedSpeakerUids] = useState<string[]>([]);
  const [lastLocalRecordingName, setLastLocalRecordingName] = useState('session-recording.webm');

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const appliedCandidatesRef = useRef<Map<string, Set<string>>>(new Map());
  const outgoingMailboxRef = useRef<Map<string, RoomSignalPayload>>(new Map());
  const flushTimersRef = useRef<Map<string, number>>(new Map());
  const offerSentRef = useRef<Set<string>>(new Set());
  const answerSentRef = useRef<Set<string>>(new Set());
  const peerDocIdRef = useRef<string>('');
  const peerIdRef = useRef<string>('');
  const unsubsRef = useRef<Array<() => void>>([]);
  const heartbeatRef = useRef<number | null>(null);
  const audioEnabledRef = useRef(true);
  const videoEnabledRef = useRef(true);
  const joinedAtRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const activeUidRef = useRef<string>('');
  const activeRoomTokenRef = useRef<string>('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingStartedAtRef = useRef<number>(0);
  const recordingCleanupRef = useRef<(() => void) | null>(null);

  const localSpeakingRef = useRef(false);
  const lastSpeakingSyncRef = useRef(0);
  const prevCanSpeakRef = useRef<boolean>(!moderatedSpeakers || isModerator || allowedSpeakerUids.includes(userUid));
  const myHandRaised = raisedHandUsers.some((h) => h.uid === (firebaseUser?.uid || userUid));
  const myUidResolved = firebaseUser?.uid || userUid;
  const canSpeak = !moderatedSpeakers || isModerator || allowedSpeakerUids.includes(myUidResolved);

  const writePeerPresence = useCallback(
    async (overrides?: Partial<Pick<RoomPeerPayload, 'audioEnabled' | 'videoEnabled' | 'isSpeaking' | 'handRaised'>>) => {
      const uid = activeUidRef.current;
      const docId = peerDocIdRef.current;
      const peerId = peerIdRef.current;
      if (!uid || !docId || !peerId) return;
      const payload: RoomPeerPayload = {
        roomId,
        peerId,
        userUid: uid,
        displayName: (displayName || 'Member').slice(0, 60),
        uin: (uin || '').slice(0, 32),
        audioEnabled: overrides?.audioEnabled ?? audioEnabledRef.current,
        videoEnabled: overrides?.videoEnabled ?? videoEnabledRef.current,
        isSpeaking: overrides?.isSpeaking ?? localSpeakingRef.current,
        handRaised: overrides?.handRaised ?? myHandRaised,
        joinedAt: joinedAtRef.current || Date.now(),
        lastSeen: Date.now(),
      };
      try {
        await setDoc(doc(db, 'platform_records', docId), {
          id: docId,
          domain: 'room_rtc_peer',
          ownerUid: uid,
          title: `RTC Peer ${payload.displayName}`.slice(0, 120),
          payload,
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        if (mountedRef.current) {
          setErrorMsg('Could not publish your presence to the room. Check your connection and retry.');
        }
        console.warn('RTC presence write failed:', err);
      }
    },
    [displayName, myHandRaised, roomId, uin]
  );

  const flushOutgoingMailbox = useCallback(
    (toPeerId: string) => {
      const uid = activeUidRef.current;
      const fromPeerId = peerIdRef.current;
      const roomToken = activeRoomTokenRef.current;
      if (!uid || !fromPeerId || !roomToken) return;
      const mail = outgoingMailboxRef.current.get(toPeerId);
      if (!mail) return;
      const docId = `rtc-sig-${roomToken}-${safeToken(fromPeerId, 24)}-${safeToken(toPeerId, 24)}`;
      const cleanPayload: RoomSignalPayload = {
        roomId: mail.roomId,
        fromPeerId: mail.fromPeerId,
        toPeerId: mail.toPeerId,
        ...(mail.offer ? { offer: mail.offer } : {}),
        ...(mail.answer ? { answer: mail.answer } : {}),
        candidates: (mail.candidates || []).slice(-60),
        updatedAt: Date.now(),
      };
      void setDoc(doc(db, 'platform_records', docId), {
        id: docId,
        domain: 'room_rtc_signal',
        ownerUid: uid,
        title: `RTC Signal ${fromPeerId} -> ${toPeerId}`.slice(0, 120),
        payload: cleanPayload,
        updatedAt: new Date().toISOString(),
      }).catch((err) => {
        console.warn('RTC signal write failed:', err);
      });
    },
    []
  );

  const scheduleMailboxFlush = useCallback(
    (toPeerId: string, immediate = false) => {
      const existingTimer = flushTimersRef.current.get(toPeerId);
      if (existingTimer) {
        window.clearTimeout(existingTimer);
        flushTimersRef.current.delete(toPeerId);
      }
      if (immediate) {
        flushOutgoingMailbox(toPeerId);
        return;
      }
      const timer = window.setTimeout(() => {
        flushTimersRef.current.delete(toPeerId);
        flushOutgoingMailbox(toPeerId);
      }, 120);
      flushTimersRef.current.set(toPeerId, timer);
    },
    [flushOutgoingMailbox]
  );

  const getOutgoingMailbox = useCallback(
    (toPeerId: string): RoomSignalPayload => {
      let mail = outgoingMailboxRef.current.get(toPeerId);
      if (!mail) {
        mail = {
          roomId,
          fromPeerId: peerIdRef.current,
          toPeerId,
          candidates: [],
          updatedAt: Date.now(),
        };
        outgoingMailboxRef.current.set(toPeerId, mail);
      }
      return mail;
    },
    [roomId]
  );

  const closePeerConnection = useCallback((targetPeerId: string) => {
    const pc = pcsRef.current.get(targetPeerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // ignore close errors
      }
      pcsRef.current.delete(targetPeerId);
    }
    remoteStreamsRef.current.delete(targetPeerId);
    pendingCandidatesRef.current.delete(targetPeerId);
    appliedCandidatesRef.current.delete(targetPeerId);
    offerSentRef.current.delete(targetPeerId);
    answerSentRef.current.delete(targetPeerId);
  }, []);

  const cleanupRemoteArtifacts = useCallback(async () => {
    const peerDocId = peerDocIdRef.current;
    const fromPeerId = peerIdRef.current;
    const roomToken = activeRoomTokenRef.current;
    const targets = Array.from(outgoingMailboxRef.current.keys());

    const deletes: Promise<void>[] = [];
    if (peerDocId) {
      deletes.push(deleteDoc(doc(db, 'platform_records', peerDocId)).catch(() => {}));
    }
    if (roomToken && fromPeerId) {
      targets.forEach((toPeerId) => {
        const docId = `rtc-sig-${roomToken}-${safeToken(fromPeerId, 24)}-${safeToken(toPeerId, 24)}`;
        deletes.push(deleteDoc(doc(db, 'platform_records', docId)).catch(() => {}));
      });
    }
    await Promise.all(deletes);
  }, []);

  const stopRecordingInternal = useCallback((silent = false) => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // ignore stop errors
      }
    }
    if (recordingCleanupRef.current) {
      recordingCleanupRef.current();
      recordingCleanupRef.current = null;
    }
    if (!silent && mountedRef.current) {
      setIsRecording(false);
    }
  }, []);

  const teardown = useCallback(
    (deleteRemote = true) => {
      stopRecordingInternal(true);
      if (heartbeatRef.current) {
        window.clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }

      flushTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      flushTimersRef.current.clear();

      unsubsRef.current.forEach((unsub) => {
        try {
          unsub();
        } catch {
          // ignore
        }
      });
      unsubsRef.current = [];

      if (deleteRemote) {
        void cleanupRemoteArtifacts();
      }

      outgoingMailboxRef.current.clear();
      Array.from(pcsRef.current.keys()).forEach((id) => closePeerConnection(id));

      peerDocIdRef.current = '';
      peerIdRef.current = '';
      activeUidRef.current = '';
      activeRoomTokenRef.current = '';

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore
          }
        });
        localStreamRef.current = null;
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }

      if (mountedRef.current) {
        setRemotePeers([]);
        setAudioOnly(false);
        setIsRecording(false);
      }
    },
    [cleanupRemoteArtifacts, closePeerConnection, stopRecordingInternal]
  );

  const leaveCall = useCallback(() => {
    teardown(true);
    if (mountedRef.current) {
      setStatus('idle');
      setErrorMsg('');
    }
  }, [teardown]);

  const attachLocalStreamPreview = useCallback(() => {
    const videoEl = localVideoRef.current;
    const stream = localStreamRef.current;
    if (videoEl && stream) {
      videoEl.srcObject = stream;
      void videoEl.play().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (status === 'live' || status === 'connecting') {
      attachLocalStreamPreview();
    }
  }, [status, videoEnabled, audioOnly, attachLocalStreamPreview]);

  const flushPendingCandidates = useCallback(async (targetPeerId: string, pc: RTCPeerConnection) => {
    const pending = pendingCandidatesRef.current.get(targetPeerId);
    if (!pending || pending.length === 0) return;
    pendingCandidatesRef.current.set(targetPeerId, []);
    for (const c of pending) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale candidate
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (targetPeerId: string, meta?: Partial<RemotePeer>) => {
      const existing = pcsRef.current.get(targetPeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcsRef.current.set(targetPeerId, pc);

      const remoteStream = new MediaStream();
      remoteStreamsRef.current.set(targetPeerId, remoteStream);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const json = event.candidate.toJSON();
        const mail = getOutgoingMailbox(targetPeerId);
        const list = mail.candidates || [];
        list.push({
          candidate: json.candidate,
          sdpMid: json.sdpMid ?? null,
          sdpMLineIndex: json.sdpMLineIndex ?? null,
          usernameFragment: json.usernameFragment ?? null,
        });
        mail.candidates = list.slice(-60);
        scheduleMailboxFlush(targetPeerId, false);
      };

      pc.ontrack = (event) => {
        const accumulated = remoteStreamsRef.current.get(targetPeerId) || new MediaStream();
        if (event.track && !accumulated.getTracks().some((t) => t.id === event.track.id)) {
          accumulated.addTrack(event.track);
        }
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((t) => {
            if (!accumulated.getTracks().some((ex) => ex.id === t.id)) {
              accumulated.addTrack(t);
            }
          });
        }
        remoteStreamsRef.current.set(targetPeerId, accumulated);
        setRemotePeers((prev) => {
          const found = prev.find((p) => p.peerId === targetPeerId);
          const refreshedStream = new MediaStream(accumulated.getTracks());
          if (found) {
            return prev.map((p) =>
              p.peerId === targetPeerId ? { ...p, stream: refreshedStream } : p
            );
          }
          return [
            ...prev,
            {
              peerId: targetPeerId,
              displayName: meta?.displayName || 'Participant',
              uin: meta?.uin,
              audioEnabled: meta?.audioEnabled ?? true,
              videoEnabled: meta?.videoEnabled ?? true,
              stream: refreshedStream,
              connectionState: pc.connectionState,
            },
          ];
        });
      };

      pc.onconnectionstatechange = () => {
        setRemotePeers((prev) =>
          prev.map((p) =>
            p.peerId === targetPeerId ? { ...p, connectionState: pc.connectionState } : p
          )
        );
        if (pc.connectionState === 'failed') {
          pc.restartIce();
        }
      };

      return pc;
    },
    [getOutgoingMailbox, scheduleMailboxFlush]
  );

  const maybeInitiateOffer = useCallback(
    async (targetPeerId: string, meta?: Partial<RemotePeer>) => {
      const myPeerId = peerIdRef.current;
      if (!myPeerId || !targetPeerId || myPeerId === targetPeerId) return;
      // Deterministic offerer so both peers never collide on simultaneous offers
      if (myPeerId > targetPeerId) return;
      if (offerSentRef.current.has(targetPeerId)) return;
      offerSentRef.current.add(targetPeerId);

      const pc = getOrCreatePeerConnection(targetPeerId, meta);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const mail = getOutgoingMailbox(targetPeerId);
        mail.offer = { type: offer.type, sdp: offer.sdp };
        scheduleMailboxFlush(targetPeerId, true);
      } catch (err) {
        offerSentRef.current.delete(targetPeerId);
        console.warn('WebRTC createOffer failed:', err);
      }
    },
    [getOrCreatePeerConnection, getOutgoingMailbox, scheduleMailboxFlush]
  );

  const joinCall = useCallback(async () => {
    if (!requireAuth('join a live room video/audio call')) return;
    const authUid = firebaseUser?.uid || userUid;
    if (!authUid) {
      setStatus('error');
      setErrorMsg('Please sign in with your verified Google account to join live video rooms.');
      return;
    }

    teardown(true);
    setErrorMsg('');
    setStatus('requesting_media');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setErrorMsg('Your browser does not support live camera/microphone access here. Open this page in Chrome, Safari, or Edge over HTTPS.');
      return;
    }

    let stream: MediaStream | null = null;
    let usingAudioOnly = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (videoErr) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        usingAudioOnly = true;
      } catch (audioErr) {
        const errName = (audioErr as DOMException)?.name || (videoErr as DOMException)?.name || '';
        setStatus('error');
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setErrorMsg('Camera and microphone permission was denied. Allow mic/camera access in your browser site settings and try again.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setErrorMsg('No camera or microphone was detected on this device.');
        } else {
          setErrorMsg('Could not access camera or microphone. Close other apps using your mic/cam and retry.');
        }
        return;
      }
    }

    if (!mountedRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    localStreamRef.current = stream;
    const hasVideoTrack = stream.getVideoTracks().length > 0;
    const hasAudioTrack = stream.getAudioTracks().length > 0;
    setAudioOnly(usingAudioOnly || !hasVideoTrack);
    setVideoEnabled(hasVideoTrack);
    setAudioEnabled(hasAudioTrack);
    videoEnabledRef.current = hasVideoTrack;
    audioEnabledRef.current = hasAudioTrack;
    setStatus('connecting');
    attachLocalStreamPreview();

    const roomToken = safeToken(roomId, 24);
    const rand = Math.random().toString(36).slice(2, 8);
    const myPeerId = `${safeToken(authUid, 12)}-${rand}`;
    const myPeerDocId = `rtc-peer-${roomToken}-${myPeerId}`;

    activeUidRef.current = authUid;
    activeRoomTokenRef.current = roomToken;
    peerIdRef.current = myPeerId;
    peerDocIdRef.current = myPeerDocId;
    joinedAtRef.current = Date.now();

    // 1. Publish our presence doc so other accounts immediately discover us
    await writePeerPresence();
    if (!mountedRef.current || peerIdRef.current !== myPeerId) return;
    setStatus('live');

    // 2. Keep presence fresh with a lightweight heartbeat
    heartbeatRef.current = window.setInterval(() => {
      void writePeerPresence();
    }, HEARTBEAT_MS);

    // 3. Listen live to room participants via Firestore onSnapshot (works through every proxy & device!)
    const peersUnsub = onSnapshot(
      query(collection(db, 'platform_records'), where('domain', '==', 'room_rtc_peer'), limit(100)),
      (snap) => {
        if (!mountedRef.current || peerIdRef.current !== myPeerId) return;
        const now = Date.now();
        const activePeers: RoomPeerPayload[] = [];
        snap.docs.forEach((d) => {
          const payload = d.data()?.payload as RoomPeerPayload | undefined;
          if (!payload || payload.roomId !== roomId || !payload.peerId) return;
          if (payload.peerId === myPeerId) return;
          if (now - Number(payload.lastSeen || 0) > PEER_STALE_MS) return;
          activePeers.push(payload);
        });

        const activePeerIds = new Set(activePeers.map((p) => p.peerId));
        Array.from(pcsRef.current.keys()).forEach((existingId) => {
          if (!activePeerIds.has(existingId)) {
            closePeerConnection(existingId);
          }
        });

        setRemotePeers((prev) => {
          const prevMap = new Map(prev.map((p) => [p.peerId, p]));
          return activePeers.map((p) => {
            const existing = prevMap.get(p.peerId);
            return {
              peerId: p.peerId,
              userUid: p.userUid,
              displayName: p.displayName || 'Participant',
              uin: p.uin,
              audioEnabled: Boolean(p.audioEnabled),
              videoEnabled: Boolean(p.videoEnabled),
              isSpeaking: Boolean(p.isSpeaking),
              handRaised: Boolean(p.handRaised),
              stream: existing?.stream || remoteStreamsRef.current.get(p.peerId) || null,
              connectionState: existing?.connectionState || pcsRef.current.get(p.peerId)?.connectionState,
            };
          });
        });

        activePeers.forEach((p) => {
          getOrCreatePeerConnection(p.peerId, {
            userUid: p.userUid,
            displayName: p.displayName,
            uin: p.uin,
            audioEnabled: p.audioEnabled,
            videoEnabled: p.videoEnabled,
            isSpeaking: p.isSpeaking,
            handRaised: p.handRaised,
          });
          void maybeInitiateOffer(p.peerId, {
            userUid: p.userUid,
            displayName: p.displayName,
            uin: p.uin,
            audioEnabled: p.audioEnabled,
            videoEnabled: p.videoEnabled,
            isSpeaking: p.isSpeaking,
            handRaised: p.handRaised,
          });
        });
      },
      (err) => {
        if (mountedRef.current) {
          setErrorMsg('Live room sync was interrupted. Please retry joining the call.');
        }
        console.warn('RTC peers snapshot error:', err);
      }
    );

    // 4. Listen live to incoming SDP offers/answers & ICE candidates via Firestore onSnapshot
    const signalsUnsub = onSnapshot(
      query(collection(db, 'platform_records'), where('domain', '==', 'room_rtc_signal'), limit(100)),
      (snap) => {
        if (!mountedRef.current || peerIdRef.current !== myPeerId) return;
        snap.docs.forEach((d) => {
          const sig = d.data()?.payload as RoomSignalPayload | undefined;
          if (!sig || sig.roomId !== roomId || sig.toPeerId !== myPeerId || !sig.fromPeerId) return;
          const fromId = sig.fromPeerId;
          const pc = getOrCreatePeerConnection(fromId);

          void (async () => {
            if (sig.offer && sig.offer.sdp && !answerSentRef.current.has(fromId)) {
              if (pc.signalingState === 'stable' || pc.signalingState === 'have-remote-offer') {
                answerSentRef.current.add(fromId);
                try {
                  await pc.setRemoteDescription(new RTCSessionDescription(sig.offer));
                  await flushPendingCandidates(fromId, pc);
                  const answer = await pc.createAnswer();
                  await pc.setLocalDescription(answer);
                  const mail = getOutgoingMailbox(fromId);
                  mail.answer = { type: answer.type, sdp: answer.sdp };
                  scheduleMailboxFlush(fromId, true);
                } catch (err) {
                  answerSentRef.current.delete(fromId);
                  console.warn('RTC handle offer failed:', err);
                }
              }
            }

            if (sig.answer && sig.answer.sdp && pc.signalingState === 'have-local-offer') {
              try {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.answer));
                await flushPendingCandidates(fromId, pc);
              } catch (err) {
                console.warn('RTC handle answer failed:', err);
              }
            }

            if (Array.isArray(sig.candidates) && sig.candidates.length > 0) {
              let seenSet = appliedCandidatesRef.current.get(fromId);
              if (!seenSet) {
                seenSet = new Set();
                appliedCandidatesRef.current.set(fromId, seenSet);
              }
              for (const cand of sig.candidates) {
                const key = `${cand.candidate || ''}|${cand.sdpMid || ''}|${cand.sdpMLineIndex ?? ''}`;
                if (!cand.candidate || seenSet.has(key)) continue;
                seenSet.add(key);
                if (pc.remoteDescription) {
                  try {
                    await pc.addIceCandidate(new RTCIceCandidate(cand));
                  } catch {
                    // ignore stale candidate
                  }
                } else {
                  const q = pendingCandidatesRef.current.get(fromId) || [];
                  q.push(cand);
                  pendingCandidatesRef.current.set(fromId, q);
                }
              }
            }
          })();
        });
      },
      (err) => {
        console.warn('RTC signals snapshot error:', err);
      }
    );

    unsubsRef.current = [peersUnsub, signalsUnsub];
  }, [
    attachLocalStreamPreview,
    closePeerConnection,
    firebaseUser?.uid,
    flushPendingCandidates,
    getOrCreatePeerConnection,
    getOutgoingMailbox,
    maybeInitiateOffer,
    requireAuth,
    roomId,
    scheduleMailboxFlush,
    teardown,
    userUid,
    writePeerPresence,
  ]);

  // Enforce moderator mic/camera lock live whenever allowedSpeakerUids or moderatedSpeakers changes
  useEffect(() => {
    const stream = localStreamRef.current;
    const wasAllowed = prevCanSpeakRef.current;
    prevCanSpeakRef.current = canSpeak;
    if (!stream || (status !== 'live' && status !== 'connecting')) return;

    if (!canSpeak) {
      let changed = false;
      if (audioEnabledRef.current) {
        stream.getAudioTracks().forEach((t) => { t.enabled = false; });
        audioEnabledRef.current = false;
        setAudioEnabled(false);
        changed = true;
      }
      if (videoEnabledRef.current) {
        stream.getVideoTracks().forEach((t) => { t.enabled = false; });
        videoEnabledRef.current = false;
        setVideoEnabled(false);
        changed = true;
      }
      if (localSpeakingRef.current) {
        localSpeakingRef.current = false;
        setLocalSpeaking(false);
      }
      if (changed) {
        void writePeerPresence({ audioEnabled: false, videoEnabled: false, isSpeaking: false });
      }
    } else if (!wasAllowed && canSpeak) {
      // Automatically grant mic & camera back when host/leader gives the floor
      stream.getAudioTracks().forEach((t) => { t.enabled = true; });
      const hasVideo = stream.getVideoTracks().length > 0;
      stream.getVideoTracks().forEach((t) => { t.enabled = true; });
      audioEnabledRef.current = true;
      setAudioEnabled(true);
      if (hasVideo) {
        videoEnabledRef.current = true;
        setVideoEnabled(true);
      }
      void writePeerPresence({ audioEnabled: true, videoEnabled: hasVideo });
    }
  }, [canSpeak, status, writePeerPresence]);

  // Real-time local microphone voice activity detection (VAD) with smooth hold tail
  useEffect(() => {
    if (status !== 'live' || !localStreamRef.current) {
      setLocalSpeaking(false);
      localSpeakingRef.current = false;
      return;
    }
    const stream = localStreamRef.current;
    if (stream.getAudioTracks().length === 0) return;

    let audioCtx: AudioContext | null = null;
    let timer: number | null = null;
    let lastLoudAt = 0;

    try {
      audioCtx = new AudioContext();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      const src = audioCtx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      timer = window.setInterval(() => {
        if (!mountedRef.current) return;
        if (!audioEnabledRef.current || !canSpeak) {
          if (localSpeakingRef.current) {
            localSpeakingRef.current = false;
            setLocalSpeaking(false);
            if (Date.now() - lastSpeakingSyncRef.current >= 900) {
              lastSpeakingSyncRef.current = Date.now();
              void writePeerPresence({ isSpeaking: false });
            }
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length;
        const now = Date.now();
        if (avg > 14) lastLoudAt = now;
        const speakingNow = now - lastLoudAt < 1400;
        if (speakingNow !== localSpeakingRef.current) {
          localSpeakingRef.current = speakingNow;
          setLocalSpeaking(speakingNow);
          if (now - lastSpeakingSyncRef.current >= 900) {
            lastSpeakingSyncRef.current = now;
            void writePeerPresence({ isSpeaking: speakingNow });
          }
        }
      }, 220);
    } catch {
      // browser blocked AudioContext before gesture
    }

    return () => {
      if (timer) window.clearInterval(timer);
      if (audioCtx) void audioCtx.close().catch(() => {});
    };
  }, [canSpeak, status, writePeerPresence]);

  // Real-time remote peer audio activity detection so active speaker video pops up immediately
  useEffect(() => {
    if (status !== 'live' || remotePeers.length === 0) {
      setRemoteSpeakingIds({});
      return;
    }
    const cleanups: Array<() => void> = [];
    const lastLoudMap = new Map<string, number>();

    remotePeers.forEach((peer) => {
      if (!peer.stream || peer.stream.getAudioTracks().length === 0) return;
      let ctx: AudioContext | null = null;
      let timer: number | null = null;
      try {
        ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const src = ctx.createMediaStreamSource(new MediaStream(peer.stream.getAudioTracks()));
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        timer = window.setInterval(() => {
          if (!mountedRef.current) return;
          if (!peer.audioEnabled) {
            setRemoteSpeakingIds((prev) => (prev[peer.peerId] ? { ...prev, [peer.peerId]: false } : prev));
            return;
          }
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          const now = Date.now();
          if (avg > 14) lastLoudMap.set(peer.peerId, now);
          const isLoud = now - (lastLoudMap.get(peer.peerId) || 0) < 1500;
          setRemoteSpeakingIds((prev) => {
            if (Boolean(prev[peer.peerId]) === isLoud) return prev;
            return { ...prev, [peer.peerId]: isLoud };
          });
        }, 250);
      } catch {
        // ignore audio context error
      }
      cleanups.push(() => {
        if (timer) window.clearInterval(timer);
        if (ctx) void ctx.close().catch(() => {});
      });
    });

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [remotePeers, status]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    if (!canSpeak) return;
    const next = !audioEnabledRef.current;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    audioEnabledRef.current = next;
    setAudioEnabled(next);
    if (!next && localSpeakingRef.current) {
      localSpeakingRef.current = false;
      setLocalSpeaking(false);
    }
    void writePeerPresence({ audioEnabled: next, isSpeaking: next ? localSpeakingRef.current : false });
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) return;
    if (!canSpeak) return;
    const next = !videoEnabledRef.current;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    videoEnabledRef.current = next;
    setVideoEnabled(next);
    void writePeerPresence({ videoEnabled: next });
  };

  const uploadRecordingBlob = useCallback(
    async (blob: Blob, durationSec: number, mimeType: string) => {
      const token = await firebaseUser?.getIdToken().catch(() => null);
      if (!token || blob.size === 0) return;

      const localUrl = URL.createObjectURL(blob);
      const safeTitle = roomTitle.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'room-session';
      const fallbackName = `${safeTitle}-${new Date().toISOString().slice(0, 10)}.webm`;
      if (mountedRef.current) {
        if (lastLocalRecordingUrl) URL.revokeObjectURL(lastLocalRecordingUrl);
        setLastLocalRecordingUrl(localUrl);
        setLastLocalRecordingName(fallbackName);
      }

      if (blob.size > 25 * 1024 * 1024) {
        if (mountedRef.current) {
          setRecordingNotice('Recording exceeds 25 MB server limit — download your local copy below before leaving.');
        }
        return;
      }

      setIsUploadingRecording(true);
      setRecordingNotice('Saving recording temporarily (auto-deletes 7 days after room ends)…');
      try {
        const nowMs = Date.now();
        const endMs = roomEndDate ? new Date(roomEndDate).getTime() : NaN;
        const retentionBaseMs = Number.isFinite(endMs) && endMs > nowMs ? endMs : nowMs;
        const expiresAtMs = Math.min(nowMs + 7 * 86400_000, retentionBaseMs + 7 * 86400_000);

        const resp = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/recordings`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': mimeType || 'video/webm',
            'x-room-title': encodeURIComponent(roomTitle),
            'x-recorder-name': encodeURIComponent(displayName || 'Member'),
            'x-duration-sec': String(durationSec),
            'x-expires-at-ms': String(expiresAtMs),
          },
          body: blob,
        });
        const data = (await resp.json().catch(() => ({}))) as {
          recording?: {
            recordingId: string;
            roomId: string;
            roomTitle: string;
            ownerUid: string;
            recordedByName: string;
            durationSec: number;
            sizeBytes: number;
            mimeType: string;
            fileName: string;
            createdAt: string;
            expiresAt: string;
            expiresAtMs: number;
          };
          error?: string;
        };
        if (!resp.ok || !data.recording) {
          throw new Error(data.error || 'Could not upload recording to temporary server storage.');
        }
        const rec: RoomRecording = {
          id: data.recording.recordingId,
          roomId: data.recording.roomId,
          roomTitle: data.recording.roomTitle,
          serverRecordingId: data.recording.recordingId,
          ownerUid: firebaseUser?.uid || userUid,
          recordedByName: data.recording.recordedByName,
          durationSec: data.recording.durationSec,
          sizeBytes: data.recording.sizeBytes,
          mimeType: data.recording.mimeType,
          fileName: data.recording.fileName,
          createdAt: data.recording.createdAt,
          expiresAt: data.recording.expiresAt,
          expiresAtMs: data.recording.expiresAtMs,
        };
        await setDoc(doc(db, 'platform_records', rec.id), {
          id: rec.id,
          domain: 'room_recording',
          ownerUid: rec.ownerUid,
          title: `Recording: ${rec.roomTitle}`.slice(0, 120),
          payload: rec,
          updatedAt: new Date().toISOString(),
        });
        onRecordingSaved?.(rec);
        if (mountedRef.current) {
          setRecordingNotice('Recording saved! Downloadable for 7 days, then auto-deleted from server & database.');
        }
      } catch (err) {
        if (mountedRef.current) {
          setRecordingNotice(err instanceof Error ? `${err.message} Local download is still ready below.` : 'Upload failed — download your local copy below.');
        }
      } finally {
        if (mountedRef.current) {
          setIsUploadingRecording(false);
        }
      }
    },
    [displayName, firebaseUser, lastLocalRecordingUrl, onRecordingSaved, roomEndDate, roomId, roomTitle, userUid]
  );

  const startRecording = useCallback(() => {
    const localStream = localStreamRef.current;
    if (!allowRecording || !localStream || isRecording || typeof MediaRecorder === 'undefined') {
      if (typeof MediaRecorder === 'undefined') {
        setRecordingNotice('Your browser does not support in-browser session recording.');
      }
      return;
    }

    setRecordingNotice('');
    recordedChunksRef.current = [];
    recordingStartedAtRef.current = Date.now();
    setRecordingSeconds(0);

    // Combine local stream and any active remote audio/video tracks into one mixed stream
    const activeStreams: MediaStream[] = [localStream];
    remoteStreamsRef.current.forEach((s) => {
      if (s.getTracks().length > 0) activeStreams.push(s);
    });

    const audioCtx = new AudioContext();
    const dest = audioCtx.createMediaStreamDestination();
    activeStreams.forEach((s) => {
      if (s.getAudioTracks().length > 0) {
        try {
          const src = audioCtx.createMediaStreamSource(new MediaStream(s.getAudioTracks()));
          src.connect(dest);
        } catch {
          // ignore track mix failure
        }
      }
    });

    const mixedTracks: MediaStreamTrack[] = [...dest.stream.getAudioTracks()];
    let stopCanvasLoop = () => {};

    const hasAnyVideo = activeStreams.some((s) => s.getVideoTracks().length > 0);
    if (hasAnyVideo) {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      const hiddenVideos: HTMLVideoElement[] = activeStreams
        .filter((s) => s.getVideoTracks().length > 0)
        .map((s) => {
          const v = document.createElement('video');
          v.muted = true;
          v.playsInline = true;
          v.srcObject = s;
          void v.play().catch(() => {});
          return v;
        });

      let rafId = 0;
      let stopped = false;
      const drawFrame = () => {
        if (stopped || !ctx) return;
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const count = hiddenVideos.length;
        if (count === 1) {
          if (hiddenVideos[0].readyState >= 2) {
            ctx.drawImage(hiddenVideos[0], 0, 0, canvas.width, canvas.height);
          }
        } else if (count > 1) {
          const cols = Math.ceil(Math.sqrt(count));
          const rows = Math.ceil(count / cols);
          const cellW = canvas.width / cols;
          const cellH = canvas.height / rows;
          hiddenVideos.forEach((v, idx) => {
            if (v.readyState < 2) return;
            const x = (idx % cols) * cellW;
            const y = Math.floor(idx / cols) * cellH;
            ctx.drawImage(v, x, y, cellW, cellH);
          });
        }
        rafId = window.requestAnimationFrame(drawFrame);
      };
      drawFrame();
      stopCanvasLoop = () => {
        stopped = true;
        window.cancelAnimationFrame(rafId);
        hiddenVideos.forEach((v) => {
          v.srcObject = null;
        });
      };

      const canvasStream = canvas.captureStream(15);
      canvasStream.getVideoTracks().forEach((t) => mixedTracks.push(t));
    }

    recordingCleanupRef.current = () => {
      stopCanvasLoop();
      void audioCtx.close().catch(() => {});
    };

    const mimeCandidates = ['video/webm;codecs=vp8,opus', 'video/webm', 'audio/webm'];
    const pickedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const recordStream = new MediaStream(mixedTracks);

    try {
      const recorder = new MediaRecorder(recordStream, {
        ...(pickedMime ? { mimeType: pickedMime } : {}),
        videoBitsPerSecond: 600_000,
        audioBitsPerSecond: 64_000,
      });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000));
        const finalMime = recorder.mimeType || pickedMime || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: finalMime });
        recordedChunksRef.current = [];
        mediaRecorderRef.current = null;
        void uploadRecordingBlob(blob, elapsed, finalMime);
      };

      recorder.start(1000);
      setIsRecording(true);
      recordingTimerRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const secs = Math.round((Date.now() - recordingStartedAtRef.current) / 1000);
        setRecordingSeconds(secs);
        // Auto-stop after ~4.5 minutes to stay safely below the 25 MB temp cap
        if (secs >= 270) {
          stopRecordingInternal(false);
        }
      }, 1000);
    } catch (err) {
      recordingCleanupRef.current?.();
      recordingCleanupRef.current = null;
      setRecordingNotice(err instanceof Error ? err.message : 'Could not start recording on this browser.');
    }
  }, [allowRecording, isRecording, stopRecordingInternal, uploadRecordingBlob]);

  const stopRecording = useCallback(() => {
    stopRecordingInternal(false);
  }, [stopRecordingInternal]);

  useEffect(() => {
    return () => {
      if (lastLocalRecordingUrl) URL.revokeObjectURL(lastLocalRecordingUrl);
    };
  }, [lastLocalRecordingUrl]);

  useEffect(() => {
    mountedRef.current = true;
    const handleUnload = () => {
      void cleanupRemoteArtifacts();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      mountedRef.current = false;
      teardown(true);
    };
  }, [cleanupRemoteArtifacts, roomId, teardown]);

  const isActive = status === 'live' || status === 'connecting';

  return (
    <div className="rounded-xl border border-[var(--ak-border)] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate">Live Video Room</span>
          {status === 'live' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <Wifi className="w-3 h-3" /> {audioOnly ? 'Audio Live' : 'Live'}
            </span>
          )}
          {status === 'connecting' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
              <RefreshCw className="w-3 h-3 animate-spin" /> Connecting…
            </span>
          )}
          {status === 'error' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-600 dark:text-rose-400">
              <WifiOff className="w-3 h-3" /> Offline
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isActive ? (
            <>
              <button
                type="button"
                disabled={!canSpeak}
                onClick={toggleMic}
                title={
                  !canSpeak
                    ? 'Mic locked by host — raise your hand to request to speak'
                    : audioEnabled
                      ? 'Mute microphone'
                      : 'Unmute microphone'
                }
                className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  !canSpeak
                    ? 'border-neutral-500/40 bg-neutral-500/10 text-neutral-500'
                    : audioEnabled
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {audioEnabled && canSpeak ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
              {!audioOnly && (
                <button
                  type="button"
                  disabled={!canSpeak}
                  onClick={toggleCamera}
                  title={!canSpeak ? 'Video hidden until you are speaking' : videoEnabled ? 'Turn camera off' : 'Turn camera on'}
                  className={`p-1.5 rounded-lg border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    !canSpeak
                      ? 'border-neutral-500/40 bg-neutral-500/10 text-neutral-500'
                      : videoEnabled
                        ? 'border-[#C5A059]/60 bg-[#C5A059]/10 text-[#B89246]'
                        : 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {videoEnabled && canSpeak ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                </button>
              )}
              {onToggleHand && !isModerator && (
                <button
                  type="button"
                  onClick={() => {
                    const nextRaised = !myHandRaised;
                    onToggleHand(nextRaised);
                    void writePeerPresence({ handRaised: nextRaised });
                  }}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    myHandRaised
                      ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      : 'border-[var(--ak-border)] hover:border-amber-500'
                  }`}
                  title={myHandRaised ? 'Lower your hand' : 'Raise your hand to request the mic'}
                >
                  <Hand className="w-3 h-3" />
                  {myHandRaised ? 'Hand Raised' : 'Raise Hand'}
                </button>
              )}
              {allowRecording && status === 'live' && (
                isRecording ? (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer animate-pulse"
                    title="Stop & save recording (7-day retention)"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    Stop ({Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isUploadingRecording}
                    onClick={startRecording}
                    className="px-2 py-1 rounded-lg border border-rose-500/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    title="Record session (optional, auto-deletes 7 days after room ends)"
                  >
                    <Circle className="w-2.5 h-2.5 fill-current" />
                    {isUploadingRecording ? 'Saving…' : 'Record'}
                  </button>
                )
              )}
              <button
                type="button"
                onClick={leaveCall}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <PhoneOff className="w-3 h-3" /> Leave
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={status === 'requesting_media'}
              onClick={() => void joinCall()}
              className="px-2.5 py-1 rounded-lg ak-gold-btn cursor-pointer disabled:opacity-60"
            >
              {status === 'requesting_media' ? 'Requesting Access…' : 'Start Video / Audio'}
            </button>
          )}
        </div>
      </div>

      {(recordingNotice || lastLocalRecordingUrl) && (
        <div className="p-2 rounded-lg border border-[#C5A059]/40 bg-[#C5A059]/10 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <span className="opacity-85">{recordingNotice || 'Recording ready.'}</span>
          {lastLocalRecordingUrl && (
            <a
              href={lastLocalRecordingUrl}
              download={lastLocalRecordingName}
              className="px-2 py-1 rounded ak-gold-btn font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Download className="w-3 h-3" /> Download Copy
            </a>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Moderator Bar (visible to Host / Creator / Leader / Admin even before starting video) */}
      {isModerator && (onToggleModeratedMode || onGrantMic || onMuteSpeaker) && (
        <div className="rounded-lg border border-[#C5A059]/40 bg-[#C5A059]/5 p-2.5 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1 text-[#B89246]">
              <ShieldCheck className="w-3.5 h-3.5" /> Speaker Moderation
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {onToggleModeratedMode && (
                <button
                  type="button"
                  onClick={onToggleModeratedMode}
                  className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                    moderatedSpeakers
                      ? 'border-[#C5A059] bg-[#C5A059]/20 text-[#B89246]'
                      : 'border-[var(--ak-border)] opacity-75'
                  }`}
                >
                  {moderatedSpeakers ? 'Moderated: ON' : 'Open Mic: ON'}
                </button>
              )}
              {onMuteAllSpeakers && allowedSpeakerUids.length > 0 && (
                <button
                  type="button"
                  onClick={onMuteAllSpeakers}
                  className="px-2 py-0.5 rounded border border-rose-500/50 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                >
                  Mute All ({allowedSpeakerUids.length})
                </button>
              )}
            </div>
          </div>

          {raisedHandUsers.length > 0 && (
            <div className="space-y-1">
              <div className="font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                <Hand className="w-3 h-3" /> Raised Hands ({raisedHandUsers.length})
              </div>
              <div className="space-y-1">
                {raisedHandUsers.map((h) => {
                  const hasMic = allowedSpeakerUids.includes(h.uid);
                  const checked = selectedSpeakerUids.includes(h.uid);
                  return (
                    <div
                      key={h.uid}
                      className="flex flex-wrap items-center justify-between gap-1.5 p-1.5 rounded bg-[var(--ak-surface)] border border-[var(--ak-border)]"
                    >
                      <label className="inline-flex items-center gap-1.5 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedSpeakerUids((prev) =>
                              prev.includes(h.uid) ? prev.filter((id) => id !== h.uid) : [...prev, h.uid]
                            )
                          }
                          className="accent-[#B89246]"
                        />
                        <span className="font-medium truncate">{h.name} ({h.uin})</span>
                      </label>
                      <div className="flex items-center gap-1 shrink-0">
                        {hasMic ? (
                          <button
                            type="button"
                            onClick={() => onMuteSpeaker?.(h.uid, h.name)}
                            className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold cursor-pointer"
                          >
                            Mute
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onGrantMic?.(h.uid, h.name)}
                            className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                          >
                            Give Mic
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Participants Multi-Speaker Picker */}
          {remotePeers.some((p) => p.userUid) && (
            <div className="space-y-1">
              <div className="font-semibold opacity-75">Live Participants (Select Multiple Speakers)</div>
              <div className="flex flex-wrap gap-1.5">
                {remotePeers
                  .filter((p) => Boolean(p.userUid))
                  .map((p) => {
                    const pUid = p.userUid!;
                    const hasMic = allowedSpeakerUids.includes(pUid);
                    const checked = selectedSpeakerUids.includes(pUid);
                    return (
                      <div
                        key={p.peerId}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[var(--ak-border)] bg-[var(--ak-surface)]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedSpeakerUids((prev) =>
                              prev.includes(pUid) ? prev.filter((id) => id !== pUid) : [...prev, pUid]
                            )
                          }
                          className="accent-[#B89246]"
                        />
                        <span className="truncate max-w-[100px]">{p.displayName}</span>
                        {hasMic ? (
                          <button
                            type="button"
                            onClick={() => onMuteSpeaker?.(pUid, p.displayName)}
                            className="text-rose-600 font-bold cursor-pointer"
                            title="Mute speaker"
                          >
                            Mute
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onGrantMic?.(pUid, p.displayName)}
                            className="text-emerald-600 font-bold cursor-pointer"
                            title="Give mic"
                          >
                            Mic
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {onGrantMultipleSpeakers && selectedSpeakerUids.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onGrantMultipleSpeakers(selectedSpeakerUids);
                setSelectedSpeakerUids([]);
              }}
              className="w-full px-2.5 py-1.5 rounded-lg ak-gold-btn font-semibold cursor-pointer"
            >
              Give Mic to Selected Speakers ({selectedSpeakerUids.length})
            </button>
          )}
        </div>
      )}

      {isActive ? (() => {
        const localIsSpeakingNow = Boolean(canSpeak && audioEnabled && localSpeaking);
        const speakingRemotePeers = remotePeers.filter(
          (p) =>
            p.audioEnabled &&
            (Boolean(remoteSpeakingIds[p.peerId]) || Boolean(p.isSpeaking)) &&
            (!moderatedSpeakers || !p.userUid || allowedSpeakerUids.includes(p.userUid) || isModerator)
        );
        const activeSpeakersCount = (localIsSpeakingNow ? 1 : 0) + speakingRemotePeers.length;
        const activeSpeakerNames = [
          ...(localIsSpeakingNow ? ['You'] : []),
          ...speakingRemotePeers.map((p) => p.displayName),
        ];

        const nonSpeakingRemotePeers = remotePeers.filter(
          (p) => !speakingRemotePeers.some((sp) => sp.peerId === p.peerId)
        );
        const hideOwnVideo = moderatedSpeakers && !localIsSpeakingNow;

        return (
          <div className="space-y-2.5">
            {/* Keep audio alive for ALL remote peers even when their video is hidden */}
            {remotePeers.map((peer) => (
              <RemoteAudioKeepAlive key={`audio-${peer.peerId}`} stream={peer.stream} />
            ))}

            {/* Speaking Now Live Banner */}
            <div className="px-2.5 py-1.5 rounded-lg border border-[var(--ak-border)] bg-black/5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold min-w-0 truncate">
                <Volume2 className={`w-3.5 h-3.5 shrink-0 ${activeSpeakersCount > 0 ? 'text-emerald-500 animate-pulse' : 'opacity-40'}`} />
                {activeSpeakersCount > 0
                  ? `Speaking now: ${activeSpeakerNames.join(', ')}`
                  : moderatedSpeakers
                    ? 'Nobody speaking right now — video stays hidden until someone speaks'
                    : 'No one is speaking right now'}
              </span>
              {!canSpeak && moderatedSpeakers && (
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                  {myHandRaised ? 'Hand raised — waiting for host' : 'Muted · Raise hand to talk'}
                </span>
              )}
            </div>

            {/* Active Speaker Video Stage (Non-speakers have video hidden until they speak!) */}
            <div className={`grid gap-2 ${activeSpeakersCount > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              {/* Local video element kept mounted cleanly; hidden when not speaking in moderated mode */}
              <div
                className={`${
                  hideOwnVideo ? 'hidden' : 'relative'
                } rounded-lg overflow-hidden bg-neutral-950 border aspect-video flex items-center justify-center ${
                  localIsSpeakingNow
                    ? 'border-emerald-400 ring-2 ring-emerald-400/60 shadow-lg shadow-emerald-500/20'
                    : 'border-[#C5A059]/50'
                }`}
              >
                <video
                  ref={localVideoRef}
                  muted
                  autoPlay
                  playsInline
                  className={`w-full h-full object-cover scale-x-[-1] ${!audioOnly && videoEnabled ? 'block' : 'hidden'}`}
                />
                {(audioOnly || !videoEnabled) && (
                  <div className="flex flex-col items-center justify-center gap-1 text-white/85 p-2 text-center">
                    <div className={`w-10 h-10 rounded-full bg-[#C5A059]/25 border flex items-center justify-center text-sm font-bold text-[#E6C77A] ${localIsSpeakingNow ? 'border-emerald-400 animate-pulse' : 'border-[#C5A059]/70'}`}>
                      {displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="text-[11px]">You {audioOnly ? '(Audio only)' : '(Camera off)'}</span>
                  </div>
                )}
                {localIsSpeakingNow && (
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-bold inline-flex items-center gap-1">
                    <Volume2 className="w-2.5 h-2.5" /> Speaking
                  </span>
                )}
                <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 text-[10px] text-white">
                  <span className="px-1.5 py-0.5 rounded bg-black/70 truncate max-w-[140px]">
                    You · {displayName}
                  </span>
                  <span className="p-1 rounded bg-black/70 shrink-0">
                    {audioEnabled && canSpeak ? (
                      <Mic className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <MicOff className="w-3 h-3 text-rose-400" />
                    )}
                  </span>
                </div>
              </div>

              {/* Remote active speakers — OR all remote peers when moderatedSpeakers is OFF */}
              {(moderatedSpeakers ? speakingRemotePeers : remotePeers).map((peer) => (
                <RemoteVideoTile
                  key={peer.peerId}
                  peer={peer}
                  isSpeaking={Boolean(remoteSpeakingIds[peer.peerId] || peer.isSpeaking)}
                />
              ))}

              {/* Placeholder card when nobody is speaking in moderated mode */}
              {moderatedSpeakers && activeSpeakersCount === 0 && (
                <div className="h-32 rounded-lg bg-neutral-900 text-white flex flex-col items-center justify-center text-xs gap-1.5 px-4 text-center">
                  <Mic className="w-5 h-5 text-[#C5A059] opacity-80" />
                  <span className="opacity-85">
                    {canSpeak
                      ? 'You have the mic — start speaking to show your video'
                      : 'Video is hidden for non-speakers until the host gives them the mic and they speak'}
                  </span>
                </div>
              )}
            </div>

            {/* Compact Listeners / Non-Speakers Bar (video hidden) */}
            {(hideOwnVideo || (moderatedSpeakers && nonSpeakingRemotePeers.length > 0)) && (
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {hideOwnVideo && (
                  <div className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1.5 ${
                    canSpeak ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-[var(--ak-border)] bg-black/5'
                  }`}>
                    <span className="font-semibold">You</span>
                    {canSpeak ? (
                      <Mic className="w-3 h-3 text-emerald-500" />
                    ) : (
                      <MicOff className="w-3 h-3 opacity-60" />
                    )}
                    {myHandRaised && <Hand className="w-3 h-3 text-amber-500" />}
                    <span className="opacity-65 text-[10px]">{canSpeak ? 'Ready' : 'Video hidden'}</span>
                  </div>
                )}
                {moderatedSpeakers &&
                  nonSpeakingRemotePeers.map((peer) => {
                    const hasMic = Boolean(peer.userUid && allowedSpeakerUids.includes(peer.userUid));
                    const raised = Boolean(peer.handRaised || (peer.userUid && raisedHandUsers.some((h) => h.uid === peer.userUid)));
                    return (
                      <div
                        key={`chip-${peer.peerId}`}
                        className={`px-2 py-1 rounded-lg border inline-flex items-center gap-1.5 ${
                          raised
                            ? 'border-amber-500/60 bg-amber-500/10'
                            : hasMic
                              ? 'border-emerald-500/40 bg-emerald-500/10'
                              : 'border-[var(--ak-border)] bg-black/5'
                        }`}
                      >
                        <span className="font-medium truncate max-w-[110px]">{peer.displayName}</span>
                        {hasMic ? <Mic className="w-3 h-3 text-emerald-500" /> : <MicOff className="w-3 h-3 opacity-60" />}
                        {raised && <Hand className="w-3 h-3 text-amber-500" />}
                      </div>
                    );
                  })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] opacity-75">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3" /> {1 + remotePeers.length} live in {roomTitle}
              </span>
              <span>{remotePeers.length === 0 ? 'Waiting for others to join call…' : 'Peer-to-peer WebRTC active'}</span>
            </div>
          </div>
        );
      })() : (
        <div className="h-36 rounded-lg bg-neutral-900 text-white flex flex-col items-center justify-center text-xs gap-1.5 px-4 text-center">
          <Video className="w-5 h-5 text-[#C5A059] opacity-80" />
          <span className="opacity-80">Click &ldquo;Start Video / Audio&rdquo; to turn on your camera &amp; mic</span>
          <span className="text-[11px] opacity-55">{fallbackAttendeeCount} checked-in member(s) in room</span>
        </div>
      )}
    </div>
  );
};
