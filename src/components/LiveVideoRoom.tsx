import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Wifi, WifiOff, AlertTriangle, RefreshCw, Users } from 'lucide-react';

interface RemotePeer {
  peerId: string;
  displayName: string;
  uin?: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream: MediaStream | null;
}

interface LiveVideoRoomProps {
  roomId: string;
  roomTitle: string;
  userUid: string;
  displayName: string;
  uin?: string;
  fallbackAttendeeCount: number;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const RemoteVideoTile: React.FC<{ peer: RemotePeer }> = ({ peer }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (peer.stream) {
      el.srcObject = peer.stream;
      void el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [peer.stream]);

  return (
    <div className="relative rounded-lg overflow-hidden bg-neutral-950 border border-[#C5A059]/30 aspect-video flex items-center justify-center">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={`w-full h-full object-cover ${peer.stream && peer.videoEnabled ? 'block' : 'hidden'}`}
      />
      {(!peer.stream || !peer.videoEnabled) && (
        <div className="flex flex-col items-center justify-center gap-1 text-white/80 p-2 text-center">
          <div className="w-10 h-10 rounded-full bg-[#C5A059]/25 border border-[#C5A059]/60 flex items-center justify-center text-sm font-bold text-[#E6C77A]">
            {peer.displayName.slice(0, 2).toUpperCase()}
          </div>
          <span className="text-[11px] truncate max-w-[120px]">{peer.displayName}</span>
          {!peer.videoEnabled && <span className="text-[10px] opacity-60">Camera off</span>}
        </div>
      )}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 text-[10px] text-white">
        <span className="px-1.5 py-0.5 rounded bg-black/70 truncate max-w-[130px]">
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
}) => {
  const [status, setStatus] = useState<'idle' | 'requesting_media' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioOnly, setAudioOnly] = useState(false);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const peerIdRef = useRef<string>('');
  const audioEnabledRef = useRef(true);
  const videoEnabledRef = useRef(true);
  const mountedRef = useRef(true);

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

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
  }, []);

  const teardown = useCallback(() => {
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
        } catch {
          // ignore
        }
      }
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    Array.from(pcsRef.current.keys()).forEach((id) => closePeerConnection(id));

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
    }
  }, [closePeerConnection]);

  const leaveCall = useCallback(() => {
    teardown();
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

  const getOrCreatePeerConnection = useCallback(
    (targetPeerId: string, meta?: { displayName?: string; uin?: string; audioEnabled?: boolean; videoEnabled?: boolean }) => {
      const existing = pcsRef.current.get(targetPeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcsRef.current.set(targetPeerId, pc);

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: 'webrtc:ice-candidate',
            targetPeerId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0] || new MediaStream([event.track]);
        setRemotePeers((prev) => {
          const found = prev.find((p) => p.peerId === targetPeerId);
          if (found) {
            return prev.map((p) => (p.peerId === targetPeerId ? { ...p, stream: remoteStream } : p));
          }
          return [
            ...prev,
            {
              peerId: targetPeerId,
              displayName: meta?.displayName || 'Participant',
              uin: meta?.uin,
              audioEnabled: meta?.audioEnabled ?? true,
              videoEnabled: meta?.videoEnabled ?? true,
              stream: remoteStream,
            },
          ];
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          pc.restartIce();
        }
      };

      return pc;
    },
    [sendSignal]
  );

  const joinCall = useCallback(async () => {
    teardown();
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

    const myPeerId = `${userUid || 'guest'}-${Math.random().toString(36).slice(2, 8)}`;
    peerIdRef.current = myPeerId;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/rooms`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      setStatus('live');
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomId,
          peerId: myPeerId,
          displayName,
          uin: uin || '',
          audioEnabled: hasAudioTrack,
          videoEnabled: hasVideoTrack,
        })
      );
    };

    ws.onmessage = async (event) => {
      if (wsRef.current !== ws) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'room:error') {
        setErrorMsg(String(msg.error || 'Could not join room signaling channel.'));
        setStatus('error');
        teardown();
        return;
      }

      if (type === 'room:peers' && Array.isArray(msg.peers)) {
        const peers = msg.peers as Array<{
          peerId: string;
          displayName: string;
          uin?: string;
          audioEnabled: boolean;
          videoEnabled: boolean;
        }>;
        setRemotePeers(
          peers.map((p) => ({
            peerId: p.peerId,
            displayName: p.displayName,
            uin: p.uin,
            audioEnabled: Boolean(p.audioEnabled),
            videoEnabled: Boolean(p.videoEnabled),
            stream: null,
          }))
        );
        for (const p of peers) {
          const pc = getOrCreatePeerConnection(p.peerId, p);
          if (myPeerId < p.peerId) {
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              sendSignal({ type: 'webrtc:offer', targetPeerId: p.peerId, sdp: offer });
            } catch {
              // ignore transient offer error
            }
          }
        }
        return;
      }

      if (type === 'room:peer-joined' && msg.peer) {
        const p = msg.peer as {
          peerId: string;
          displayName: string;
          uin?: string;
          audioEnabled: boolean;
          videoEnabled: boolean;
        };
        setRemotePeers((prev) => {
          if (prev.some((existing) => existing.peerId === p.peerId)) return prev;
          return [
            ...prev,
            {
              peerId: p.peerId,
              displayName: p.displayName,
              uin: p.uin,
              audioEnabled: Boolean(p.audioEnabled),
              videoEnabled: Boolean(p.videoEnabled),
              stream: null,
            },
          ];
        });
        const pc = getOrCreatePeerConnection(p.peerId, p);
        if (myPeerId < p.peerId) {
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal({ type: 'webrtc:offer', targetPeerId: p.peerId, sdp: offer });
          } catch {
            // ignore transient offer error
          }
        }
        return;
      }

      if (type === 'room:peer-left') {
        const leftId = String(msg.peerId || '');
        closePeerConnection(leftId);
        setRemotePeers((prev) => prev.filter((p) => p.peerId !== leftId));
        return;
      }

      if (type === 'room:peer-state') {
        const targetId = String(msg.peerId || '');
        setRemotePeers((prev) =>
          prev.map((p) =>
            p.peerId === targetId
              ? { ...p, audioEnabled: Boolean(msg.audioEnabled), videoEnabled: Boolean(msg.videoEnabled) }
              : p
          )
        );
        return;
      }

      if (type === 'webrtc:offer') {
        const fromId = String(msg.fromPeerId || '');
        if (!fromId || !msg.sdp) return;
        const pc = getOrCreatePeerConnection(fromId);
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          sendSignal({ type: 'webrtc:answer', targetPeerId: fromId, sdp: answer });
        } catch {
          // ignore race condition
        }
        return;
      }

      if (type === 'webrtc:answer') {
        const fromId = String(msg.fromPeerId || '');
        if (!fromId || !msg.sdp) return;
        const pc = pcsRef.current.get(fromId);
        if (!pc) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
        } catch {
          // ignore duplicate answer
        }
        return;
      }

      if (type === 'webrtc:ice-candidate') {
        const fromId = String(msg.fromPeerId || '');
        if (!fromId || !msg.candidate) return;
        const pc = pcsRef.current.get(fromId);
        if (!pc) return;
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate as RTCIceCandidateInit));
        } catch {
          // ignore stale candidate
        }
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws || !mountedRef.current) return;
      setErrorMsg('Local camera/mic is active, but the room signaling server could not be reached. Please retry.');
    };

    ws.onclose = () => {
      if (wsRef.current !== ws || !mountedRef.current) return;
      if (localStreamRef.current) {
        setErrorMsg('Connection to room server closed. Leave and rejoin to reconnect.');
      }
    };
  }, [attachLocalStreamPreview, closePeerConnection, displayName, getOrCreatePeerConnection, roomId, sendSignal, teardown, uin, userUid]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !audioEnabledRef.current;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    audioEnabledRef.current = next;
    setAudioEnabled(next);
    sendSignal({ type: 'room:media-state', audioEnabled: next, videoEnabled: videoEnabledRef.current });
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream || stream.getVideoTracks().length === 0) return;
    const next = !videoEnabledRef.current;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    videoEnabledRef.current = next;
    setVideoEnabled(next);
    sendSignal({ type: 'room:media-state', audioEnabled: audioEnabledRef.current, videoEnabled: next });
  };

  // Tear down call cleanly when switching rooms or unmounting
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      teardown();
    };
  }, [roomId, teardown]);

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
                onClick={toggleMic}
                title={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  audioEnabled
                    ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                }`}
              >
                {audioEnabled ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
              {!audioOnly && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  title={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    videoEnabled
                      ? 'border-[#C5A059]/60 bg-[#C5A059]/10 text-[#B89246]'
                      : 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {videoEnabled ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                </button>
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

      {errorMsg && (
        <div className="p-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[11px] text-rose-700 dark:text-rose-300 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <p>{errorMsg}</p>
          </div>
        </div>
      )}

      {isActive ? (
        <div className="space-y-2">
          <div className={`grid gap-2 ${remotePeers.length > 0 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {/* Local user tile */}
            <div className="relative rounded-lg overflow-hidden bg-neutral-950 border border-[#C5A059]/50 aspect-video flex items-center justify-center">
              <video
                ref={localVideoRef}
                muted
                autoPlay
                playsInline
                className={`w-full h-full object-cover scale-x-[-1] ${!audioOnly && videoEnabled ? 'block' : 'hidden'}`}
              />
              {(audioOnly || !videoEnabled) && (
                <div className="flex flex-col items-center justify-center gap-1 text-white/85 p-2 text-center">
                  <div className="w-10 h-10 rounded-full bg-[#C5A059]/25 border border-[#C5A059]/70 flex items-center justify-center text-sm font-bold text-[#E6C77A]">
                    {displayName.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-[11px]">You {audioOnly ? '(Audio only)' : '(Camera off)'}</span>
                </div>
              )}
              <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 text-[10px] text-white">
                <span className="px-1.5 py-0.5 rounded bg-black/70 truncate max-w-[130px]">
                  You · {displayName}
                </span>
                <span className="p-1 rounded bg-black/70 shrink-0">
                  {audioEnabled ? (
                    <Mic className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <MicOff className="w-3 h-3 text-rose-400" />
                  )}
                </span>
              </div>
            </div>

            {/* Remote participant tiles */}
            {remotePeers.map((peer) => (
              <RemoteVideoTile key={peer.peerId} peer={peer} />
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] opacity-75">
            <span className="inline-flex items-center gap-1">
              <Users className="w-3 h-3" /> {1 + remotePeers.length} live in {roomTitle}
            </span>
            <span>{remotePeers.length === 0 ? 'Waiting for others to join call…' : 'Peer-to-peer WebRTC active'}</span>
          </div>
        </div>
      ) : (
        <div className="h-36 rounded-lg bg-neutral-900 text-white flex flex-col items-center justify-center text-xs gap-1.5 px-4 text-center">
          <Video className="w-5 h-5 text-[#C5A059] opacity-80" />
          <span className="opacity-80">Click &ldquo;Start Video / Audio&rdquo; to turn on your camera &amp; mic</span>
          <span className="text-[11px] opacity-55">{fallbackAttendeeCount} checked-in member(s) in room</span>
        </div>
      )}
    </div>
  );
};
