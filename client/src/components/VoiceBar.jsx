import React from 'react';
import { Mic, MicOff, Volume2, VolumeX, Headphones, PhoneOff, Loader2 } from 'lucide-react';

export default function VoiceBar({ voice, compact = false }) {
  const {
    status,
    speakerOn,
    micOn,
    error,
    participantsCount,
    connect,
    disconnect,
    toggleSpeaker,
    toggleMic,
  } = voice;

  if (status === 'idle' || status === 'error') {
    return (
      <div className="seq-voice-join-group">
        <button
          type="button"
          className={`seq-btn seq-voice-join ${status === 'error' ? 'is-error' : ''}`}
          onClick={() => connect({ withMic: true })}
          title={error || 'Join Voice (Speaker + Mic)'}
        >
          <Mic size={14} />
          <span>{compact ? 'Voice' : status === 'error' ? 'Retry Voice' : 'Join Voice'}</span>
        </button>
        {!compact && (
          <button
            type="button"
            className="seq-btn seq-btn-ghost seq-voice-listen-btn"
            onClick={() => connect({ withMic: false })}
            title="Join Listen-Only (Speaker ON, Mic OFF)"
          >
            <Headphones size={14} />
            <span>Listen Only</span>
          </button>
        )}
      </div>
    );
  }

  if (status === 'connecting') {
    return (
      <button type="button" className="seq-btn seq-voice-connecting" disabled>
        <Loader2 size={14} className="spin" />
        <span>{compact ? '...' : 'Connecting'}</span>
      </button>
    );
  }

  return (
    <div className="seq-voice-active-group" title={`Voice room (${participantsCount} connected)`}>
      <button
        type="button"
        className={`seq-btn seq-voice-ctl ${speakerOn ? 'is-on' : 'is-off'}`}
        onClick={toggleSpeaker}
        title={speakerOn ? 'Speaker ON (click to deafen; also mutes mic)' : 'Speaker OFF (click to unmute speaker)'}
      >
        {speakerOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
        {!compact && <span>{speakerOn ? 'Speaker' : 'Deafened'}</span>}
      </button>

      <button
        type="button"
        className={`seq-btn seq-voice-ctl ${micOn ? 'is-on' : 'is-off'} ${!speakerOn ? 'is-locked' : ''}`}
        onClick={toggleMic}
        disabled={!speakerOn}
        title={
          !speakerOn
            ? 'Turn Speaker ON first to enable Mic'
            : micOn
              ? 'Mic ON (click to mute)'
              : 'Mic OFF (click to talk)'
        }
      >
        {micOn ? <Mic size={14} /> : <MicOff size={14} />}
        {!compact && <span>{micOn ? 'Mic On' : 'Mic Off'}</span>}
      </button>

      <span className="seq-voice-count">{participantsCount}</span>

      <button
        type="button"
        className="seq-btn seq-voice-leave"
        onClick={disconnect}
        title="Leave Voice Chat"
      >
        <PhoneOff size={13} />
      </button>
    </div>
  );
}
