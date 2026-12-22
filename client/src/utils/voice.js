import { useCallback, useEffect, useRef, useState } from 'react';

export function useLivekitVoice({ roomCode, playerId, enabled }) {
  const [status, setStatus] = useState('idle'); // idle | connecting | connected | error
  const [speakerOn, setSpeakerOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [error, setError] = useState('');
  const [speakers, setSpeakers] = useState(new Set());
  const [participantsCount, setParticipantsCount] = useState(0);
  const roomRef = useRef(null);
  const audioElsRef = useRef(new Map());
  const speakerOnRef = useRef(true);

  useEffect(() => {
    speakerOnRef.current = speakerOn;
    for (const el of audioElsRef.current.values()) {
      el.muted = !speakerOn;
    }
  }, [speakerOn]);

  const cleanupAudioEls = () => {
    for (const el of audioElsRef.current.values()) {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {}
    }
    audioElsRef.current.clear();
  };

  const disconnect = useCallback(async () => {
    const lkRoom = roomRef.current;
    roomRef.current = null;
    if (lkRoom) {
      try {
        await lkRoom.disconnect();
      } catch {}
    }
    cleanupAudioEls();
    setStatus('idle');
    setMicOn(false);
    setSpeakerOn(true);
    setSpeakers(new Set());
    setParticipantsCount(0);
  }, []);

  const connect = useCallback(
    async ({ withMic = true } = {}) => {
      if (!roomCode || !playerId) return;
      const LK = window.LivekitClient;
      if (!LK) {
        setError('Voice library not loaded');
        setStatus('error');
        return;
      }

      setStatus('connecting');
      setError('');
      try {
        const res = await fetch('/seq-api/voice-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: roomCode, playerId }),
        });
        const data = await res.json();
        if (!data.ok || !data.token || !data.url) {
          throw new Error(data.error || 'Voice server unavailable');
        }

        const lkRoom = new LK.Room({
          adaptiveStream: true,
          dynacast: true,
        });

        lkRoom.on(LK.RoomEvent.TrackSubscribed, (track, _pub, participant) => {
          if (track.kind === 'audio') {
            const el = track.attach();
            el.autoplay = true;
            el.playsInline = true;
            el.muted = !speakerOnRef.current;
            el.style.display = 'none';
            document.body.appendChild(el);
            audioElsRef.current.set(participant.identity, el);
          }
        });

        lkRoom.on(LK.RoomEvent.TrackUnsubscribed, (track, _pub, participant) => {
          try {
            track.detach();
          } catch {}
          const el = audioElsRef.current.get(participant.identity);
          if (el) {
            el.remove();
            audioElsRef.current.delete(participant.identity);
          }
        });

        lkRoom.on(LK.RoomEvent.ActiveSpeakersChanged, (active) => {
          setSpeakers(new Set(active.map((p) => p.identity)));
        });

        const updateCount = () => {
          setParticipantsCount(1 + lkRoom.remoteParticipants.size);
        };
        lkRoom.on(LK.RoomEvent.ParticipantConnected, updateCount);
        lkRoom.on(LK.RoomEvent.ParticipantDisconnected, updateCount);
        lkRoom.on(LK.RoomEvent.Disconnected, () => {
          setStatus('idle');
          setMicOn(false);
          setSpeakers(new Set());
          setParticipantsCount(0);
          cleanupAudioEls();
        });

        await lkRoom.connect(data.url, data.token);
        if (typeof lkRoom.startAudio === 'function') {
          lkRoom.startAudio().catch(() => {});
        }

        setSpeakerOn(true);
        speakerOnRef.current = true;

        let actualMicOn = false;
        if (withMic) {
          try {
            await lkRoom.localParticipant.setMicrophoneEnabled(true);
            actualMicOn = true;
          } catch {
            // Allow listen-only mode even if mic permission is denied or unavailable
            actualMicOn = false;
          }
        }

        roomRef.current = lkRoom;
        setMicOn(actualMicOn);
        setStatus('connected');
        updateCount();
      } catch (err) {
        setError(err.message || 'Could not join voice');
        setStatus('error');
      }
    },
    [roomCode, playerId]
  );

  // Precedence rule: Speaker must be ON for Mic to be ON.
  // Turning Speaker OFF automatically turns Mic OFF.
  const toggleSpeaker = useCallback(async () => {
    const lkRoom = roomRef.current;
    const nextSpeaker = !speakerOn;
    setSpeakerOn(nextSpeaker);
    speakerOnRef.current = nextSpeaker;

    if (nextSpeaker && lkRoom && typeof lkRoom.startAudio === 'function') {
      lkRoom.startAudio().catch(() => {});
    }

    if (!nextSpeaker && micOn) {
      setMicOn(false);
      if (lkRoom) {
        try {
          await lkRoom.localParticipant.setMicrophoneEnabled(false);
        } catch {}
      }
    }
  }, [speakerOn, micOn]);

  // Mic can only be enabled when Speaker is ON.
  const toggleMic = useCallback(async () => {
    const lkRoom = roomRef.current;
    if (!lkRoom || !speakerOn) return;
    const nextMic = !micOn;
    try {
      await lkRoom.localParticipant.setMicrophoneEnabled(nextMic);
      setMicOn(nextMic);
    } catch {
      setError('Microphone permission denied');
    }
  }, [speakerOn, micOn]);

  useEffect(() => {
    if (!enabled && roomRef.current) {
      disconnect();
    }
  }, [enabled, disconnect]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    status,
    speakerOn,
    micOn,
    error,
    speakers,
    participantsCount,
    connect,
    disconnect,
    toggleSpeaker,
    toggleMic,
  };
}
