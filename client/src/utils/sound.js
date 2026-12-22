class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('seq_sfx_muted') === '1';
  }

  ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    localStorage.setItem('seq_sfx_muted', m ? '1' : '0');
  }

  tone(freq, dur = 0.08, type = 'sine', gainVal = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainVal, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playChipPlace() {
    // Soft whoosh + crisp ceramic casino chip clink
    this.tone(240, 0.12, 'sine', 0.06, 0);
    this.tone(920, 0.055, 'triangle', 0.16, 0.18);
    this.tone(1380, 0.045, 'sine', 0.11, 0.2);
  }

  playWildJack() {
    this.tone(523.25, 0.1, 'triangle', 0.14, 0);
    this.tone(659.25, 0.1, 'triangle', 0.14, 0.06);
    this.tone(783.99, 0.16, 'sine', 0.15, 0.12);
  }

  playRemoveJack() {
    this.tone(360, 0.09, 'sawtooth', 0.09, 0);
    this.tone(220, 0.14, 'triangle', 0.12, 0.07);
  }

  playDeadCard() {
    this.tone(300, 0.06, 'sine', 0.09, 0);
    this.tone(450, 0.08, 'sine', 0.09, 0.05);
  }

  playSequence() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.22, 'triangle', 0.16, i * 0.08);
    });
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone(f, 0.3, 'triangle', 0.18, i * 0.09);
    });
  }
}

export const sfx = new SoundEngine();
