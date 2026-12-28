/**
 * Apex Space - Pomodoro Focus Timer
 * Embedded inside the Web Audio API Vinyl Player dock/panel.
 * Supports 25:00 Focus / 5:00 Break, Start, Pause, Reset, Web Audio chime,
 * and automatically records a 'studied' activity on today's Study Streak heatmap.
 */

class PomodoroTimer {
  constructor() {
    this.FOCUS_SECONDS = 25 * 60;
    this.BREAK_SECONDS = 5 * 60;

    this.mode = 'focus'; // 'focus' | 'break'
    this.remainingSeconds = this.FOCUS_SECONDS;
    this.intervalId = null;
    this.isRunning = false;

    this.panel = document.getElementById('pomodoro-timer-panel');
    this.togglePanelBtn = document.getElementById('btn-toggle-pomodoro');
    this.displayEl = document.getElementById('pomodoro-display');
    this.statusEl = document.getElementById('pomodoro-status');
    this.btnFocus = document.getElementById('pomodoro-mode-focus');
    this.btnBreak = document.getElementById('pomodoro-mode-break');
    this.btnStartPause = document.getElementById('pomodoro-start-pause');
    this.btnReset = document.getElementById('pomodoro-reset');

    this.init();
  }

  init() {
    if (!this.displayEl) return;

    this.togglePanelBtn?.addEventListener('click', () => {
      if (!this.panel) return;
      const isHidden = this.panel.style.display === 'none';
      this.panel.style.display = isHidden ? 'block' : 'none';
      this.togglePanelBtn.classList.toggle('active', isHidden);
    });

    this.btnFocus?.addEventListener('click', () => this.setMode('focus'));
    this.btnBreak?.addEventListener('click', () => this.setMode('break'));
    this.btnStartPause?.addEventListener('click', () => this.toggleStartPause());
    this.btnReset?.addEventListener('click', () => this.reset());

    this.updateUI();
  }

  setMode(newMode) {
    this.pause();
    this.mode = newMode === 'break' ? 'break' : 'focus';
    this.remainingSeconds = this.mode === 'focus' ? this.FOCUS_SECONDS : this.BREAK_SECONDS;
    this.updateUI();
  }

  toggleStartPause() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.updateUI();

    this.intervalId = setInterval(() => {
      if (this.remainingSeconds > 0) {
        this.remainingSeconds--;
        this.updateUI();
      } else {
        this.handleComplete();
      }
    }, 1000);
  }

  pause() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    this.updateUI();
  }

  reset() {
    this.pause();
    this.remainingSeconds = this.mode === 'focus' ? this.FOCUS_SECONDS : this.BREAK_SECONDS;
    this.updateUI();
  }

  async handleComplete() {
    this.pause();
    this.playChime();

    if (this.mode === 'focus') {
      const today = new Date().toISOString().split('T')[0];
      try {
        if (window.streakModule && typeof window.streakModule.recordActivity === 'function') {
          await window.streakModule.recordActivity(today, 'studied');
          if (typeof window.streakModule.renderHeatmap === 'function') {
            await window.streakModule.renderHeatmap();
          }
        }
      } catch (err) {
        console.warn('Could not log Pomodoro streak activity:', err);
      }
      this.showToast('Focus session complete! Logged "studied" to today\'s streak 🔥', 'success');
      this.mode = 'break';
      this.remainingSeconds = this.BREAK_SECONDS;
    } else {
      this.showToast('Break complete! Ready for another focus session?', 'info');
      this.mode = 'focus';
      this.remainingSeconds = this.FOCUS_SECONDS;
    }

    this.updateUI();
  }

  playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5 gentle triad
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.6);
      });

      setTimeout(() => {
        try { ctx.close(); } catch (_) {}
      }, 1500);
    } catch (_) {}
  }

  showToast(message, type = 'info') {
    if (window.socialModule && typeof window.socialModule.showToast === 'function') {
      window.socialModule.showToast(message, type);
      return;
    }
    const existing = document.getElementById('apex-pomodoro-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'apex-pomodoro-toast';
    toast.textContent = message;
    toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#059669;color:#fff;padding:10px 18px;border-radius:20px;font-size:13px;font-weight:600;z-index:999999;box-shadow:0 8px 24px rgba(0,0,0,0.45);';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  updateUI() {
    if (this.displayEl) {
      this.displayEl.textContent = this.formatTime(this.remainingSeconds);
    }
    if (this.statusEl) {
      const label = this.mode === 'focus' ? 'Focus Session' : 'Short Break';
      this.statusEl.textContent = this.isRunning ? `${label} • Running` : `${label} • Ready`;
    }
    if (this.btnStartPause) {
      this.btnStartPause.textContent = this.isRunning ? '⏸ Pause' : '▶ Start';
    }
    if (this.btnFocus) this.btnFocus.classList.toggle('active', this.mode === 'focus');
    if (this.btnBreak) this.btnBreak.classList.toggle('active', this.mode === 'break');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.pomodoroTimer = new PomodoroTimer();
});
