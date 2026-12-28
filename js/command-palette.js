/**
 * Apex Space - Command Palette (Ctrl+K / Cmd+K)
 * Instant fuzzy filtering + ArrowUp/ArrowDown/Enter/Escape keyboard navigation.
 */

class CommandPalette {
  constructor() {
    this.isOpen = false;
    this.activeIndex = 0;
    this.filteredCommands = [];

    this.overlay = document.getElementById('cmd-palette-overlay');
    this.input = document.getElementById('cmd-palette-input');
    this.listEl = document.getElementById('cmd-palette-list');
    this.triggerBtn = document.getElementById('btn-open-cmd-palette');

    this.commands = this.buildCommands();
    this.init();
  }

  buildCommands() {
    return [
      // Navigation
      { id: 'tab-diary', icon: '📖', title: 'Go to Personal Diary', category: 'Navigate', keywords: 'journal notes write daily', action: () => window.appRouter?.switchTab('diary') },
      { id: 'tab-streak', icon: '🔥', title: 'Go to Study Streak', category: 'Navigate', keywords: 'heatmap activity days', action: () => window.appRouter?.switchTab('streak') },
      { id: 'tab-notes', icon: '📚', title: 'Go to College Notes', category: 'Navigate', keywords: 'pdf study docs reader', action: () => window.appRouter?.switchTab('notes') },
      { id: 'tab-courses', icon: '🎓', title: 'Go to Courses', category: 'Navigate', keywords: 'tracks skills learn', action: () => window.appRouter?.switchTab('courses') },
      { id: 'tab-library', icon: '🏛️', title: 'Go to Library', category: 'Navigate', keywords: 'textbooks papers', action: () => window.appRouter?.switchTab('library') },
      { id: 'tab-worklog', icon: '💼', title: 'Go to Work Log', category: 'Navigate', keywords: 'tasks projects freelance', action: () => window.appRouter?.switchTab('worklog') },
      { id: 'tab-social', icon: '💬', title: 'Go to Social Hub', category: 'Navigate', keywords: 'chat lounge friends', action: () => window.appRouter?.switchTab('social') },
      { id: 'tab-competition', icon: '🏆', title: 'Go to Competition Hub', category: 'Navigate', keywords: 'leaderboard score github leetcode', action: () => window.appRouter?.switchTab('competition') },
      { id: 'tab-songs', icon: '🎵', title: 'Go to Songs & Vinyl Player', category: 'Navigate', keywords: 'music audio player', action: () => window.appRouter?.switchTab('songs') },

      // Themes
      { id: 'theme-obsidian', icon: '🌌', title: 'Switch Theme: Obsidian', category: 'Theme', keywords: 'dark batman glass default', action: () => window.appRouter?.setDashboardTheme('obsidian') },
      { id: 'theme-gold', icon: '⚡', title: 'Switch Theme: Gold Horizon', category: 'Theme', keywords: 'yellow pikachu cyber laser', action: () => window.appRouter?.setDashboardTheme('gold') },
      { id: 'theme-velvet', icon: '🌸', title: 'Switch Theme: Velvet Pink', category: 'Theme', keywords: 'lavender sakura rose pink ranger', action: () => window.appRouter?.setDashboardTheme('lavender') },

      // Quick Actions
      { id: 'vinyl-toggle', icon: '💿', title: 'Toggle Vinyl Player (Play / Pause)', category: 'Media', keywords: 'music song audio play pause', action: () => { window.appRouter?.switchTab('songs'); window.songsModule?.togglePlayPause(); } },
      { id: 'pomodoro-toggle', icon: '⏱️', title: 'Start / Pause Pomodoro Timer', category: 'Focus', keywords: 'timer 25 study break focus', action: () => { window.appRouter?.switchTab('songs'); const panel = document.getElementById('pomodoro-timer-panel'); if (panel) panel.style.display = 'block'; window.pomodoroTimer?.toggleStartPause(); } },
      { id: 'backup-export', icon: '⬇️', title: 'Export Backup (JSON)', category: 'Data', keywords: 'download save indexeddb', action: () => window.appRouter?.exportBackup() },
      { id: 'backup-import', icon: '⬆️', title: 'Import / Restore Backup (JSON)', category: 'Data', keywords: 'upload load restore indexeddb', action: () => window.appRouter?.triggerImportBackup() }
    ];
  }

  init() {
    if (!this.overlay || !this.input || !this.listEl) return;

    // Global Ctrl+K / Cmd+K & Escape shortcut
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
        return;
      }
      if (!this.isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.filteredCommands.length > 0) {
          this.activeIndex = (this.activeIndex + 1) % this.filteredCommands.length;
          this.renderList();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.filteredCommands.length > 0) {
          this.activeIndex = (this.activeIndex - 1 + this.filteredCommands.length) % this.filteredCommands.length;
          this.renderList();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.executeSelected();
      }
    });

    this.triggerBtn?.addEventListener('click', () => this.open());

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    this.input.addEventListener('input', () => {
      this.filter(this.input.value);
    });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    this.isOpen = true;
    this.overlay.classList.add('active');
    this.input.value = '';
    this.filter('');
    setTimeout(() => this.input.focus(), 20);
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.remove('active');
  }

  fuzzyMatch(query, text) {
    if (!query) return true;
    const q = query.toLowerCase().trim();
    const t = text.toLowerCase();
    if (t.includes(q)) return true;
    let qi = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
      if (t[i] === q[qi]) qi++;
    }
    return qi === q.length;
  }

  filter(query) {
    this.filteredCommands = this.commands.filter((cmd) => {
      const hay = `${cmd.title} ${cmd.category} ${cmd.keywords || ''}`;
      return this.fuzzyMatch(query, hay);
    });
    this.activeIndex = 0;
    this.renderList();
  }

  renderList() {
    if (!this.listEl) return;
    if (this.filteredCommands.length === 0) {
      this.listEl.innerHTML = `<div class="cmd-palette-empty">No matching commands found.</div>`;
      return;
    }

    this.listEl.innerHTML = this.filteredCommands.map((cmd, idx) => `
      <button type="button" class="cmd-palette-item ${idx === this.activeIndex ? 'active' : ''}" data-cmd-idx="${idx}">
        <span class="cmd-item-left">
          <span class="cmd-item-icon">${cmd.icon}</span>
          <span class="cmd-item-title">${cmd.title}</span>
        </span>
        <span class="cmd-item-category">${cmd.category}</span>
      </button>
    `).join('');

    this.listEl.querySelectorAll('.cmd-palette-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-cmd-idx'), 10);
        this.activeIndex = idx;
        this.executeSelected();
      });
      btn.addEventListener('mouseenter', () => {
        this.activeIndex = parseInt(btn.getAttribute('data-cmd-idx'), 10);
        this.listEl.querySelectorAll('.cmd-palette-item').forEach((el, i) => {
          el.classList.toggle('active', i === this.activeIndex);
        });
      });
    });

    const activeEl = this.listEl.querySelector('.cmd-palette-item.active');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }

  executeSelected() {
    const cmd = this.filteredCommands[this.activeIndex];
    if (!cmd) return;
    this.close();
    try {
      cmd.action();
    } catch (err) {
      console.error('Command palette action failed:', err);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.commandPalette = new CommandPalette();
});
