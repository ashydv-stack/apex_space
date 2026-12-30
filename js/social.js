/**
 * Apex Personal Dashboard - Social Hub & Real-Time Lounge (AWS Amplify Gen 2)
 * Backed by the Amplify `Message` model (id, senderName, text, theme, createdAt)
 * with frictionless Guest / Demo Mode pre-seeded lounge data and zero login wall.
 */

class SocialModule {
  constructor() {
    this.currentUser = null;
    this.isAdmin = false;
    this.activeTab = 'chat';
    this.activeRoomId = 'general_lounge';
    this.activeRoomData = {
      id: 'general_lounge',
      name: '🌐 General Lounge',
      description: 'Public community hangout for all Apex Space friends',
      icon: '🌐',
      type: 'group'
    };
    this.pendingAttachment = null;
    this.replyingTo = null;
    this.roomsList = [];
    this._lastLoadedMessages = [];
    this._tempAvatarUrl = '';
    this.unsubscribeMessages = null;

    // DOM Elements
    this.chatSection = document.getElementById('social-chat-section');
    this.chatSidebarPanel = document.getElementById('chat-sidebar-panel');
    this.chatMainWindow = document.getElementById('chat-main-window');
    this.roomsListContainer = document.getElementById('chat-rooms-list');
    this.directListContainer = document.getElementById('chat-direct-list');
    this.chatMessagesContainer = document.getElementById('active-chat-messages');
    this.chatHeaderTitle = document.getElementById('active-chat-title');
    this.chatHeaderSubtitle = document.getElementById('active-chat-subtitle');
    this.chatHeaderAvatar = document.getElementById('active-chat-avatar');
    this.chatInput = document.getElementById('chat-message-input');
    this.chatForm = document.getElementById('form-chat-send');
    this.chatEmptyState = document.getElementById('chat-empty-state');
    this.chatActiveWindow = document.getElementById('chat-active-window');
    this.mobileBackBtn = document.getElementById('btn-mobile-chat-back');
    this.anonBadge = document.getElementById('chat-anon-badge');

    // Reply / Attachment
    this.replyPreview = document.getElementById('chat-reply-preview');
    this.replyPreviewSender = document.getElementById('reply-preview-sender');
    this.replyPreviewText = document.getElementById('reply-preview-text');
    this.btnCancelReply = document.getElementById('btn-cancel-reply');
    this.chatFileInput = document.getElementById('chat-file-input');
    this.chatAttachBtn = document.getElementById('btn-chat-attach');
    this.chatAttachmentPreview = document.getElementById('chat-attachment-preview');
    this.attachmentPreviewName = document.getElementById('attachment-preview-name');
    this.btnRemoveAttachment = document.getElementById('btn-remove-attachment');

    // Feed Containers
    this.notesFeed = document.getElementById('social-notes-feed');
    this.sharedSongsFeed = document.getElementById('social-songs-feed');
    this.adminUsersView = document.getElementById('social-admin-users-view');
    this.adminTabBtn = document.getElementById('btn-social-tab-admin');

    // Modals
    this.createGroupModal = document.getElementById('modal-create-group');
    this.createGroupForm = document.getElementById('form-create-group');
    this.startDmModal = document.getElementById('modal-start-dm');
    this.aliasModal = document.getElementById('modal-change-alias');
    this.profileModal = document.getElementById('modal-profile-photo');
    this.postModal = document.getElementById('modal-social-post');
    this.postForm = document.getElementById('form-social-post');
    this.createPollModal = document.getElementById('modal-create-poll');
    this.editMessageModal = document.getElementById('modal-edit-message');
    this.friendsModal = document.getElementById('modal-friend-requests');
    this.feedbackModal = document.getElementById('modal-feedback-bug');

    this.init();
  }

  init() {
    this.initAnonymousIdentity();

    window.addEventListener('apex-auth-changed', (e) => {
      this.currentUser = e.detail?.user || null;
      this.isAdmin = Boolean(e.detail?.isAdmin);
      this.handleAuthUpdate();
    });

    // Social navigation tabs
    document.querySelectorAll('.social-nav-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.getAttribute('data-social-tab');
        if (tab) this.switchSocialTab(tab);
      });
    });

    // Chat form submit & Enter shortcut
    if (this.chatForm) {
      this.chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.sendMessage();
      });
    }

    if (this.chatInput) {
      this.chatInput.addEventListener('input', () => {
        this.chatInput.style.height = '40px';
        const h = Math.min(Math.max(this.chatInput.scrollHeight, 40), 100);
        this.chatInput.style.height = h + 'px';
      });
      this.chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.sendMessage();
        }
      });
    }

    // Attachments
    if (this.chatAttachBtn && this.chatFileInput) {
      this.chatAttachBtn.addEventListener('click', () => this.chatFileInput.click());
      this.chatFileInput.addEventListener('change', (e) => this.handleChatFileSelected(e));
    }
    if (this.btnRemoveAttachment) {
      this.btnRemoveAttachment.addEventListener('click', () => this.clearAttachment());
    }
    if (this.btnCancelReply) {
      this.btnCancelReply.addEventListener('click', () => this.clearReply());
    }

    // Emoji & stickers
    this.initEmojiPicker();

    // Poll button
    document.getElementById('btn-chat-poll')?.addEventListener('click', () => this.openCreatePollModal());
    this.initPollHandlers();
    this.initEditMessageHandlers();

    // Sound notifications toggle
    const btnNotifications = document.getElementById('btn-chat-notifications');
    if (btnNotifications) {
      this.updateNotificationsUI();
      btnNotifications.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleNotifications();
      });
    }

    // Profile & alias triggers
    this.anonBadge?.addEventListener('click', () => this.openProfileModal());
    document.getElementById('btn-edit-chat-name')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.openProfileModal();
    });
    document.getElementById('btn-clear-chat')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.clearCurrentChat();
    });
    this.mobileBackBtn?.addEventListener('click', () => this.showMobileChannels());

    this.initProfileModal();
    this.initAliasModal();
    this.initGroupModal();
    this.initDmModal();
    this.initPostModal();
    this.initFriendsModal();
    this.initFeedbackModal();

    // Close reaction docks when clicking outside
    document.addEventListener('click', () => {
      document.querySelectorAll('.chat-reaction-dock.active').forEach((d) => d.classList.remove('active'));
      document.querySelectorAll('.chat-msg-wrapper.reacting').forEach((w) => w.classList.remove('reacting'));
    });

    // Subscribe to Amplify/demo message changes
    if (window.apexAmplify && typeof window.apexAmplify.onMessagesChanged === 'function') {
      this.unsubscribeMessages = window.apexAmplify.onMessagesChanged((roomId) => {
        this.renderRoomsList();
        if (roomId === this.activeRoomId) {
          this.loadAndRenderMessages(roomId);
        }
      });
    }

    // Load immediately in Guest / Demo Mode (no login wall)
    this.startRoomsListener();
    this.startMessagesListener('general_lounge');
    this.startNotesListener();
    this.startSharedSongsListener();
  }

  // ─────────────────────────────────────────────
  // Identity & Admin Helpers
  // ─────────────────────────────────────────────
  isAdminUser() {
    if (this.isAdmin) return true;
    const user = this.currentUser || (window.apexAmplify ? window.apexAmplify.getCurrentUser() : null);
    if (window.apexAmplify && typeof window.apexAmplify.getUserBadgeInfo === 'function') {
      return window.apexAmplify.getUserBadgeInfo(user).isAdmin;
    }
    return Boolean(user && Array.isArray(user.groups) && user.groups.includes('ADMINS'));
  }

  initAnonymousIdentity() {
    let anonUid = localStorage.getItem('apex_anon_uid');
    if (!anonUid) {
      anonUid = 'guest_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('apex_anon_uid', anonUid);
    }

    let handle = localStorage.getItem('apex_chat_handle') || localStorage.getItem('apex_anon_handle');
    if (!handle) {
      handle = this.generateRandomAlias();
      localStorage.setItem('apex_chat_handle', handle);
      localStorage.setItem('apex_anon_handle', handle);
    }

    this.updateAnonBadge();
  }

  generateRandomAlias() {
    const prefixes = ['Cyber', 'Quantum', 'Lunar', 'Solar', 'Apex', 'Velvet', 'Obsidian', 'Nova'];
    const suffixes = ['Scholar', 'Coder', 'Nomad', 'Pilot', 'Sage', 'Spark', 'Knight', 'Runner'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const s = suffixes[Math.floor(Math.random() * suffixes.length)];
    return `${p}${s}${Math.floor(10 + Math.random() * 89)}`;
  }

  getSenderIdentity() {
    const savedHandle = localStorage.getItem('apex_chat_handle') || localStorage.getItem('apex_anon_handle');
    const savedAvatar = localStorage.getItem('apex_user_avatar') || '';
    const user = this.currentUser || (window.apexAmplify ? window.apexAmplify.getCurrentUser() : null);
    if (user) {
      return {
        uid: user.uid,
        name: savedHandle || user.displayName || (user.email ? user.email.split('@')[0] : 'Apex User'),
        email: user.email || '',
        photoURL: savedAvatar || user.photoURL || '',
        isAnon: false
      };
    }
    return {
      uid: localStorage.getItem('apex_anon_uid') || 'guest',
      name: savedHandle || 'Guest Explorer',
      email: '',
      photoURL: savedAvatar,
      isAnon: true
    };
  }

  updateAnonBadge() {
    const display = document.getElementById('chat-handle-display');
    if (display) {
      display.textContent = this.getSenderIdentity().name;
    }
  }

  handleAuthUpdate() {
    this.updateAnonBadge();
    if (this.adminTabBtn) {
      this.adminTabBtn.style.display = this.isAdminUser() ? 'inline-flex' : 'none';
    }
    this.renderRoomsList();
    if (!this._activeMessagesFetch) {
      this.loadAndRenderMessages(this.activeRoomId);
    }
  }

  switchSocialTab(tab) {
    this.activeTab = tab;
    document.querySelectorAll('.social-nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-social-tab') === tab);
    });
    if (this.chatSection) this.chatSection.style.display = tab === 'chat' ? 'flex' : 'none';
    if (this.notesFeed) this.notesFeed.style.display = tab === 'feed' ? 'block' : 'none';
    if (this.sharedSongsFeed) this.sharedSongsFeed.style.display = tab === 'music' ? 'block' : 'none';
    if (this.adminUsersView) {
      this.adminUsersView.style.display = tab === 'admin_users' ? 'block' : 'none';
      if (tab === 'admin_users') this.renderAdminUsersList();
    }
    if (tab === 'feed') this.startNotesListener();
    if (tab === 'music') this.startSharedSongsListener();
  }

  // ─────────────────────────────────────────────
  // Rooms & Channels
  // ─────────────────────────────────────────────
  startRoomsListener() {
    this.roomsList = window.apexAmplify ? window.apexAmplify.listRooms() : [this.activeRoomData];
    this.renderRoomsList();
  }

  renderRoomsList() {
    if (!this.roomsListContainer || !this.directListContainer) return;
    this.roomsList = window.apexAmplify ? window.apexAmplify.listRooms() : [this.activeRoomData];
    this.roomsListContainer.innerHTML = '';
    this.directListContainer.innerHTML = '';

    const groups = this.roomsList.filter((r) => r.type !== 'direct');
    const directs = this.roomsList.filter((r) => r.type === 'direct');

    if (groups.length === 0) {
      this.roomsListContainer.innerHTML = '<p style="font-size:11px;color:var(--text-dim);text-align:center;padding:12px 0;">No groups available.</p>';
    } else {
      groups.forEach((r) => this.roomsListContainer.appendChild(this.createRoomListItem(r)));
    }

    if (directs.length === 0) {
      this.directListContainer.innerHTML = '<p style="font-size:11px;color:var(--text-dim);text-align:center;padding:12px 0;">Guest Demo Mode • Lounge Active</p>';
    } else {
      directs.forEach((r) => this.directListContainer.appendChild(this.createRoomListItem(r)));
    }
  }

  createRoomListItem(room) {
    const isSelected = this.activeRoomId === room.id;
    const div = document.createElement('div');
    div.className = `chat-room-item ${isSelected ? 'active' : ''}`;
    div.style.cssText = `
      display:flex; align-items:center; gap:10px; padding:10px 12px;
      border-radius:var(--radius-md); cursor:pointer; margin-bottom:6px;
      transition:all 0.2s ease;
      background:${isSelected ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.02)'};
      border:1px solid ${isSelected ? '#ffffff' : 'transparent'};
    `;
    const canDelete = room.id !== 'general_lounge' && room.id !== 'announcements';

    div.innerHTML = `
      <div style="width:32px;height:32px;min-width:32px;border-radius:50%;background:#ffffff;color:#000000;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;flex-shrink:0;">
        ${this.escapeHtml(room.icon || '💬')}
      </div>
      <div style="overflow:hidden;flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:600;color:#fff;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;">${this.escapeHtml(room.name)}</div>
        <div style="font-size:11px;color:var(--text-muted);text-overflow:ellipsis;overflow:hidden;white-space:nowrap;margin-top:2px;">${this.escapeHtml(room.lastMessage || 'No messages yet')}</div>
      </div>
      ${canDelete ? `<button type="button" class="btn-delete-room-item" style="background:transparent;border:none;cursor:pointer;color:var(--text-dim);font-size:12px;padding:4px 6px;opacity:0.6;" title="Delete room">🗑️</button>` : ''}
    `;

    div.querySelector('.btn-delete-room-item')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm(`Delete channel "${room.name}"?`)) return;
      window.apexAmplify?.deleteRoom(room.id);
      if (this.activeRoomId === room.id) {
        this.selectRoom(this.roomsList.find((r) => r.id === 'general_lounge') || this.activeRoomData);
      } else {
        this.renderRoomsList();
      }
    });

    div.addEventListener('click', () => {
      this.selectRoom(room);
      this.showMobileChat();
    });

    return div;
  }

  selectRoom(room) {
    if (!room) return;
    this.activeRoomId = room.id;
    this.activeRoomData = room;

    if (this.chatHeaderTitle) this.chatHeaderTitle.innerText = room.name;
    if (this.chatHeaderSubtitle) this.chatHeaderSubtitle.innerText = room.description || 'Social Lounge';
    if (this.chatHeaderAvatar) this.chatHeaderAvatar.innerText = room.icon || '💬';

    if (this.chatEmptyState) this.chatEmptyState.style.display = 'none';
    if (this.chatActiveWindow) this.chatActiveWindow.style.display = 'flex';

    const noticeBar = document.getElementById('announcements-notice-bar');
    if (this.chatForm) this.chatForm.style.display = 'flex';
    if (noticeBar) noticeBar.style.display = 'none';

    this.renderRoomsList();
    this.startMessagesListener(room.id);
  }

  showMobileChat() {
    if (window.innerWidth <= 768) {
      if (this.chatSidebarPanel) this.chatSidebarPanel.style.display = 'none';
      if (this.chatMainWindow) this.chatMainWindow.style.display = 'flex';
      if (this.mobileBackBtn) this.mobileBackBtn.style.display = 'inline-flex';
    }
  }

  showMobileChannels() {
    if (window.innerWidth <= 768) {
      if (this.chatSidebarPanel) this.chatSidebarPanel.style.display = 'flex';
      if (this.chatMainWindow) this.chatMainWindow.style.display = 'none';
      if (this.mobileBackBtn) this.mobileBackBtn.style.display = 'none';
    }
  }

  toggleSidebar() {
    if (!this.chatSidebarPanel) return;
    if (window.innerWidth <= 768) {
      if (this.chatSidebarPanel.style.display === 'none') this.showMobileChannels();
      else this.showMobileChat();
      return;
    }
    const isCollapsed = this.chatSidebarPanel.classList.toggle('collapsed');
    const toggleIcon = document.getElementById('sidebar-toggle-icon');
    if (toggleIcon) toggleIcon.innerText = isCollapsed ? '▶' : '◀';
  }

  // ─────────────────────────────────────────────
  // Messages Stream (Amplify Message Model + Demo)
  // ─────────────────────────────────────────────
  startMessagesListener(roomId) {
    this.activeRoomId = roomId || 'general_lounge';
    this.loadAndRenderMessages(this.activeRoomId);
  }

  async loadAndRenderMessages(roomId) {
    if (!this.chatMessagesContainer) return;
    const targetRoom = roomId || 'general_lounge';
    if (this._activeMessagesFetch && this._activeMessagesRoom === targetRoom) {
      return this._activeMessagesFetch;
    }

    this._activeMessagesRoom = targetRoom;
    this._activeMessagesFetch = (async () => {
      const isGlobalLounge = targetRoom === 'general_lounge';
      const user = this.currentUser || (window.apexAmplify ? window.apexAmplify.getCurrentUser() : null);

      let messages = [];
      if (isGlobalLounge && window.apexAmplify && typeof window.apexAmplify.listChatMessages === 'function') {
        messages = await window.apexAmplify.listChatMessages('global');
      } else if (window.apexAmplify) {
        messages = await window.apexAmplify.listMessages(targetRoom);
      }
      return { messages, isGlobalLounge, user };
    })();

    let messages, isGlobalLounge, user;
    try {
      ({ messages, isGlobalLounge, user } = await this._activeMessagesFetch);
    } finally {
      this._activeMessagesFetch = null;
    }

    messages.sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
    this._lastLoadedMessages = messages;

    this.chatMessagesContainer.innerHTML = '';

    // Subtle non-blocking prompt in Guest Mode encouraging sign-in for live global chat
    if (isGlobalLounge && !user) {
      const promptBar = document.createElement('div');
      promptBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;margin-bottom:12px;border-radius:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);font-size:11px;color:var(--text-muted);';
      const msgSpan = document.createElement('span');
      msgSpan.textContent = 'Guest Demo Lounge • Messages stay local. Sign in for live global chat.';
      const signInBtn = document.createElement('button');
      signInBtn.type = 'button';
      signInBtn.className = 'btn-ghost';
      signInBtn.textContent = 'Sign In';
      signInBtn.style.cssText = 'padding:3px 10px;font-size:11px;border-radius:12px;white-space:nowrap;border:1px solid rgba(255,255,255,0.25);color:#fff;';
      signInBtn.addEventListener('click', () => window.authManager?.openAuthModal?.());
      promptBar.appendChild(msgSpan);
      promptBar.appendChild(signInBtn);
      this.chatMessagesContainer.appendChild(promptBar);
    }

    if (messages.length === 0) {
      this.chatMessagesContainer.innerHTML += `
        <div style="text-align:center;padding:40px 16px;color:var(--text-muted);">
          <div style="font-size:36px;margin-bottom:10px;">💬</div>
          <h4 style="font-size:15px;font-weight:600;color:#fff;">Start the conversation!</h4>
          <p style="font-size:12px;margin-top:6px;">Type below and press <strong>Enter</strong> to post in the lounge.</p>
        </div>
      `;
      return;
    }

    messages.forEach((msg) => {
      const el = this.createMessageBubbleElement(msg);
      if (el) this.chatMessagesContainer.appendChild(el);
    });

    this.scrollChatToBottom();
  }

  getThemeBadgeInfo(themeId) {
    if (themeId === 'gold') return { label: '⚡ Gold', color: '#fbbf24' };
    if (themeId === 'lavender') return { label: '🌸 Velvet', color: '#f472b6' };
    return { label: '🌌 Obsidian', color: '#cbd5e1' };
  }

  createMessageBubbleElement(msg) {
    if (!msg) return null;
    const myId = this.getSenderIdentity();
    const isMe = msg.senderId === myId.uid || (!msg.senderId && msg.senderName === myId.name);
    const themeInfo = this.getThemeBadgeInfo(msg.theme || 'obsidian');
    const timeFormatted = msg.createdAt
      ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Just now';

    const div = document.createElement('div');
    if (msg.id) div.id = `msg-${msg.id}`;
    div.className = `chat-msg-wrapper ${isMe ? 'is-me' : ''}`;
    div.style.cssText = `
      display:flex; flex-direction:column;
      align-items:${isMe ? 'flex-end' : 'flex-start'};
      margin-bottom:14px; max-width:86%;
      ${isMe ? 'margin-left:auto;' : 'margin-right:auto;'}
    `;

    const senderInitial = (msg.senderName || 'A').charAt(0).toUpperCase();
    const isSticker = msg.attachment && msg.attachment.type === 'sticker';

    const replyHtml = msg.replyTo ? `
      <div class="chat-bubble-reply-quote" style="margin-bottom:6px;padding:5px 9px;background:rgba(255,255,255,0.08);border-left:3px solid #fff;border-radius:6px;font-size:11px;">
        <div style="font-weight:700;color:#fff;">↩️ ${this.escapeHtml(msg.replyTo.senderName || 'Friend')}</div>
        <div style="color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:220px;">${this.escapeHtml(msg.replyTo.text || '[Attachment]')}</div>
      </div>
    ` : '';

    let bodyHtml = '';
    if (isSticker) {
      bodyHtml = `<img src="${this.escapeHtml(msg.attachment.dataUrl)}" style="width:110px;height:110px;object-fit:contain;display:block;" alt="Sticker">`;
    } else if (msg.poll) {
      bodyHtml = this.renderPollHtml(msg);
    } else {
      bodyHtml = `
        ${msg.text || msg.content ? `<div class="chat-msg-text-safe" style="font-size:13px;line-height:1.5;white-space:pre-wrap;word-break:break-word;"></div>` : ''}
        ${msg.attachment && msg.attachment.type === 'image' ? `<img src="${msg.attachment.dataUrl}" style="max-width:260px;border-radius:10px;margin-top:8px;display:block;" alt="${this.escapeHtml(msg.attachment.name || 'Image')}">` : ''}
        ${msg.attachment && msg.attachment.type === 'audio' ? `<audio controls src="${msg.attachment.dataUrl}" style="width:220px;height:32px;margin-top:8px;"></audio>` : ''}
        ${msg.attachment && msg.attachment.type === 'document' ? `<div style="margin-top:6px;font-size:12px;">📎 <a href="${msg.attachment.dataUrl}" download="${this.escapeHtml(msg.attachment.name || 'file')}" style="color:#fff;text-decoration:underline;">${this.escapeHtml(msg.attachment.name || 'Attachment')}</a></div>` : ''}
      `;
    }

    const reactions = msg.reactions || {};
    const reactionKeys = Object.keys(reactions).filter((k) => Array.isArray(reactions[k]) && reactions[k].length > 0);
    const reactionsHtml = reactionKeys.length > 0 ? `
      <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;">
        ${reactionKeys.map((emoji) => `
          <button type="button" class="btn-ghost reaction-pill" data-emoji="${emoji}" style="padding:2px 7px;font-size:11px;border-radius:12px;border:1px solid rgba(255,255,255,0.2);">
            ${emoji} ${reactions[emoji].length}
          </button>
        `).join('')}
      </div>
    ` : '';

    const senderBadge = msg.senderBadge || '';
    const senderBadgeStyle = senderBadge === 'Admin'
      ? 'background:#fbbf24;color:#000;'
      : (senderBadge === 'Verified Campus' ? 'background:#00e676;color:#000;' : 'background:rgba(255,255,255,0.12);color:#e4e4e7;');

    div.innerHTML = `
      <div class="chat-msg-actions">
        <button type="button" class="chat-action-btn btn-trigger-react" title="React">😀+</button>
        <button type="button" class="chat-action-btn btn-trigger-reply" title="Reply">↩️</button>
        ${isMe && !msg.poll ? `<button type="button" class="chat-action-btn btn-edit-chat-msg" title="Edit">✏️</button>` : ''}
        ${isMe || this.isAdminUser() ? `<button type="button" class="chat-action-btn btn-delete-chat-msg" style="color:#ff4d4d;" title="Delete">🗑️</button>` : ''}
      </div>

      <div class="chat-reaction-dock" style="${isMe ? 'right:0;' : 'left:0;'}">
        ${['❤️', '😂', '👍', '🔥', '😮', '😢'].map((e) => `<button type="button" class="reaction-emoji-btn" data-emoji="${e}">${e}</button>`).join('')}
      </div>

      ${!isMe ? `
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;margin-left:2px;">
          <div class="chat-sender-avatar" style="width:22px;height:22px;min-width:22px;font-size:10px;">${senderInitial}</div>
          <span style="font-size:11px;font-weight:700;color:#fff;">${this.escapeHtml(msg.senderName || 'Guest')}</span>
          ${senderBadge ? `<span style="font-size:9px;font-weight:700;padding:1px 6px;border-radius:8px;${senderBadgeStyle}">${this.escapeHtml(senderBadge)}</span>` : `<span style="font-size:9px;padding:1px 6px;border-radius:8px;background:rgba(255,255,255,0.08);color:${themeInfo.color};">${themeInfo.label}</span>`}
        </div>
      ` : ''}

      <div class="chat-bubble-content" style="padding:${isSticker ? '4px' : '10px 14px'};border-radius:14px;background:${isSticker ? 'transparent' : (isMe ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)')};border:${isSticker ? 'none' : '1px solid rgba(255,255,255,0.12)'};color:#fff;">
        ${replyHtml}
        ${bodyHtml}
        <div style="display:flex;justify-content:flex-end;align-items:center;gap:6px;margin-top:4px;font-size:10px;color:var(--text-dim);">
          ${msg.edited ? '<span>(edited)</span>' : ''}
          <span>${timeFormatted}</span>
        </div>
      </div>
      ${reactionsHtml}
    `;

    // Safe XSS-proof message content rendering via textContent (never innerHTML)
    const safeTextEl = div.querySelector('.chat-msg-text-safe');
    if (safeTextEl) {
      safeTextEl.textContent = msg.content || msg.text || '';
    }

    // Wire action handlers
    div.querySelector('.btn-trigger-react')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const dock = div.querySelector('.chat-reaction-dock');
      const active = dock.classList.contains('active');
      document.querySelectorAll('.chat-reaction-dock.active').forEach((d) => d.classList.remove('active'));
      if (!active) {
        dock.classList.add('active');
        div.classList.add('reacting');
      }
    });

    div.querySelectorAll('.reaction-emoji-btn, .reaction-pill').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleReaction(msg.id, btn.getAttribute('data-emoji'));
      });
    });

    div.querySelector('.btn-trigger-reply')?.addEventListener('click', () => {
      this.replyingTo = { id: msg.id, senderName: msg.senderName, text: msg.text || '[Attachment]' };
      if (this.replyPreview) this.replyPreview.style.display = 'flex';
      if (this.replyPreviewSender) this.replyPreviewSender.textContent = msg.senderName || 'Friend';
      if (this.replyPreviewText) this.replyPreviewText.textContent = msg.text || '[Attachment]';
      this.chatInput?.focus();
    });

    div.querySelector('.btn-edit-chat-msg')?.addEventListener('click', () => {
      document.getElementById('edit-message-id').value = msg.id;
      document.getElementById('edit-message-text-input').value = msg.text || '';
      this.editMessageModal?.classList.add('active');
    });

    div.querySelector('.btn-delete-chat-msg')?.addEventListener('click', () => {
      if (!confirm('Delete this message?')) return;
      if ((this.activeRoomId || 'general_lounge') === 'general_lounge' && window.apexAmplify?.deleteChatMessage) {
        window.apexAmplify.deleteChatMessage(msg.id, this.activeRoomId);
      } else {
        window.apexAmplify?.deleteMessage(this.activeRoomId, msg.id);
      }
    });

    div.querySelectorAll('.poll-option-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-opt-idx'), 10);
        this.votePoll(msg.id, idx);
      });
    });

    return div;
  }

  renderPollHtml(msg) {
    const poll = msg.poll;
    const total = (poll.options || []).reduce((sum, o) => sum + (Array.isArray(o.votes) ? o.votes.length : 0), 0);
    return `
      <div style="min-width:220px;">
        <div style="font-size:13px;font-weight:700;margin-bottom:8px;">📊 ${this.escapeHtml(poll.question)}</div>
        ${(poll.options || []).map((opt, idx) => {
          const count = Array.isArray(opt.votes) ? opt.votes.length : 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return `
            <button type="button" class="poll-option-btn btn-ghost" data-opt-idx="${idx}" style="width:100%;text-align:left;padding:6px 10px;margin-bottom:5px;border-radius:8px;position:relative;overflow:hidden;border:1px solid rgba(255,255,255,0.18);">
              <span style="position:relative;z-index:1;display:flex;justify-content:space-between;font-size:12px;">
                <span>${this.escapeHtml(opt.text)}</span>
                <strong>${pct}%</strong>
              </span>
              <span style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:rgba(255,255,255,0.14);z-index:0;"></span>
            </button>
          `;
        }).join('')}
        <div style="font-size:10px;color:var(--text-dim);margin-top:4px;">${total} vote${total === 1 ? '' : 's'}</div>
      </div>
    `;
  }

  toggleReaction(msgId, emoji) {
    const uid = this.getSenderIdentity().uid;
    window.apexAmplify?.updateMessage(this.activeRoomId, msgId, (m) => {
      const reactions = m.reactions || {};
      const list = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
      const idx = list.indexOf(uid);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(uid);
      reactions[emoji] = list;
      return { ...m, reactions };
    });
  }

  votePoll(msgId, optIdx) {
    const uid = this.getSenderIdentity().uid;
    window.apexAmplify?.updateMessage(this.activeRoomId, msgId, (m) => {
      if (!m.poll || !Array.isArray(m.poll.options)) return m;
      const options = m.poll.options.map((opt, idx) => {
        const votes = Array.isArray(opt.votes) ? opt.votes.filter((v) => v !== uid) : [];
        if (idx === optIdx) votes.push(uid);
        return { ...opt, votes };
      });
      return { ...m, poll: { ...m.poll, options } };
    });
  }

  async sendMessage() {
    const text = this.chatInput ? this.chatInput.value.trim() : '';
    const attachment = this.pendingAttachment;
    if (!text && !attachment) return;

    // 500-character limit guardrail
    if (text.length > 500) {
      this.showToast('Messages are limited to 500 characters.', 'error');
      return;
    }

    // Client-side rate limit: 1 message per 2 seconds
    const now = Date.now();
    if (this._lastMessageSentAt && (now - this._lastMessageSentAt) < 2000) {
      this.showToast('Slow down! Please wait 2 seconds between messages.', 'info');
      return;
    }
    this._lastMessageSentAt = now;

    const sender = this.getSenderIdentity();
    const theme = document.documentElement.getAttribute('data-theme') || 'obsidian';

    if (this.chatInput) {
      this.chatInput.value = '';
      this.chatInput.style.height = '40px';
    }
    this.clearAttachment();

    const roomId = this.activeRoomId || 'general_lounge';
    const replyTo = this.replyingTo;
    this.clearReply();

    if (roomId === 'general_lounge' && window.apexAmplify?.createChatMessage) {
      await window.apexAmplify.createChatMessage({
        channel: 'global',
        roomId,
        content: text,
        attachment,
        replyTo
      });
    } else if (window.apexAmplify) {
      await window.apexAmplify.createMessage({
        roomId,
        senderId: sender.uid,
        senderName: sender.name,
        text,
        theme,
        attachment,
        replyTo
      });
    }
    this.chatInput?.focus();
  }

  clearReply() {
    this.replyingTo = null;
    if (this.replyPreview) this.replyPreview.style.display = 'none';
  }

  clearAttachment() {
    this.pendingAttachment = null;
    if (this.chatFileInput) this.chatFileInput.value = '';
    if (this.chatAttachmentPreview) this.chatAttachmentPreview.style.display = 'none';
  }

  handleChatFileSelected(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this.showToast('Please select a file under 2 MB in Guest Demo Mode.', 'error');
      this.clearAttachment();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const isImage = file.type.startsWith('image/');
      const isAudio = file.type.startsWith('audio/');
      this.pendingAttachment = {
        name: file.name,
        type: isImage ? 'image' : (isAudio ? 'audio' : 'document'),
        dataUrl: reader.result
      };
      if (this.attachmentPreviewName) this.attachmentPreviewName.textContent = `📎 ${file.name}`;
      if (this.chatAttachmentPreview) this.chatAttachmentPreview.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  }

  clearCurrentChat() {
    if (!confirm('Clear all messages in this channel?')) return;
    window.apexAmplify?.clearRoomMessages(this.activeRoomId);
  }

  scrollChatToBottom() {
    if (this.chatMessagesContainer) {
      setTimeout(() => {
        this.chatMessagesContainer.scrollTop = this.chatMessagesContainer.scrollHeight;
      }, 40);
    }
  }

  // ─────────────────────────────────────────────
  // Emoji & Sticker Picker
  // ─────────────────────────────────────────────
  initEmojiPicker() {
    const btnEmoji = document.getElementById('btn-chat-emoji');
    const picker = document.getElementById('chat-emoji-picker');
    const grid = document.getElementById('chat-emoji-grid');
    const tabEmojis = document.getElementById('tab-picker-emojis');
    const tabStickers = document.getElementById('tab-picker-stickers');
    const viewEmojis = document.getElementById('picker-view-emojis');
    const viewStickers = document.getElementById('picker-view-stickers');
    if (!btnEmoji || !picker || !grid) return;

    const emojis = ['😀', '😂', '🥰', '😎', '🔥', '🚀', '✨', '💡', '🎉', '❤️', '👍', '👏', '🙏', '💯', '⚡', '🌌', '🌸', '🦇', '📚', '💻', '🎧'];
    grid.innerHTML = '';
    emojis.forEach((em) => {
      const span = document.createElement('span');
      span.textContent = em;
      span.style.cursor = 'pointer';
      span.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.chatInput) {
          this.chatInput.value += em;
          this.chatInput.focus();
        }
        picker.style.display = 'none';
      });
      grid.appendChild(span);
    });

    tabEmojis?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (viewEmojis) viewEmojis.style.display = 'block';
      if (viewStickers) viewStickers.style.display = 'none';
    });
    tabStickers?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (viewEmojis) viewEmojis.style.display = 'none';
      if (viewStickers) viewStickers.style.display = 'block';
    });

    btnEmoji.addEventListener('click', (e) => {
      e.stopPropagation();
      picker.style.display = picker.style.display === 'block' ? 'none' : 'block';
    });
    document.addEventListener('click', (e) => {
      if (!picker.contains(e.target) && e.target !== btnEmoji) {
        picker.style.display = 'none';
      }
    });

    this.renderStickersGrid();
  }

  renderStickersGrid() {
    const grid = document.getElementById('chat-stickers-grid');
    const picker = document.getElementById('chat-emoji-picker');
    if (!grid) return;

    const stickers = ['🔥', '🚀', '✨', '😎', '👑', '🤖', '🎧', '🎉'];

    grid.innerHTML = '';
    stickers.forEach((emoji) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = emoji;
      btn.style.cssText = 'width:56px;height:56px;font-size:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:none;border-radius:8px;background:rgba(255,255,255,0.06);';
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const sender = this.getSenderIdentity();
        await window.apexAmplify?.createMessage({
          roomId: this.activeRoomId,
          senderId: sender.uid,
          senderName: sender.name,
          text: emoji,
          theme: document.documentElement.getAttribute('data-theme') || 'obsidian'
        });
        if (picker) picker.style.display = 'none';
      });
      grid.appendChild(btn);
    });
  }

  // ─────────────────────────────────────────────
  // Notifications
  // ─────────────────────────────────────────────
  updateNotificationsUI() {
    const btn = document.getElementById('btn-chat-notifications');
    if (!btn) return;
    const enabled = localStorage.getItem('apex_chat_notifications') !== 'false';
    btn.innerHTML = enabled ? '🔊 Sound: <strong>ON</strong>' : '🔇 Sound: <strong>OFF</strong>';
  }

  toggleNotifications() {
    const enabled = localStorage.getItem('apex_chat_notifications') !== 'false';
    localStorage.setItem('apex_chat_notifications', enabled ? 'false' : 'true');
    this.updateNotificationsUI();
  }

  // ─────────────────────────────────────────────
  // Modals (Profile, Alias, Group, DM, Poll, Edit, Post)
  // ─────────────────────────────────────────────
  initProfileModal() {
    document.querySelectorAll('[data-close="modal-profile-photo"]').forEach((b) => {
      b.addEventListener('click', () => this.closeProfileModal());
    });

    const uploadBtn = document.getElementById('btn-upload-custom-avatar');
    const fileInput = document.getElementById('profile-photo-file-input');
    uploadBtn?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        this._tempAvatarUrl = reader.result;
        this.renderProfilePreviewAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btn-remove-avatar')?.addEventListener('click', () => {
      this._tempAvatarUrl = '';
      this.renderProfilePreviewAvatar('');
    });

    document.getElementById('btn-profile-random-handle')?.addEventListener('click', () => {
      const inp = document.getElementById('profile-custom-handle-input');
      if (inp) inp.value = this.generateRandomAlias();
    });

    document.getElementById('btn-save-profile-modal')?.addEventListener('click', () => this.saveProfileModal());
  }

  renderProfilePreviewAvatar(url) {
    const prev = document.getElementById('profile-modal-avatar-preview');
    if (!prev) return;
    prev.innerHTML = url ? `<img src="${url}" style="width:100%;height:100%;object-fit:cover;">` : '<span>👤</span>';
  }

  openProfileModal() {
    this._tempAvatarUrl = localStorage.getItem('apex_user_avatar') || '';
    this.renderProfilePreviewAvatar(this._tempAvatarUrl);
    const inp = document.getElementById('profile-custom-handle-input');
    if (inp) inp.value = this.getSenderIdentity().name;
    window.authManager?.updateCollegeEmailBoxUI?.();
    this.profileModal?.classList.add('active');
  }

  closeProfileModal() {
    this.profileModal?.classList.remove('active');
  }

  async saveProfileModal() {
    const inp = document.getElementById('profile-custom-handle-input');
    const newHandle = inp ? inp.value.trim() : '';
    if (newHandle) {
      localStorage.setItem('apex_chat_handle', newHandle);
      localStorage.setItem('apex_anon_handle', newHandle);
    }
    localStorage.setItem('apex_user_avatar', this._tempAvatarUrl || '');
    if (this.currentUser && window.apexAmplify) {
      await window.apexAmplify.updateProfile({ displayName: newHandle, photoURL: this._tempAvatarUrl || '' });
    }
    this.updateAnonBadge();
    this.closeProfileModal();
    this.showToast('Profile updated!', 'success');
  }

  initAliasModal() {
    document.querySelectorAll('[data-close="modal-change-alias"]').forEach((b) => {
      b.addEventListener('click', () => this.aliasModal?.classList.remove('active'));
    });
    document.getElementById('btn-randomize-alias')?.addEventListener('click', () => {
      const inp = document.getElementById('custom-alias-input');
      if (inp) inp.value = this.generateRandomAlias();
    });
    document.getElementById('btn-save-alias')?.addEventListener('click', () => {
      const val = document.getElementById('custom-alias-input')?.value.trim();
      if (val) {
        localStorage.setItem('apex_chat_handle', val);
        localStorage.setItem('apex_anon_handle', val);
        this.updateAnonBadge();
      }
      this.aliasModal?.classList.remove('active');
    });
  }

  initGroupModal() {
    document.getElementById('btn-open-create-group-modal')?.addEventListener('click', () => this.openCreateGroupModal());
    document.querySelectorAll('[data-close="modal-create-group"]').forEach((b) => {
      b.addEventListener('click', () => this.createGroupModal?.classList.remove('active'));
    });
    this.createGroupForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('group-name-input')?.value.trim();
      const icon = document.getElementById('group-icon-input')?.value.trim() || '👥';
      const desc = document.getElementById('group-desc-input')?.value.trim() || 'Community channel';
      if (!name) return;
      const room = {
        id: `room_${Date.now()}`,
        name: `${icon} ${name}`,
        icon,
        description: desc,
        type: 'group',
        lastMessage: 'Channel created',
        lastMessageSender: this.getSenderIdentity().name,
        lastMessageTime: new Date().toISOString()
      };
      window.apexAmplify?.saveRoom(room);
      this.createGroupForm.reset();
      this.createGroupModal?.classList.remove('active');
      this.selectRoom(room);
    });
  }

  openCreateGroupModal() {
    this.createGroupModal?.classList.add('active');
  }

  initDmModal() {
    document.getElementById('btn-open-dm-modal')?.addEventListener('click', () => this.openStartDmModal());
    document.querySelectorAll('[data-close="modal-start-dm"]').forEach((b) => {
      b.addEventListener('click', () => this.startDmModal?.classList.remove('active'));
    });
  }

  openStartDmModal() {
    const list = document.getElementById('dm-friends-picker-list');
    if (list) {
      list.innerHTML = `<p style="font-size:12px;color:var(--text-muted);text-align:center;padding:20px;">Connect AWS Amplify Auth & AppSync to message other registered users privately.</p>`;
    }
    this.startDmModal?.classList.add('active');
  }

  initPollHandlers() {
    document.querySelectorAll('[data-close="modal-create-poll"]').forEach((b) => {
      b.addEventListener('click', () => this.createPollModal?.classList.remove('active'));
    });
    document.getElementById('btn-add-poll-option')?.addEventListener('click', () => {
      const container = document.getElementById('poll-options-inputs-list');
      if (!container || container.querySelectorAll('.poll-opt-input').length >= 5) return;
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'form-control poll-opt-input';
      inp.placeholder = `Option ${container.querySelectorAll('.poll-opt-input').length + 1}`;
      container.appendChild(inp);
    });
    document.getElementById('form-create-poll')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const question = document.getElementById('poll-question-input')?.value.trim();
      const opts = Array.from(document.querySelectorAll('.poll-opt-input'))
        .map((i) => i.value.trim())
        .filter(Boolean)
        .map((text) => ({ text, votes: [] }));
      if (!question || opts.length < 2) return;
      const sender = this.getSenderIdentity();
      await window.apexAmplify?.createMessage({
        roomId: this.activeRoomId,
        senderId: sender.uid,
        senderName: sender.name,
        text: `📊 Poll: ${question}`,
        theme: document.documentElement.getAttribute('data-theme') || 'obsidian',
        poll: { question, options: opts }
      });
      e.target.reset();
      this.createPollModal?.classList.remove('active');
    });
  }

  openCreatePollModal() {
    this.createPollModal?.classList.add('active');
  }

  initEditMessageHandlers() {
    document.querySelectorAll('[data-close="modal-edit-message"]').forEach((b) => {
      b.addEventListener('click', () => this.editMessageModal?.classList.remove('active'));
    });
    document.getElementById('form-edit-message')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-message-id')?.value;
      const text = document.getElementById('edit-message-text-input')?.value.trim();
      if (!id || !text) return;
      window.apexAmplify?.updateMessage(this.activeRoomId, id, (m) => ({ ...m, text, edited: true }));
      this.editMessageModal?.classList.remove('active');
    });
  }

  initPostModal() {
    document.getElementById('btn-open-social-post-modal')?.addEventListener('click', () => this.postModal?.classList.add('active'));
    document.querySelectorAll('[data-close="modal-social-post"]').forEach((b) => {
      b.addEventListener('click', () => this.postModal?.classList.remove('active'));
    });
    this.postForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('social-post-title')?.value.trim() || '';
      const content = document.getElementById('social-post-content')?.value.trim() || '';
      if (!title && !content) return;
      const sender = this.getSenderIdentity();
      window.apexAmplify?.addSharedNote({
        title,
        content,
        authorId: sender.uid,
        authorName: sender.name
      });
      this.postForm.reset();
      this.postModal?.classList.remove('active');
      this.switchSocialTab('feed');
    });
  }

  initFriendsModal() {
    document.getElementById('btn-open-friend-requests-modal')?.addEventListener('click', () => {
      const list = document.getElementById('discover-users-list');
      if (list) {
        list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;font-size:13px;">Community directory activates automatically when AWS Amplify Auth is connected.</p>';
      }
      this.friendsModal?.classList.add('active');
    });
    document.querySelectorAll('[data-close="modal-friend-requests"]').forEach((b) => {
      b.addEventListener('click', () => this.friendsModal?.classList.remove('active'));
    });
  }

  initFeedbackModal() {
    document.getElementById('btn-open-feedback-from-announcements')?.addEventListener('click', () => {
      this.feedbackModal?.classList.add('active');
    });
    document.querySelectorAll('[data-close="modal-feedback-bug"]').forEach((b) => {
      b.addEventListener('click', () => this.feedbackModal?.classList.remove('active'));
    });
    document.getElementById('form-feedback-bug')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.feedbackModal?.classList.remove('active');
      e.target.reset();
      this.showToast('Feedback recorded locally! Thank you.', 'success');
    });
  }

  // ─────────────────────────────────────────────
  // Shared Notes & Music Feeds
  // ─────────────────────────────────────────────
  startNotesListener() {
    const notes = window.apexAmplify ? window.apexAmplify.listSharedNotes() : [];
    this.renderNotesFeed(notes);
  }

  renderNotesFeed(notes) {
    if (!this.notesFeed) return;
    if (!notes || notes.length === 0) {
      this.notesFeed.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="font-size:40px;margin-bottom:12px;">📝</div>
          <h4 style="font-size:16px;font-weight:600;color:#fff;">No Shared Posts Yet</h4>
          <p style="font-size:13px;max-width:400px;margin:8px auto;">Click <strong>Share Post</strong> to post study notes or links!</p>
        </div>
      `;
      return;
    }

    const myId = this.getSenderIdentity();
    this.notesFeed.innerHTML = '';
    notes.forEach((note) => {
      const card = document.createElement('div');
      card.className = 'glass-card';
      card.style.marginBottom = '16px';
      card.style.padding = '18px';
      const canDelete = note.authorId === myId.uid || this.isAdminUser();
      const dateStr = note.createdAt ? new Date(note.createdAt).toLocaleString() : 'Recently';

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:34px;height:34px;border-radius:50%;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;font-weight:700;">${(note.authorName || 'A').charAt(0).toUpperCase()}</div>
            <div>
              <div style="font-size:13px;font-weight:600;color:#fff;">${this.escapeHtml(note.authorName || 'Friend')}</div>
              <div style="font-size:11px;color:var(--text-muted);">${dateStr}</div>
            </div>
          </div>
          ${canDelete ? `<button class="btn-ghost btn-del-note" style="padding:2px 6px;font-size:11px;color:var(--accent-red);">✕</button>` : ''}
        </div>
        ${note.title ? `<h4 style="font-size:15px;font-weight:700;color:#fff;margin-bottom:6px;">${this.escapeHtml(note.title)}</h4>` : ''}
        <div style="font-size:13px;color:var(--text-main);line-height:1.5;white-space:pre-wrap;">${this.escapeHtml(note.content || '')}</div>
      `;
      card.querySelector('.btn-del-note')?.addEventListener('click', () => {
        window.apexAmplify?.deleteSharedNote(note.id);
        this.startNotesListener();
      });
      this.notesFeed.appendChild(card);
    });
  }

  startSharedSongsListener() {
    const songs = window.apexAmplify ? window.apexAmplify.listSharedSongs() : [];
    this.renderSharedSongsFeed(songs);
  }

  renderSharedSongsFeed(songs) {
    if (!this.sharedSongsFeed) return;
    if (!songs || songs.length === 0) {
      this.sharedSongsFeed.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--text-muted);">
          <div style="font-size:40px;margin-bottom:12px;">🎵</div>
          <h4 style="font-size:16px;font-weight:600;color:#fff;">No Shared Songs Yet</h4>
          <p style="font-size:13px;max-width:400px;margin:8px auto;">Go to <strong>Songs & Audio</strong> and click <strong>📤 Share</strong> to feature a track here.</p>
        </div>
      `;
      return;
    }

    const myId = this.getSenderIdentity();
    this.sharedSongsFeed.innerHTML = '';
    songs.forEach((song) => {
      const card = document.createElement('div');
      card.className = 'glass-card';
      card.style.marginBottom = '14px';
      card.style.padding = '16px';
      const canDelete = song.authorId === myId.uid || this.isAdminUser();

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:36px;height:36px;border-radius:50%;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;font-size:16px;">🎵</div>
            <div>
              <div style="font-size:14px;font-weight:700;color:#fff;">${this.escapeHtml(song.title)}</div>
              <div style="font-size:11px;color:var(--text-muted);">Shared by ${this.escapeHtml(song.authorName || 'Friend')}</div>
            </div>
          </div>
          ${canDelete ? `<button class="btn-ghost btn-del-song" style="padding:2px 6px;font-size:11px;color:var(--accent-red);">✕</button>` : ''}
        </div>
        ${song.audioUrl ? `<audio controls src="${song.audioUrl}" style="width:100%;height:32px;border-radius:var(--radius-sm);"></audio>` : ''}
      `;
      card.querySelector('.btn-del-song')?.addEventListener('click', () => {
        window.apexAmplify?.deleteSharedSong(song.id);
        this.startSharedSongsListener();
      });
      this.sharedSongsFeed.appendChild(card);
    });
  }

  renderAdminUsersList() {
    if (!this.adminUsersView) return;
    this.adminUsersView.innerHTML = `
      <div class="glass-panel">
        <h3 style="font-size:18px;font-weight:700;color:#fff;margin-bottom:8px;">AWS Amplify Admin View</h3>
        <p style="font-size:13px;color:var(--text-muted);">Manage users and moderation directly inside the AWS Amplify Console once deployed.</p>
      </div>
    `;
  }

  showToast(message, type = 'info') {
    const existing = document.getElementById('apex-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'apex-toast';
    toast.textContent = message;
    const bg = type === 'success' ? '#059669' : (type === 'error' ? '#dc2626' : '#334155');
    toast.style.cssText = `
      position:fixed; bottom:24px; left:50%; transform:translateX(-50%);
      background:${bg}; color:#fff; padding:10px 18px; border-radius:20px;
      font-size:13px; font-weight:600; z-index:999999;
      box-shadow:0 8px 24px rgba(0,0,0,0.4);
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

window.socialModule = new SocialModule();
