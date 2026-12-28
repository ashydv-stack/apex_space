/**
 * Apex Space - Pomodoro Focus Timer
 * Embedded inside the Web Audio API Vinyl Player dock/panel.
 * Supports custom Focus / Break durations (persisted in localStorage),
 * Start, Pause, Reset, Web Audio chime, and automatic 'studied' logging
 * onto today's Study Streak heatmap.
 */

const POMODORO_PREFS_KEY = 'apex_pomodoro_prefs';

class PomodoroTimer {
  constructor() {
    const prefs = this.loadPrefs();
    this.focusMinutes = prefs.focusMinutes;
    this.breakMinutes = prefs.breakMinutes;

    this.mode = 'focus'; // 'focus' | 'break'
    this.remainingSeconds = this.focusMinutes * 60;
    this.intervalId = null;
    this.isRunning = false;

    this.panel = document.getElementById('pomodoro-timer-panel');
    this.togglePanelBtn = document.getElementById('btn-toggle-pomodoro');
    this.displayEl = document.getElementById('pomodoro-display');
    this.statusEl = document.getElementById('pomodoro-status');
    this.btnFocus = document.getElementById('pomodoro-mode-focus');
    this.btnBreak = document.getElementById('pomodoro-mode-break');
    this.customInput = document.getElementById('pomodoro-custom-minutes');
    this.btnSetCustom = document.getElementById('pomodoro-set-custom');
    this.btnStartPause = document.getElementById('pomodoro-start-pause');
    this.btnReset = document.getElementById('pomodoro-reset');

    this.init();
  }

  loadPrefs() {
    try {
      const raw = localStorage.getItem(POMODORO_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          focusMinutes: this.clampMinutes(parsed.focusMinutes, 25),
          breakMinutes: this.clampMinutes(parsed.breakMinutes, 5)
        };
      }
    } catch (_) {}
    return { focusMinutes: 25, breakMinutes: 5 };
  }

  savePrefs() {
    try {
      localStorage.setItem(POMODORO_PREFS_KEY, JSON.stringify({
        focusMinutes: this.focusMinutes,
        breakMinutes: this.breakMinutes
      }));
    } catch (_) {}
  }

  clampMinutes(value, fallback) {
    const n = parseInt(value, 10);
    if (isNaN(n)) return fallback;
    return Math.min(180, Math.max(1, n));
  }

  getActiveModeMinutes() {
    return this.mode === 'focus' ? this.focusMinutes : this.breakMinutes;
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
    this.btnSetCustom?.addEventListener('click', () => this.applyCustomDuration());
    this.customInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.applyCustomDuration();
      }
    });
    this.btnStartPause?.addEventListener('click', () => this.toggleStartPause());
    this.btnReset?.addEventListener('click', () => this.reset());

    this.updateUI();
  }

  applyCustomDuration() {
    if (!this.customInput) return;
    const rawVal = parseInt(this.customInput.value, 10);
    if (isNaN(rawVal) || rawVal < 1 || rawVal > 180) {
      this.showToast('Please enter a duration between 1 and 180 minutes.', 'error');
      this.customInput.value = this.getActiveModeMinutes();
      return;
    }

    const minutes = this.clampMinutes(rawVal, this.getActiveModeMinutes());
    if (this.mode === 'focus') {
      this.focusMinutes = minutes;
    } else {
      this.breakMinutes = minutes;
    }

    this.savePrefs();
    this.pause();
    this.remainingSeconds = minutes * 60;
    this.updateUI();

    const modeLabel = this.mode === 'focus' ? 'Focus' : 'Break';
    this.showToast(`${modeLabel} duration set to ${minutes}m`, 'success');
  }

  setMode(newMode) {
    this.pause();
    this.mode = newMode === 'break' ? 'break' : 'focus';
    this.remainingSeconds = this.getActiveModeMinutes() * 60;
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
    this.remainingSeconds = this.getActiveModeMinutes() * 60;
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
      this.remainingSeconds = this.breakMinutes * 60;
    } else {
      this.showToast('Break complete! Ready for another focus session?', 'info');
      this.mode = 'focus';
      this.remainingSeconds = this.focusMinutes * 60;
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
    const bg = type === 'error' ? '#dc2626' : '#059669';
    toast.style.cssText = `position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:${bg};color:#fff;padding:10px 18px;border-radius:20px;font-size:13px;font-weight:600;z-index:999999;box-shadow:0 8px 24px rgba(0,0,0,0.45);`;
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
    if (this.btnFocus) {
      this.btnFocus.textContent = `Focus ${this.focusMinutes}m`;
      this.btnFocus.classList.toggle('active', this.mode === 'focus');
    }
    if (this.btnBreak) {
      this.btnBreak.textContent = `Break ${this.breakMinutes}m`;
      this.btnBreak.classList.toggle('active', this.mode === 'break');
    }
    if (this.customInput && document.activeElement !== this.customInput) {
      this.customInput.value = this.getActiveModeMinutes();
    }
    if (this.togglePanelBtn) {
      this.togglePanelBtn.innerHTML = `<span>⏱️ Focus Timer (${String(this.focusMinutes).padStart(2, '0')}:00)</span>`;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.pomodoroTimer = new PomodoroTimer();
});
