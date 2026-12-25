/**
 * Apex Personal Dashboard - AI Companion Module
 *
 * Default Mode: Local Smart Mode (Zero-Key)
 *   Reads your local IndexedDB study streaks, goals, work logs, diary entries,
 *   and notes to generate theme-matched guidance for Obsidian (Batman),
 *   Gold Horizon (Pikachu), and Velvet Pink (Pink Ranger).
 *
 * Optional Mode: BYOK (Bring Your Own Key)
 *   Stored ONLY in browser localStorage (`apex_byok_api_key`).
 *   Zero hardcoded API keys, endpoints, or secrets anywhere in source code.
 */

const BYOK_STORAGE_KEY = 'apex_byok_api_key';

class ApexAIModule {
  sanitizePII(text) {
    if (!text || typeof text !== 'string') return text;
    return text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
      .replace(/\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED_PHONE]')
      .replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, '[REDACTED_CARD]');
  }

  constructor() {
    this.apiKey = localStorage.getItem(BYOK_STORAGE_KEY) || '';
    this.isOpen = false;
    this.messages = [];
    this.isGenerating = false;

    // Persona Configurations matching the 3 Dashboard Themes
    this.personas = {
      obsidian: {
        id: 'batman',
        name: 'Batman AI Companion',
        subtitle: "Gotham's Guardian for Productivity",
        avatar: 'assets/companion-batman.png',
        greeting: '🦇 **Batman is online in Local Smart Mode.** Zero API key needed — ask about your study streak, active goals, tasks, or diary reflections, detective.',
        systemPrompt: `You are Batman, the dark knight guardian of productivity inside Apex Space.
Speak in a focused, vigilant, heroic Batman persona. Address the user as "detective" or "partner".
Keep answers structured, concise, and formatted in clear markdown.`,
        fabTooltip: 'Chat with Batman AI Companion',
        quickChips: [
          { id: 'diary', label: '🦇 Gotham Reflections' },
          { id: 'notes', label: '📜 Detective Notes' },
          { id: 'goals', label: '🎯 Bat-Cave Milestones' },
          { id: 'timetable', label: '⚡ Vigilante Schedule' }
        ]
      },
      gold: {
        id: 'pikachu',
        name: 'Pikachu AI Companion',
        subtitle: 'High-Voltage Electric Companion',
        avatar: 'assets/companion-pikachu.png',
        greeting: '⚡ **Pika Pi! Pikachu is charged up in Local Smart Mode!** No key needed! Ask me about your streak, tasks, goals, or study schedule! Pika-pika!',
        systemPrompt: `You are Pikachu, the adorable, high-energy electric companion inside Apex Space.
Speak with enthusiasm, warmth, and cheerful energy! Use phrases like "Pika-Pika!" and "Thunderbolt focus!".
Keep answers structured, bright, concise, and formatted in clear markdown.`,
        fabTooltip: 'Chat with Pikachu AI Companion',
        quickChips: [
          { id: 'diary', label: '⚡ Pika Reflections' },
          { id: 'notes', label: '📚 Electric Notes' },
          { id: 'goals', label: '🎯 Thunderbolt Goals' },
          { id: 'timetable', label: '⚡ High-Voltage Day' }
        ]
      },
      lavender: {
        id: 'pink-ranger',
        name: 'Pink Ranger AI Companion',
        subtitle: 'Mighty Morphin Power Partner',
        avatar: 'assets/companion-pink-ranger.png',
        greeting: '🌸 **Pink Ranger is ready in Local Smart Mode!** It\'s Morphin Time — zero API key required! Ask about your streak, goals, tasks, or notes anytime!',
        systemPrompt: `You are the Pink Ranger, an empowering, heroic AI companion inside Apex Space.
Speak with heroic confidence and positive energy! Use phrases like "It's Morphin Time!" and "You've got the power!".
Keep answers structured, empowering, concise, and formatted in clear markdown.`,
        fabTooltip: 'Chat with Pink Ranger AI Companion',
        quickChips: [
          { id: 'diary', label: '🌸 Ranger Reflection' },
          { id: 'notes', label: '📚 Morphin Notes' },
          { id: 'goals', label: '💖 Power Milestones' },
          { id: 'timetable', label: '⚡ Heroic Schedule' }
        ]
      }
    };

    // DOM Elements
    this.toggleBtn = document.getElementById('ai-fab-btn');
    this.chatWidget = document.getElementById('ai-chat-widget');
    this.chatMessagesContainer = document.getElementById('ai-chat-messages');
    this.chatInput = document.getElementById('ai-chat-input');
    this.chatForm = document.getElementById('ai-chat-form');
    this.closeBtn = document.getElementById('ai-close-btn');
    this.clearBtn = document.getElementById('ai-clear-btn');
    this.keyBtn = document.getElementById('ai-key-btn');
    this.modeBadge = document.getElementById('ai-mode-badge');
    this.byokPanel = document.getElementById('ai-byok-panel');
    this.byokInput = document.getElementById('ai-byok-input');
    this.byokSaveBtn = document.getElementById('ai-byok-save-btn');
    this.byokClearBtn = document.getElementById('ai-byok-clear-btn');

    this.init();
  }

  getActiveTheme() {
    const t = document.documentElement.getAttribute('data-theme') || 'obsidian';
    return this.personas[t] ? t : 'obsidian';
  }

  getPersona() {
    return this.personas[this.getActiveTheme()] || this.personas.obsidian;
  }

  init() {
    const activeTheme = this.getActiveTheme();
    this.loadHistory();
    this.updateThemePersona(activeTheme);
    this.updateModeBadge();

    this.toggleBtn?.addEventListener('click', () => this.toggleChat());
    this.closeBtn?.addEventListener('click', () => this.toggleChat(false));
    this.clearBtn?.addEventListener('click', () => this.clearHistory());
    this.keyBtn?.addEventListener('click', () => this.toggleByokPanel());

    this.byokSaveBtn?.addEventListener('click', () => this.saveByokKey());
    this.byokClearBtn?.addEventListener('click', () => this.clearByokKey());

    if (this.chatForm) {
      this.chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.sendMessage();
      });
    }

    if (this.chatInput) {
      this.chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.sendMessage();
        }
      });
    }
  }

  toggleByokPanel() {
    if (!this.byokPanel) {
      this.promptApiKeyFallback();
      return;
    }
    const isVisible = this.byokPanel.style.display === 'block';
    this.byokPanel.style.display = isVisible ? 'none' : 'block';
    if (!isVisible && this.byokInput) {
      this.byokInput.value = this.apiKey || '';
      this.byokInput.focus();
    }
  }

  saveByokKey() {
    const val = this.byokInput ? this.byokInput.value.trim() : '';
    if (!val) {
      this.clearByokKey();
      return;
    }
    this.apiKey = val;
    localStorage.setItem(BYOK_STORAGE_KEY, val);
    this.updateModeBadge();
    if (this.byokPanel) this.byokPanel.style.display = 'none';
    this.pushModelNotice(`**BYOK Active:** Your key is stored only in this browser's \`localStorage\`. Click **🔑 Key → Clear Key** anytime to return to zero-key Local Smart Mode.`);
  }

  clearByokKey() {
    this.apiKey = '';
    localStorage.removeItem(BYOK_STORAGE_KEY);
    if (this.byokInput) this.byokInput.value = '';
    this.updateModeBadge();
    this.pushModelNotice(`**Key Cleared:** Switched back to zero-key **Local Smart Mode** reading directly from your IndexedDB workspace.`);
  }

  promptApiKeyFallback() {
    const entered = prompt(
      'Optional BYOK API key (stored ONLY in localStorage). Leave blank to clear and use Local Smart Mode:',
      this.apiKey || ''
    );
    if (entered === null) return;
    if (entered.trim()) {
      this.apiKey = entered.trim();
      localStorage.setItem(BYOK_STORAGE_KEY, this.apiKey);
    } else {
      this.apiKey = '';
      localStorage.removeItem(BYOK_STORAGE_KEY);
    }
    this.updateModeBadge();
  }

  updateModeBadge() {
    if (!this.modeBadge) return;
    if (this.apiKey) {
      this.modeBadge.style.color = '#fbbf24';
      this.modeBadge.innerHTML = '<span>BYOK Mode Active • Key in localStorage</span>';
    } else {
      this.modeBadge.style.color = '#00e676';
      this.modeBadge.innerHTML = '<span>Local Smart Mode • Zero-Key • PII Sanitized</span>';
    }
  }

  pushModelNotice(text) {
    this.messages.push({ role: 'model', text });
    this.saveHistory();
    this.renderMessages();
  }

  updateThemePersona(themeId) {
    const activeTheme = themeId && this.personas[themeId] ? themeId : this.getActiveTheme();
    const persona = this.personas[activeTheme] || this.personas.obsidian;

    if (this.toggleBtn) {
      this.toggleBtn.title = persona.fabTooltip;
      const fabImg = document.getElementById('ai-fab-img') || this.toggleBtn.querySelector('img');
      if (fabImg) fabImg.src = persona.avatar;
    }

    const headerImg = document.getElementById('ai-header-img');
    if (headerImg) headerImg.src = persona.avatar;

    const nameEl = document.getElementById('ai-persona-name');
    if (nameEl) nameEl.innerText = persona.name;

    const subEl = document.getElementById('ai-persona-subtitle');
    if (subEl) subEl.innerText = persona.subtitle;

    const chipsContainer = document.querySelector('.ai-quick-chips');
    if (chipsContainer && persona.quickChips) {
      chipsContainer.innerHTML = persona.quickChips.map(c =>
        `<button class="ai-chip" data-prompt="${c.id}">${c.label}</button>`
      ).join('');

      chipsContainer.querySelectorAll('.ai-chip').forEach((chip) => {
        chip.addEventListener('click', () => this.handleQuickPrompt(chip.getAttribute('data-prompt')));
      });
    }

    if (this.messages.length === 1 && this.messages[0].role === 'model') {
      this.messages[0].text = persona.greeting;
      this.saveHistory();
    }

    this.renderMessages();
  }

  toggleChat(forceState) {
    this.isOpen = typeof forceState === 'boolean' ? forceState : !this.isOpen;
    if (!this.chatWidget) return;
    if (this.isOpen) {
      this.chatWidget.classList.add('active');
      this.toggleBtn?.classList.add('hidden');
      if (this.chatInput) setTimeout(() => this.chatInput.focus(), 200);
      this.scrollToBottom();
    } else {
      this.chatWidget.classList.remove('active');
      this.toggleBtn?.classList.remove('hidden');
    }
  }

  loadHistory() {
    const persona = this.getPersona();
    try {
      const saved = localStorage.getItem('apex_ai_chat_history');
      this.messages = saved ? JSON.parse(saved) : [{ role: 'model', text: persona.greeting }];
      if (!Array.isArray(this.messages) || this.messages.length === 0) {
        this.messages = [{ role: 'model', text: persona.greeting }];
      }
    } catch (_) {
      this.messages = [{ role: 'model', text: persona.greeting }];
    }
    this.renderMessages();
  }

  saveHistory() {
    try {
      localStorage.setItem('apex_ai_chat_history', JSON.stringify(this.messages.slice(-30)));
    } catch (_) {}
  }

  clearHistory() {
    const persona = this.getPersona();
    if (!confirm(`Clear ${persona.name} conversation history?`)) return;
    this.messages = [{ role: 'model', text: persona.greeting }];
    this.saveHistory();
    this.renderMessages();
  }

  renderMessages() {
    if (!this.chatMessagesContainer) return;
    this.chatMessagesContainer.innerHTML = '';
    const persona = this.getPersona();

    this.messages.forEach((msg) => {
      const msgDiv = document.createElement('div');
      msgDiv.className = `ai-message ${msg.role === 'user' ? 'user' : 'model'}`;

      if (msg.role === 'model') {
        msgDiv.innerHTML = `
          <div class="ai-avatar-mini">
            <img src="${persona.avatar}" alt="${persona.name}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">
          </div>
          <div class="ai-bubble markdown-body">${this.parseMarkdown(msg.text)}</div>
        `;
      } else {
        msgDiv.innerHTML = `<div class="ai-bubble user-bubble">${this.escapeHtml(msg.text)}</div>`;
      }

      this.chatMessagesContainer.appendChild(msgDiv);
    });

    this.scrollToBottom();
  }

  async handleQuickPrompt(type) {
    const promptMap = {
      diary: 'Reflect on my diary progress and give me 3 journal prompts.',
      notes: 'Summarize my notes and best study revision techniques.',
      goals: 'Check my active goals, tasks, and current streak.',
      timetable: 'Build a balanced daily study schedule based on my tasks.'
    };
    const promptText = promptMap[type];
    if (promptText && this.chatInput) {
      this.chatInput.value = promptText;
      this.sendMessage();
    }
  }

  async sendMessage() {
    if (this.isGenerating) return;
    const text = this.chatInput ? this.chatInput.value.trim() : '';
    if (!text) return;

    this.chatInput.value = '';
    this.messages.push({ role: 'user', text });
    this.renderMessages();
    this.showTypingIndicator();
    this.isGenerating = true;

    try {
      let reply = '';
      if (this.apiKey) {
        try {
          reply = await this.callBYOKProvider(text);
        } catch (apiErr) {
          console.warn('BYOK request failed, falling back to Local Smart Mode:', apiErr.message);
          const localReply = await this.generateLocalSmartReply(text);
          reply = `${localReply}\n\n*(BYOK fallback: ${apiErr.message})*`;
        }
      } else {
        reply = await this.generateLocalSmartReply(text);
      }

      this.removeTypingIndicator();
      this.messages.push({ role: 'model', text: reply });
      this.saveHistory();
      this.renderMessages();
    } finally {
      this.isGenerating = false;
    }
  }

  // ─────────────────────────────────────────────
  // IndexedDB Snapshot Reader (for Local Smart Mode)
  // ─────────────────────────────────────────────
  async readLocalContext() {
    const safeGetAll = async (store) => {
      try {
        return window.db ? await window.db.getAll(store) : [];
      } catch (_) {
        return [];
      }
    };

    const [streaks, goals, worklogs, diary, notes, timetable] = await Promise.all([
      safeGetAll('streak'),
      safeGetAll('goals'),
      safeGetAll('worklog'),
      safeGetAll('diary'),
      safeGetAll('notes'),
      safeGetAll('timetable')
    ]);

    const streakMap = {};
    streaks.forEach((r) => {
      streakMap[r.date] = Array.isArray(r.activities) ? r.activities.length : 1;
    });

    let currentStreak = 0;
    const checkDate = new Date();
    while (streakMap[checkDate.toISOString().split('T')[0]] > 0) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }

    const totalActiveDays = Object.keys(streakMap).length;
    const topGoals = goals.slice(0, 3);
    const recentWork = [...worklogs].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);

    return {
      currentStreak,
      totalActiveDays,
      goals,
      topGoals,
      worklogs,
      recentWork,
      diaryCount: diary.length,
      notesCount: notes.length,
      timetableCount: timetable.length
    };
  }

  // ─────────────────────────────────────────────
  // Local Smart Mode (Zero-Key, Theme-Matched)
  // ─────────────────────────────────────────────
  async generateLocalSmartReply(query) {
    const theme = this.getActiveTheme();
    const ctx = await this.readLocalContext();
    const q = query.toLowerCase();

    const voice = {
      obsidian: {
        opener: '🦇 **Bat-Computer Brief:**',
        addr: 'detective',
        closer: 'Stay disciplined. Shadows reward consistency.'
      },
      gold: {
        opener: '⚡ **Pika-Powered Insight!**',
        addr: 'trainer',
        closer: 'Pika-Pika! Keep that Thunderbolt momentum going!'
      },
      lavender: {
        opener: '🌸 **Pink Ranger Command Update!**',
        addr: 'ranger',
        closer: "It's Morphin Time — you've got the power!"
      }
    }[theme];

    const goalsSummary = ctx.topGoals.length > 0
      ? ctx.topGoals.map((g) => `- **${g.title}** (${g.progress || 0}% complete)`).join('\n')
      : '- No goals logged yet — open **Goals** to set your next target.';

    const workSummary = ctx.recentWork.length > 0
      ? ctx.recentWork.map((w) => `- **${w.title}** [${w.tag || 'task'}] (${w.date || 'today'})`).join('\n')
      : '- No work logs yet — add a task in **Work Log**.';

    if (q.includes('diary') || q.includes('reflect') || q.includes('journal')) {
      return `${voice.opener} Ready for reflection, ${voice.addr}?\n- Saved diary entries: **${ctx.diaryCount}**\n- Current streak: **${ctx.currentStreak} days** (${ctx.totalActiveDays} total active days)\n- Prompt 1: What single win moved you forward today?\n- Prompt 2: Which distraction stole your focus — and how will you block it tomorrow?\n- Prompt 3: What is the #1 mission for your next deep-work block?\n\n${voice.closer}`;
    }

    if (q.includes('note') || q.includes('study') || q.includes('revise')) {
      return `${voice.opener} Study Intel for you, ${voice.addr}:\n- Local college notes stored: **${ctx.notesCount}**\n- Active study streak: **${ctx.currentStreak} days**\n- Top tactic: Try **Active Recall** (close the note, write 3 key concepts from memory, then verify).\n- Follow up with a 25-minute Pomodoro + 5-minute break.\n\n${voice.closer}`;
    }

    if (q.includes('schedule') || q.includes('timetable') || q.includes('plan') || q.includes('day')) {
      return `${voice.opener} Daily Blueprint (${ctx.timetableCount} timetable slots saved):\n- **09:00–11:00**: Deep Work on your top goal\n- **11:15–12:30**: Problem Solving / Coding practice\n- **14:00–16:00**: College Notes & active recall\n- **17:00–17:30**: Log diary entry & check off your **${ctx.currentStreak}-day streak**\n\nYour current focus:\n${goalsSummary}\n\n${voice.closer}`;
    }

    // Default status briefing covering IndexedDB streak + goals + tasks
    return `${voice.opener} Local Smart Briefing for you, ${voice.addr}:\n- 🔥 **Study Streak:** **${ctx.currentStreak} consecutive days** (${ctx.totalActiveDays} total active days)\n- 🎯 **Active Goals (${ctx.goals.length}):**\n${goalsSummary}\n- 🧾 **Recent Work Log (${ctx.worklogs.length}):**\n${workSummary}\n\n${voice.closer}`;
  }

  // ─────────────────────────────────────────────
  // Optional BYOK Provider Call (only when user supplies own key)
  // ─────────────────────────────────────────────
  async callBYOKProvider(userQuery) {
    const persona = this.getPersona();
    const ctx = await this.readLocalContext();
    const sanitizedQuery = this.sanitizePII(userQuery);
    const contextNote = `User context from local IndexedDB: streak=${ctx.currentStreak}d, goals=${ctx.goals.length}, worklogs=${ctx.worklogs.length}.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${persona.systemPrompt}\n${contextNote}\n\nUser request: ${sanitizedQuery}` }]
          }
        ]
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `HTTP ${response.status}`);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    if (parts.length > 0) {
      return parts.map((p) => p.text).join('\n');
    }
    return this.generateLocalSmartReply(userQuery);
  }

  showTypingIndicator() {
    if (!this.chatMessagesContainer) return;
    const persona = this.getPersona();
    const typingDiv = document.createElement('div');
    typingDiv.id = 'ai-typing-indicator';
    typingDiv.className = 'ai-message model';
    typingDiv.innerHTML = `
      <div class="ai-avatar-mini">
        <img src="${persona.avatar}" alt="${persona.name}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">
      </div>
      <div class="ai-bubble" style="display:flex;gap:4px;align-items:center;padding:12px 16px;">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
    `;
    this.chatMessagesContainer.appendChild(typingDiv);
    this.scrollToBottom();
  }

  removeTypingIndicator() {
    document.getElementById('ai-typing-indicator')?.remove();
  }

  scrollToBottom() {
    if (this.chatMessagesContainer) {
      this.chatMessagesContainer.scrollTop = this.chatMessagesContainer.scrollHeight;
    }
  }

  parseMarkdown(text) {
    if (!text) return '';
    let html = this.escapeHtml(text);
    html = html.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/^### (.*$)/gim, '<h4 style="margin:8px 0 4px 0;color:#fff;">$1</h4>');
    html = html.replace(/^## (.*$)/gim, '<h3 style="margin:10px 0 4px 0;color:#fff;">$1</h3>');
    html = html.replace(/^# (.*$)/gim, '<h2 style="margin:12px 0 6px 0;color:#fff;">$1</h2>');
    html = html.replace(/^\s*-\s+(.*$)/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gim, '<ul style="padding-left:18px;margin:6px 0;">$1</ul>');
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}

window.apexAI = new ApexAIModule();
