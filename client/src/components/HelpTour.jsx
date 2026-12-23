import React, { useEffect, useState } from 'react';
import { X, HelpCircle, ChevronLeft, ChevronRight } from 'lucide-react';

const TOUR_STEPS = {
  home: [
    {
      selector: '#playerNameInput',
      title: '1. Player Name & Table Style',
      desc: 'Set your display name, pick a Table Theme (Aurora Flow, Emerald, Midnight, Crimson, Obsidian), and choose Classic White or Black cards.',
    },
    {
      selector: '.mode-list',
      title: '2. Choose Mode & Create Room',
      desc: 'Pick 2P (1v1), 3P (1v1v1), 4P (2v2), or 6P (3v3 / 2v2v2). You can still change the mode later inside the Lobby!',
    },
    {
      selector: '.join-panel',
      title: '3. Join by Code or Link',
      desc: 'Enter a 6-character room code to join a friend. If the room is full or already playing, you automatically join as an Observer.',
    },
    {
      selector: '.topbar-actions',
      title: '4. History & Rules',
      desc: 'Check past match winners in History or read the full Sequence rules anytime.',
    },
  ],
  lobby: [
    {
      selector: '.lobby-room-id',
      title: '1. Room Code & Invite',
      desc: 'Copy the 6-character code or Invite Link to bring friends directly into this lobby.',
    },
    {
      selector: '.lobby-config-bar',
      title: '2. Flexible Mode & Seats',
      desc: 'The host can switch player/team configurations even after players have joined. Excess players move cleanly to Observers.',
    },
    {
      selector: '.teams-grid',
      title: '3. Teams & Observers',
      desc: 'Click Join Team to pick your side, or Watch as Observer below to spectate without playing cards.',
    },
    {
      selector: '.seq-voice-join-group, .seq-voice-active-group',
      title: '4. Party Voice Chat',
      desc: 'Join with Speaker + Mic or Listen Only. Speaker must be ON for Mic to be ON.',
    },
  ],
  game: [
    {
      selector: '.seq-board-wrap',
      title: '1. The 10×10 Sequence Board',
      desc: 'Form 5 placed coins in a row (horizontal, vertical, or diagonal). Corners are NOT free — use a Joker card to claim any open corner!',
    },
    {
      selector: '.hand-panel-desktop, .hand-dock',
      title: '2. Your Hand & Power Cards',
      desc: 'Tap a card to highlight valid spaces. 2-Eyed Jacks (J♦, J♣) are Wild; 1-Eyed Jacks (J♠, J♥) remove an unlocked opponent chip; Jokers claim any open corner.',
    },
    {
      selector: '.jacks-tracker-box, .mobile-subbar-row2',
      title: '3. Deck & Specials Left',
      desc: 'Track remaining cards in the 108-card deck plus how many 2-Eye Wilds, 1-Eye Removals, and Corner Jokers are left.',
    },
    {
      selector: '.game-top-actions',
      title: '4. Voice, Card Style & Menu',
      desc: 'Manage Speaker/Mic voice controls, toggle White/Black cards, mute SFX, or open the player list.',
    },
  ],
  victory: [
    {
      selector: '.podium-stage',
      title: '1. Winner Celebration Podium',
      desc: 'Teams are ranked by sequences completed. Check the final board below to review the winning lines.',
    },
    {
      selector: '.victory-actions',
      title: '2. Rematch or Leave',
      desc: 'The host can return everyone to the Lobby for a rematch, or you can leave back to the Home screen.',
    },
  ],
};

function findVisibleElement(selector) {
  if (!selector) return null;
  const parts = selector.split(',').map((s) => s.trim());
  for (const sel of parts) {
    const el = document.querySelector(sel);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

export default function HelpTour({ screen, onClose }) {
  const steps = TOUR_STEPS[screen] || TOUR_STEPS.home;
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);

  const current = steps[stepIdx] || steps[0];

  useEffect(() => {
    const measure = () => {
      const el = findVisibleElement(current.selector);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect({
          top: Math.max(4, r.top - 5),
          left: Math.max(4, r.left - 5),
          width: Math.min(window.innerWidth - 8, r.width + 10),
          height: Math.min(window.innerHeight - 8, r.height + 10),
        });
      } else {
        setRect(null);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [current.selector, stepIdx]);

  const popBelow = !rect || rect.top < window.innerHeight * 0.45;
  const popStyle = rect
    ? {
        top: popBelow
          ? Math.min(window.innerHeight - 210, rect.top + rect.height + 14)
          : Math.max(12, rect.top - 185),
        left: Math.min(
          Math.max(12, rect.left + rect.width / 2 - 160),
          window.innerWidth - 332
        ),
      }
    : {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };

  return (
    <div className="seq-tour-overlay" onClick={onClose}>
      {rect && (
        <div
          className="seq-tour-cutout"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}

      <div className="seq-tour-pop" style={popStyle} onClick={(e) => e.stopPropagation()}>
        <div className="seq-tour-head">
          <div className="seq-tour-title">
            <HelpCircle size={16} style={{ color: 'var(--seq-accent)' }} />
            <span>{current.title}</span>
          </div>
          <button type="button" className="seq-icon-btn" onClick={onClose} title="Close Help">
            <X size={15} />
          </button>
        </div>

        <p className="seq-tour-desc">{current.desc}</p>

        <div className="seq-tour-foot">
          <div className="seq-tour-dots">
            {steps.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`seq-tour-dot ${i === stepIdx ? 'is-active' : ''}`}
                onClick={() => setStepIdx(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>

          <div className="seq-tour-nav">
            {stepIdx > 0 && (
              <button
                type="button"
                className="seq-btn seq-btn-xs seq-btn-ghost"
                onClick={() => setStepIdx(stepIdx - 1)}
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>
            )}
            {stepIdx < steps.length - 1 ? (
              <button
                type="button"
                className="seq-btn seq-btn-xs seq-btn-primary"
                onClick={() => setStepIdx(stepIdx + 1)}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="seq-btn seq-btn-xs seq-btn-primary"
                onClick={onClose}
              >
                <span>Got it</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
