import React from 'react';

export function SuitSvg({ suit, className = 'suit-svg' }) {
  if (suit === 'S') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 2C9 6.2 4 9.7 4 14a4.5 4.5 0 0 0 6.8 3.9c-.3 1.4-1.1 2.7-2.3 3.6h7c-1.2-.9-2-2.2-2.3-3.6A4.5 4.5 0 0 0 20 14c0-4.3-5-7.8-8-12z"
        />
      </svg>
    );
  }
  if (suit === 'H') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5A5.5 5.5 0 0 1 7.5 3c1.74 0 3.41.81 4.5 2.09A6 6 0 0 1 16.5 3 5.5 5.5 0 0 1 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        />
      </svg>
    );
  }
  if (suit === 'D') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path fill="currentColor" d="M12 2L20 12L12 22L4 12Z" />
      </svg>
    );
  }
  // Clubs ('C')
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2.5a4.2 4.2 0 0 0-4.2 4.2c0 1.2.5 2.3 1.3 3a4.3 4.3 0 0 0-6.1 3.9A4.3 4.3 0 0 0 7.3 18c1.3 0 2.5-.6 3.3-1.5-.3 1.5-1 2.9-2.1 4h7c-1.1-1.1-1.8-2.5-2.1-4 .8.9 2 1.5 3.3 1.5a4.3 4.3 0 0 0 4.3-4.4 4.3 4.3 0 0 0-6.1-3.9c.8-.7 1.3-1.8 1.3-3A4.2 4.2 0 0 0 12 2.5z"
      />
    </svg>
  );
}

export function JokerEmblem({ className = 'joker-svg' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Joker Wild">
      <defs>
        <linearGradient id="jokerGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <path
        d="M9 30 L7 16 L17 22 L24 10 L31 22 L41 16 L39 30 Z"
        fill="url(#jokerGold)"
        stroke="#fef9c3"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="14" r="3" fill="#fb7185" stroke="#fef9c3" strokeWidth="1.2" />
      <circle cx="24" cy="8" r="3.4" fill="#34d399" stroke="#fef9c3" strokeWidth="1.2" />
      <circle cx="41" cy="14" r="3" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1.2" />
      <rect x="9" y="30" width="30" height="5.5" rx="2.5" fill="#1e1b4b" stroke="#fde047" strokeWidth="1.4" />
      <path d="M24 21 L27 25 L24 29 L21 25 Z" fill="#fef08a" />
      <circle cx="16" cy="32.7" r="1.1" fill="#fb7185" />
      <circle cx="24" cy="32.7" r="1.2" fill="#fde047" />
      <circle cx="32" cy="32.7" r="1.1" fill="#38bdf8" />
    </svg>
  );
}

export function CardCenterArt({ info }) {
  if (info.isJoker) {
    return <JokerEmblem className="card-art-joker" />;
  }
  if (info.jackType === 'two-eyed') {
    return (
      <svg viewBox="0 0 36 36" className="card-art-jack wild" aria-hidden="true">
        <circle cx="18" cy="18" r="14" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 2" />
        <path
          fill="#fbbf24"
          d="M18 6l2.8 6.4 6.9.7-5.2 4.6 1.5 6.8L18 21l-6 3.5 1.5-6.8-5.2-4.6 6.9-.7z"
        />
      </svg>
    );
  }
  if (info.jackType === 'one-eyed') {
    return (
      <svg viewBox="0 0 36 36" className="card-art-jack remove" aria-hidden="true">
        <circle cx="18" cy="18" r="13" fill="none" stroke="#f43f5e" strokeWidth="2.2" />
        <path stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" d="M18 4v6M18 26v6M4 18h6M26 18h6" />
        <circle cx="18" cy="18" r="4.5" fill="#f43f5e" />
      </svg>
    );
  }
  if (info.rank === 'K' || info.rank === 'Q') {
    return (
      <div className="card-art-court">
        <svg viewBox="0 0 28 20" className="court-crown" aria-hidden="true">
          <path
            fill="currentColor"
            d={
              info.rank === 'K'
                ? 'M3 16L1 5l7 5 6-8 6 8 7-5-2 11H3z'
                : 'M4 16L2 7l6 4 6-7 6 7 6-4-2 9H4z'
            }
          />
        </svg>
        <SuitSvg suit={info.suit} className="suit-svg court-suit" />
      </div>
    );
  }
  return <SuitSvg suit={info.suit} className="suit-svg" />;
}
