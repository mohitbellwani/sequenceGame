import React from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Loader2 } from 'lucide-react';

export default function VoiceBar({ voice, compact = false }) {
  const { status, muted, error, participantsCount, connect, disconnect, toggleMute } = voice;

  if (status === 'idle' || status === 'error') {
    return (
      <button
        type="button"
        className={`seq-btn seq-voice-join ${status === 'error' ? 'is-error' : ''}`}
        onClick={connect}
        title={error || 'Join LiveKit Party Voice Chat'}
      >
        <PhoneCall size={15} />
        <span>{compact ? 'Voice' : status === 'error' ? 'Retry Voice' : 'Join Voice'}</span>
      </button>
    );
  }

  if (status === 'connecting') {
    return (
      <button type="button" className="seq-btn seq-voice-connecting" disabled>
        <Loader2 size={15} className="spin" />
        <span>{compact ? '...' : 'Connecting'}</span>
      </button>
    );
  }

  return (
    <div className="seq-voice-active-group">
      <button
        type="button"
        className={`seq-btn ${muted ? 'seq-voice-muted' : 'seq-voice-live'}`}
        onClick={toggleMute}
        title={muted ? 'Unmute Mic' : 'Mute Mic'}
      >
        {muted ? <MicOff size={15} /> : <Mic size={15} />}
        <span>{muted ? 'Muted' : compact ? `${participantsCount}` : `Live (${participantsCount})`}</span>
      </button>
      <button
        type="button"
        className="seq-btn seq-voice-leave"
        onClick={disconnect}
        title="Leave Voice Chat"
      >
        <PhoneOff size={14} />
      </button>
    </div>
  );
}
