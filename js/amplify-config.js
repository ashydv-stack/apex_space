/**
 * Apex Space - AWS Amplify Gen 2 Client Bridge & Guest/Demo Mode Engine
 *
 * Connects the Vanilla JS frontend to AWS Amplify Gen 2 resources:
 *   - Auth:    Cognito Email/Password (amplify/auth/resource.ts)
 *   - Data:    AppSync GraphQL models (amplify/data/resource.ts):
 *                * Message (id, senderName, text, theme, createdAt)
 *                * LeaderboardEntry (id, username, githubScore, leetcodeScore, hackerrankScore, tryhackmeScore, apexScore, updatedAt)
 *                * UserBackup (id, owner, backupKey, updatedAt)
 *   - Storage: S3 bucket apexSpaceBackups scoped to backups/{entity_id}/*
 *
 * Frictionless Guest / Demo Mode:
 *   When `window.AMPLIFY_OUTPUTS` is not injected (local preview / first visit),
 *   the app runs immediately with pre-seeded demo data, zero login wall, zero
 *   network 404s, and zero console errors.
 */

(function () {
  'use strict';

  // Safe default so admin role checks never throw on undefined
  window.ADMIN_EMAIL = window.ADMIN_EMAIL || '';

  const DEMO_STORAGE_KEYS = {
    seeded: 'apex_demo_seeded',
    messages: 'apex_amplify_demo_messages_v1',
    rooms: 'apex_amplify_demo_rooms_v1',
    leaderboard: 'apex_amplify_demo_leaderboard_v1',
    backups: 'apex_amplify_demo_backups_v1',
    sharedNotes: 'apex_amplify_demo_shared_notes_v1',
    sharedSongs: 'apex_amplify_demo_shared_songs_v1',
    libraryUploads: 'apex_amplify_demo_library_uploads_v1',
    sessionUser: 'apex_amplify_demo_user_v1'
  };

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function safeJsonSave(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function isoMinutesAgo(minutes) {
    return new Date(Date.now() - minutes * 60 * 1000).toISOString();
  }

  function getDefaultDemoMessages() {
    return [
      {
        id: 'demo_msg_1',
        roomId: 'general_lounge',
        senderId: 'demo_aria',
        senderName: 'Aria Vance',
        text: 'Welcome to the Apex Space Social Lounge! Try switching themes (Obsidian, Gold Horizon, Velvet Pink) to see your AI companion transform.',
        theme: 'obsidian',
        createdAt: isoMinutesAgo(48)
      },
      {
        id: 'demo_msg_2',
        roomId: 'general_lounge',
        senderId: 'demo_kabir',
        senderName: 'Kabir Mehta',
        text: 'Just finished 3 LeetCode Mediums on Graphs and logged my study streak 🔥 Anyone grinding System Design tonight?',
        theme: 'gold',
        createdAt: isoMinutesAgo(27)
      },
      {
        id: 'demo_msg_3',
        roomId: 'general_lounge',
        senderId: 'demo_maya',
        senderName: 'Maya Lin',
        text: 'Listening to lo-fi beats on the Web Audio vinyl player while reviewing OS notes. Zero distractions, pure flow ✨',
        theme: 'lavender',
        createdAt: isoMinutesAgo(14)
      },
      {
        id: 'demo_msg_4',
        roomId: 'general_lounge',
        senderId: 'demo_system',
        senderName: 'Apex Space',
        text: 'You are exploring in Guest Demo Mode — no login required! Messages posted here persist locally until you connect an AWS Amplify backend.',
        theme: 'obsidian',
        createdAt: isoMinutesAgo(5)
      },
      {
        id: 'demo_ann_1',
        roomId: 'announcements',
        senderId: 'demo_system',
        senderName: 'Apex Space',
        text: 'Apex Space is now powered by AWS Amplify Gen 2 (Cognito + AppSync + S3 apexSpaceBackups) with a privacy-first IndexedDB engine.',
        theme: 'obsidian',
        createdAt: isoMinutesAgo(120)
      }
    ];
  }

  function getDefaultDemoRooms() {
    return [
      {
        id: 'general_lounge',
        name: '🌐 General Lounge',
        description: 'Public community hangout for all Apex Space friends',
        type: 'group',
        icon: '🌐',
        createdBy: 'system',
        createdByName: 'Apex Space',
        members: ['all'],
        lastMessage: 'You are exploring in Guest Demo Mode — no login required!',
        lastMessageSender: 'Apex Space',
        lastMessageTime: isoMinutesAgo(5),
        createdAt: isoMinutesAgo(1440)
      },
      {
        id: 'announcements',
        name: '📢 Official Announcements',
        description: 'Official announcements and Amplify Gen 2 updates.',
        type: 'group',
        icon: '📢',
        createdBy: 'system',
        createdByName: 'Apex Space',
        members: ['all'],
        lastMessage: 'Apex Space is now powered by AWS Amplify Gen 2!',
        lastMessageSender: 'Apex Space',
        lastMessageTime: isoMinutesAgo(120),
        createdAt: isoMinutesAgo(2880)
      }
    ];
  }

  function getDefaultDemoLeaderboard() {
    return [
      {
        id: 'demo_lb_1',
        username: 'Aria Vance',
        collegeDomain: 'mit.edu',
        githubScore: 420,
        leetcodeScore: 1450,
        hackerrankScore: 280,
        tryhackmeScore: 360,
        streakDays: 21,
        apexScore: 2930,
        github: 'aria-vance',
        leetcode: 'ariavance',
        hackerrank: 'ariavance',
        tryhackme: 'ariavance',
        updatedAt: isoMinutesAgo(30)
      },
      {
        id: 'demo_lb_2',
        username: 'Kabir Mehta',
        collegeDomain: 'iitd.ac.in',
        githubScore: 360,
        leetcodeScore: 1210,
        hackerrankScore: 240,
        tryhackmeScore: 270,
        streakDays: 14,
        apexScore: 2360,
        github: 'kabir-dev',
        leetcode: 'kabirmehta',
        hackerrank: 'kabirmehta',
        tryhackme: 'kabirmehta',
        updatedAt: isoMinutesAgo(75)
      },
      {
        id: 'demo_lb_3',
        username: 'Maya Lin',
        collegeDomain: 'stanford.edu',
        githubScore: 315,
        leetcodeScore: 980,
        hackerrankScore: 210,
        tryhackmeScore: 300,
        streakDays: 12,
        apexScore: 2045,
        github: 'mayalin-code',
        leetcode: 'mayalin',
        hackerrank: 'mayalin',
        tryhackme: 'mayalin',
        updatedAt: isoMinutesAgo(140)
      },
      {
        id: 'demo_lb_4',
        username: 'Rohan Sharma',
        collegeDomain: 'bits-pilani.ac.in',
        githubScore: 255,
        leetcodeScore: 840,
        hackerrankScore: 190,
        tryhackmeScore: 210,
        streakDays: 9,
        apexScore: 1675,
        github: 'rohan-sh',
        leetcode: 'rohansharma',
        hackerrank: 'rohansharma',
        tryhackme: 'rohansharma',
        updatedAt: isoMinutesAgo(240)
      }
    ];
  }

  function getDefaultDemoSharedNotes() {
    return [
      {
        id: 'demo_post_1',
        title: 'Dynamic Programming Cheat Sheet',
        content: '1. Define the state clearly.\n2. Write the recurrence relation.\n3. Identify base cases.\n4. Memoize top-down, then optimize bottom-up space!',
        authorId: 'demo_kabir',
        authorName: 'Kabir Mehta',
        createdAt: isoMinutesAgo(180)
      },
      {
        id: 'demo_post_2',
        title: 'AWS Amplify Gen 2 Quick Notes',
        content: 'Code-first TypeScript backend:\n- amplify/auth/resource.ts (Cognito Email/Password)\n- amplify/data/resource.ts (Message, LeaderboardEntry, UserBackup)\n- amplify/storage/resource.ts (apexSpaceBackups S3 bucket)',
        authorId: 'demo_aria',
        authorName: 'Aria Vance',
        createdAt: isoMinutesAgo(360)
      }
    ];
  }

  class ApexAmplifyClient {
    constructor() {
      this.outputs = window.AMPLIFY_OUTPUTS || null;
      this.isGen3 = Boolean(this.outputs && this.outputs.version === 'gen3' && this.outputs.backendUrl);
      this.backendUrl = this.isGen3 ? String(this.outputs.backendUrl).replace(/\/+$/, '') : '';
      this.isConfigured = Boolean(this.isGen3 || (this.outputs && this.outputs.data && this.outputs.data.url));
      this.mode = this.isGen3 ? 'amplify-gen3' : (this.isConfigured ? 'amplify' : 'guest-demo');
      console.log('[Apex] Cloud Mode:', !!window.AMPLIFY_OUTPUTS, `(${this.mode})`);
      this.authListeners = new Set();
      this.messageListeners = new Set();
      this.demoSeedPromise = null;
      this._inFlightRequests = new Map();

      this.ensureDemoLocalData();
      this.demoSeedPromise = this.seedIndexedDBDemoData();
    }

    dedupeRequest(key, fn) {
      if (this._inFlightRequests.has(key)) {
        return this._inFlightRequests.get(key);
      }
      const p = Promise.resolve()
        .then(fn)
        .finally(() => {
          this._inFlightRequests.delete(key);
        });
      this._inFlightRequests.set(key, p);
      return p;
    }

    isThreePartJwt(token) {
      return typeof token === 'string' && token.trim().split('.').length === 3 && token.trim().startsWith('eyJ');
    }

    extractJwt(data, headers) {
      const candidates = [
        data?.jwt,
        data?.id_token,
        data?.idToken,
        data?.access_token,
        data?.accessToken,
        data?.token,
        data?.session?.jwt,
        data?.session?.id_token,
        data?.session?.idToken,
        data?.session?.access_token,
        data?.session?.accessToken,
        data?.session?.token,
        headers?.get?.('set-auth-jwt'),
        headers?.get?.('x-amplifygen3-jwt')
      ];
      for (const c of candidates) {
        if (this.isThreePartJwt(c)) return c.trim();
      }
      return '';
    }

    async exchangeSessionForJwt(sessionToken) {
      if (!this.isGen3 || !this.backendUrl || !sessionToken) return '';
      return this.dedupeRequest(`jwt:${sessionToken.slice(0, 16)}`, async () => {
        try {
          const headers = { Accept: 'application/json', 'x-amplifygen3-session': sessionToken };
          const publishableKey = this.outputs?.publishableKey || this.publishableKey;
          if (publishableKey) {
            headers.apikey = publishableKey;
            headers['x-publishable-key'] = publishableKey;
          }
          const res = await fetch(`${this.backendUrl}/auth/token`, {
            method: 'GET',
            credentials: 'omit',
            headers
          });
          if (!res.ok) return '';
          const data = await res.json().catch(() => ({}));
          return this.extractJwt(data, res.headers);
        } catch (_) {
          return '';
        }
      });
    }

    configure(outputs) {
      this.outputs = outputs || null;
      this.isGen3 = Boolean(this.outputs && this.outputs.version === 'gen3' && this.outputs.backendUrl);
      this.backendUrl = this.isGen3 ? String(this.outputs.backendUrl).replace(/\/+$/, '') : '';
      this.isConfigured = Boolean(this.isGen3 || (this.outputs && this.outputs.data && this.outputs.data.url));
      this.mode = this.isGen3 ? 'amplify-gen3' : (this.isConfigured ? 'amplify' : 'guest-demo');
    }

    async gen3Fetch(path, options = {}) {
      if (this.mode !== 'amplify-gen3' || !this.backendUrl) {
        throw new Error('Amplify Gen 3 backend URL not configured.');
      }
      const method = String(options.method || 'GET').toUpperCase();
      const headers = { Accept: 'application/json', ...(options.headers || {}) };
      if ((method === 'POST' || method === 'PUT' || method === 'DELETE') && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      // Never allow caller headers to overwrite apikey
      const publishableKey = this.outputs?.publishableKey || this.publishableKey;
      if (publishableKey) {
        headers.apikey = publishableKey;
        headers['x-publishable-key'] = publishableKey;
      }
      // Always remove any non-JWT Authorization header supplied by callers
      const session = this.getCurrentUser();
      const sessionToken = session?.sessionToken || (!this.isThreePartJwt(session?.accessToken) ? session?.accessToken : '') || '';
      const jwtToken = this.isThreePartJwt(session?.idToken)
        ? session.idToken
        : (this.isThreePartJwt(session?.accessToken) ? session.accessToken : '');

      if (sessionToken && !headers['x-amplifygen3-session']) {
        headers['x-amplifygen3-session'] = sessionToken;
      }
      if (jwtToken) {
        headers.Authorization = `Bearer ${jwtToken}`;
      } else if (headers.Authorization && !this.isThreePartJwt(String(headers.Authorization).replace(/^Bearer\s+/i, ''))) {
        delete headers.Authorization;
      }
      const res = await fetch(`${this.backendUrl}${path}`, {
        ...options,
        credentials: 'omit',
        headers
      });
      return res;
    }

    ensureDemoLocalData() {
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.messages)) {
        safeJsonSave(DEMO_STORAGE_KEYS.messages, getDefaultDemoMessages());
      }
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.rooms)) {
        safeJsonSave(DEMO_STORAGE_KEYS.rooms, getDefaultDemoRooms());
      }
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.leaderboard)) {
        safeJsonSave(DEMO_STORAGE_KEYS.leaderboard, getDefaultDemoLeaderboard());
      }
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.sharedNotes)) {
        safeJsonSave(DEMO_STORAGE_KEYS.sharedNotes, getDefaultDemoSharedNotes());
      }
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.sharedSongs)) {
        safeJsonSave(DEMO_STORAGE_KEYS.sharedSongs, []);
      }
      if (!localStorage.getItem(DEMO_STORAGE_KEYS.backups)) {
        safeJsonSave(DEMO_STORAGE_KEYS.backups, []);
      }
    }

    async seedIndexedDBDemoData() {
      if (!window.db || localStorage.getItem(DEMO_STORAGE_KEYS.seeded) === 'true') {
        return false;
      }

      try {
        await window.db.init();

        const toLocalDateKey = (daysAgo = 0) => {
          const d = new Date();
          d.setDate(d.getDate() - daysAgo);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${y}-${m}-${day}`;
        };

        // 1. Seed Personal Diary on PAST dates only (yesterday, 2 days ago, 3 days ago)
        // Never seed today's date so today's diary page starts completely blank.
        const existingDiary = await window.db.getAll('diary');
        if (existingDiary.length === 0) {
          const sampleDiaryEntries = [
            {
              daysAgo: 1,
              title: 'Graph BFS & System Design Prep',
              content: `# Daily Study Log\n\n- Solved **3 LeetCode Mediums** on shortest-path BFS and topological sort.\n- Reviewed **AWS Amplify Gen 2** schema & S3 backup design.\n- Tomorrow: keep today's focus block distraction-free!`
            },
            {
              daysAgo: 2,
              title: 'Operating Systems & Memory Paging',
              content: `## Key Takeaways\n\n- Compared **LRU** vs **Clock** page replacement algorithms.\n- Summarized virtual memory TLB hit-rate math in College Notes.\n- *Evening wind-down:* 30 mins lo-fi vinyl session.`
            },
            {
              daysAgo: 3,
              title: 'Weekly Goal Reset & Sprint Plan',
              content: `### Priorities This Week\n\n- Finish **50 LeetCode Medium** milestone checkpoints.\n- Organize **Computer Science** and **Math** lecture notes.\n- Maintain a consistent daily study streak.`
            }
          ];

          for (const item of sampleDiaryEntries) {
            const dateKey = toLocalDateKey(item.daysAgo);
            const pastDate = new Date();
            pastDate.setDate(pastDate.getDate() - item.daysAgo);
            await window.db.put('diary', {
              date: dateKey,
              title: item.title,
              content: item.content,
              updatedAt: pastDate.toISOString()
            });
          }
        }

        // 2. Seed Study Streak heatmap reflecting the past 3 days (matching sample diary entries)
        const existingStreak = await window.db.getAll('streak');
        if (existingStreak.length === 0) {
          for (const daysAgo of [1, 2, 3]) {
            const d = new Date();
            d.setDate(d.getDate() - daysAgo);
            await window.db.put('streak', {
              date: d.toISOString().split('T')[0],
              activities: ['studied', 'diary']
            });
          }
        }

        // 3. Seed 2 brief College Notes if empty
        const existingNotes = await window.db.getAll('notes');
        if (existingNotes.length === 0) {
          const sampleNotes = [
            {
              title: 'Algorithms — Graph Traversal Quick Sheet',
              subject: 'Computer Science',
              textContent: `# Graph Traversal Quick Sheet\n\n- **BFS (Queue):** Shortest path in unweighted graphs — O(V + E)\n- **DFS (Recursion/Stack):** Cycle detection, topological sort, connected components — O(V + E)\n- **Dijkstra (Min-Heap):** Non-negative weighted shortest path — O((V + E) log V)`
            },
            {
              title: 'Linear Algebra — Eigenvalues & Matrices',
              subject: 'Math',
              textContent: `# Eigenvalues & Eigenvectors\n\n- Characteristic equation: det(A - λI) = 0\n- Trace(A) = sum of eigenvalues\n- Det(A) = product of eigenvalues`
            }
          ];

          for (const note of sampleNotes) {
            await window.db.put('notes', {
              title: note.title,
              subject: note.subject,
              textContent: note.textContent,
              fileBlob: null,
              fileName: null,
              fileType: 'text/plain',
              sizeBytes: note.textContent.length,
              createdAt: new Date().toISOString()
            });
          }
        }

        // 4. Seed starter goals only if empty (powers Local Smart Mode AI responses)
        const existingGoals = await window.db.getAll('goals');
        if (existingGoals.length === 0) {
          await window.db.put('goals', {
            title: 'Complete AWS Amplify Gen 2 Migration',
            description: 'Move Auth, Data, and S3 apexSpaceBackups off legacy services with Guest Demo Mode.',
            progress: 80,
            createdAt: new Date().toISOString()
          });
          await window.db.put('goals', {
            title: 'Solve 50 LeetCode Medium Problems',
            description: 'Focus on Graphs, Dynamic Programming, and Sliding Window patterns.',
            progress: 46,
            createdAt: new Date().toISOString()
          });
        }

        // 5. Seed starter work log entries only if empty
        const existingWork = await window.db.getAll('worklog');
        if (existingWork.length === 0) {
          const todayStr = new Date().toISOString().split('T')[0];
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yStr = yesterday.toISOString().split('T')[0];

          await window.db.put('worklog', {
            title: 'Reviewed System Design & Graph BFS Notes',
            tag: 'college',
            date: todayStr,
            description: 'Summarized shortest-path patterns and practiced 2 timed problems.',
            createdAt: new Date().toISOString()
          });
          await window.db.put('worklog', {
            title: 'Built Local-First IndexedDB Backup Flow',
            tag: 'project',
            date: yStr,
            description: 'Verified export/backup compatibility with S3 backups/{entity_id}/*.',
            createdAt: yesterday.toISOString()
          });
        }

        localStorage.setItem(DEMO_STORAGE_KEYS.seeded, 'true');

        // Refresh UI modules that may have rendered before seeding completed
        if (window.diaryModule && typeof window.diaryModule.loadHistoryList === 'function') {
          await window.diaryModule.loadHistoryList();
        }
        if (window.notesModule && typeof window.notesModule.renderNotesList === 'function') {
          await window.notesModule.renderNotesList();
        }
        if (window.streakModule && typeof window.streakModule.renderHeatmap === 'function') {
          await window.streakModule.renderHeatmap();
        }
        if (window.goalsModule && typeof window.goalsModule.renderGoals === 'function') {
          await window.goalsModule.renderGoals();
        }
        if (window.worklogModule && typeof window.worklogModule.renderWorklogs === 'function') {
          await window.worklogModule.renderWorklogs();
        }

        return true;
      } catch (err) {
        console.warn('Demo seed skipped:', err);
        return false;
      }
    }

    // ─────────────────────────────────────────────
    // GraphQL Transport (when Amplify outputs are present)
    // ─────────────────────────────────────────────
    async graphql(query, variables = {}, authMode = 'identityPool') {
      if (!this.isConfigured || !this.outputs?.data?.url) {
        throw new Error('Amplify backend not configured.');
      }

      const headers = { 'Content-Type': 'application/json' };
      const session = this.getCurrentUser();
      if (authMode === 'userPool' && session?.idToken) {
        headers.Authorization = session.idToken;
      } else if (this.outputs.data.api_key) {
        headers['x-api-key'] = this.outputs.data.api_key;
      }

      const res = await fetch(this.outputs.data.url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, variables })
      });

      const json = await res.json();
      if (json.errors && json.errors.length > 0) {
        throw new Error(json.errors[0].message || 'GraphQL request failed');
      }
      return json.data;
    }

    // ─────────────────────────────────────────────
    // Auth Interface (Cognito Email/Password or Local Session)
    // ─────────────────────────────────────────────
    getCurrentUser() {
      return safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.sessionUser), null);
    }

    onAuthStateChanged(callback) {
      if (typeof callback !== 'function') return () => {};
      this.authListeners.add(callback);
      callback(this.getCurrentUser());
      return () => this.authListeners.delete(callback);
    }

    emitAuthState() {
      const user = this.getCurrentUser();
      this.authListeners.forEach((cb) => {
        try {
          cb(user);
        } catch (err) {
          console.warn('Auth listener warning:', err);
        }
      });
    }

    async signIn({ email, password }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !password) {
        throw new Error('Please enter both your email and password.');
      }

      if (this.mode === 'amplify-gen3') {
        const res = await this.gen3Fetch('/auth/sign-in/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || data.message || `Sign in failed (HTTP ${res.status}).`);
        }
        const headerSession = res.headers.get('x-amplifygen3-set-session') || res.headers.get('set-auth-token') || '';
        const sessionToken = headerSession || (!this.isThreePartJwt(data.token) ? (data.token || data.session?.token || '') : '');
        let jwtToken = this.extractJwt(data, res.headers);
        if (!jwtToken && sessionToken) {
          jwtToken = await this.exchangeSessionForJwt(sessionToken);
        }
        if (!jwtToken && !sessionToken) {
          throw new Error('Authentication succeeded but no session token was returned by backend.');
        }
        if (!jwtToken) {
          console.warn('[Apex] No 3-segment JWT returned by /auth/. Response keys:', Object.keys(data || {}));
        }
        const payload = jwtToken
          ? safeJsonParse(atob((jwtToken.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')), {})
          : {};
        const u = data.user || data.profile || {};
        const role = String(u.role || data.role || payload.role || 'user').toLowerCase() === 'admin' ? 'admin' : 'user';
        const emailVal = u.email || payload.email || cleanEmail;
        const isEdu = this.isEduEmail(emailVal);
        const collegeDomain = u.college_domain || u.collegeDomain || payload['custom:collegeDomain'] || (isEdu ? (emailVal.split('@')[1] || '').toLowerCase() : '');
        const badge = role === 'admin' ? 'ADMIN' : (u.badge || data.badge || (isEdu ? 'Verified Campus' : 'GLOBAL USER'));
        const user = {
          uid: u.id || u.uid || payload.sub || '',
          email: emailVal,
          displayName: u.display_name || u.displayName || payload.name || emailVal.split('@')[0],
          photoURL: u.avatar_url || u.photoURL || '',
          emailVerified: Boolean(u.email_verified ?? u.emailVerified ?? payload.email_verified ?? true),
          role,
          groups: Array.isArray(payload['cognito:groups']) ? payload['cognito:groups'] : (role === 'admin' ? ['ADMINS'] : []),
          isAdmin: role === 'admin',
          collegeDomain,
          badge,
          idToken: jwtToken,
          accessToken: jwtToken,
          sessionToken,
          provider: 'amplify-gen3'
        };
        safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
        console.log('[Apex] Auth mode:', { mode: this.mode, provider: user.provider, hasJwt: this.isThreePartJwt(jwtToken), hasSession: Boolean(sessionToken), uid: user.uid, role: user.role });
        this.emitAuthState();
        return user;
      }

      if (this.isConfigured && this.outputs?.auth?.user_pool_client_id && this.outputs?.auth?.aws_region) {
        const endpoint = `https://cognito-idp.${this.outputs.auth.aws_region}.amazonaws.com/`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-amz-json-1.1',
            'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth'
          },
          body: JSON.stringify({
            AuthFlow: 'USER_PASSWORD_AUTH',
            ClientId: this.outputs.auth.user_pool_client_id,
            AuthParameters: { USERNAME: cleanEmail, PASSWORD: password }
          })
        });
        const data = await res.json();
        if (!res.ok || data.__type) {
          throw new Error(data.message || 'Invalid email or password.');
        }
        const idToken = data.AuthenticationResult?.IdToken || '';
        const payload = idToken ? safeJsonParse(atob((idToken.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/')), {}) : {};
        const groups = Array.isArray(payload['cognito:groups']) ? payload['cognito:groups'] : [];
        const emailVal = payload.email || cleanEmail;
        const isEdu = this.isEduEmail(emailVal);
        const collegeDomain = payload['custom:collegeDomain'] || (isEdu ? (emailVal.split('@')[1] || '').toLowerCase() : '');
        const isAdmin = groups.includes('ADMINS');
        const badge = isAdmin
          ? 'Admin'
          : (payload['custom:badge'] || (isEdu && payload.email_verified ? 'Verified Campus' : 'Global User'));
        const user = {
          uid: payload.sub || `cognito_${Date.now()}`,
          email: emailVal,
          displayName: payload.name || emailVal.split('@')[0],
          photoURL: '',
          emailVerified: Boolean(payload.email_verified),
          groups,
          isAdmin,
          collegeDomain,
          badge,
          idToken,
          provider: 'cognito'
        };
        safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
        this.emitAuthState();
        return user;
      }

      // Guest / Demo local session (only when no Amplify backend is configured)
      const isEdu = this.isEduEmail(cleanEmail);
      const collegeDomain = isEdu ? (cleanEmail.split('@')[1] || '').toLowerCase() : '';
      const user = {
        uid: `demo_${cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
        email: cleanEmail,
        displayName: localStorage.getItem('apex_chat_handle') || cleanEmail.split('@')[0],
        photoURL: localStorage.getItem('apex_user_avatar') || '',
        emailVerified: isEdu,
        role: 'user',
        groups: [],
        isAdmin: false,
        collegeDomain,
        badge: isEdu ? 'Verified Campus' : 'Global User',
        provider: 'local-demo'
      };
      safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
      console.log('[Apex] Auth mode:', { mode: this.mode, provider: user.provider, hasToken: false, uid: user.uid, role: user.role });
      this.emitAuthState();
      return user;
    }

    async signUp({ email, password, name }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const displayName = String(name || '').trim() || cleanEmail.split('@')[0];
      if (!cleanEmail || !password || password.length < 6) {
        throw new Error('Please provide a valid email and a password of at least 6 characters.');
      }

      if (this.mode === 'amplify-gen3') {
        const res = await this.gen3Fetch('/auth/sign-up/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password, name: displayName })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || data.message || `Sign up failed (HTTP ${res.status}).`);
        }
        const headerToken = res.headers.get('x-amplifygen3-set-session') || res.headers.get('set-auth-token') || '';
        const u = data.user || {};
        const isEdu = this.isEduEmail(cleanEmail);
        const token = data.token || data.idToken || data.accessToken || headerToken || '';
        const user = {
          uid: u.id || u.uid || '',
          email: u.email || cleanEmail,
          displayName: u.display_name || u.displayName || u.name || displayName,
          emailVerified: Boolean(u.email_verified ?? u.emailVerified ?? data.confirmed ?? false),
          role: String(u.role || 'user').toLowerCase() === 'admin' ? 'admin' : 'user',
          groups: [],
          isAdmin: false,
          collegeDomain: u.college_domain || (isEdu ? (cleanEmail.split('@')[1] || '').toLowerCase() : ''),
          badge: isEdu ? 'Verified Campus' : 'Global User',
          idToken: token,
          accessToken: token,
          provider: 'amplify-gen3'
        };
        if (user.idToken) {
          safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
          console.log('[Apex] Auth mode:', { mode: this.mode, provider: user.provider, hasToken: true, uid: user.uid, role: user.role });
          this.emitAuthState();
        }
        return { user, needsConfirmation: Boolean(data.needsConfirmation ?? !user.idToken) };
      }

      if (this.isConfigured && this.outputs?.auth?.user_pool_client_id && this.outputs?.auth?.aws_region) {
        const endpoint = `https://cognito-idp.${this.outputs.auth.aws_region}.amazonaws.com/`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-amz-json-1.1',
            'X-Amz-Target': 'AWSCognitoIdentityProviderService.SignUp'
          },
          body: JSON.stringify({
            ClientId: this.outputs.auth.user_pool_client_id,
            Username: cleanEmail,
            Password: password,
            UserAttributes: [
              { Name: 'email', Value: cleanEmail },
              { Name: 'name', Value: displayName },
              { Name: 'custom:badge', Value: this.isEduEmail(cleanEmail) ? 'Verified Campus' : 'Global User' },
              ...(this.isEduEmail(cleanEmail) ? [{ Name: 'custom:collegeDomain', Value: (cleanEmail.split('@')[1] || '').toLowerCase() }] : [])
            ]
          })
        });
        const data = await res.json();
        if (!res.ok || data.__type) {
          throw new Error(data.message || 'Could not create account.');
        }
        return {
          user: {
            uid: data.UserSub || `cognito_${Date.now()}`,
            email: cleanEmail,
            displayName,
            emailVerified: false,
            groups: [],
            isAdmin: false,
            collegeDomain: this.isEduEmail(cleanEmail) ? (cleanEmail.split('@')[1] || '').toLowerCase() : '',
            badge: this.isEduEmail(cleanEmail) ? 'Verified Campus' : 'Global User',
            provider: 'cognito'
          },
          needsConfirmation: !data.UserConfirmed
        };
      }

      const isEdu = this.isEduEmail(cleanEmail);
      const user = {
        uid: `demo_${cleanEmail.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
        email: cleanEmail,
        displayName,
        photoURL: localStorage.getItem('apex_user_avatar') || '',
        emailVerified: isEdu,
        role: 'user',
        groups: [],
        isAdmin: false,
        collegeDomain: isEdu ? (cleanEmail.split('@')[1] || '').toLowerCase() : '',
        badge: isEdu ? 'Verified Campus' : 'Global User',
        provider: 'local-demo'
      };
      if (displayName) {
        localStorage.setItem('apex_chat_handle', displayName);
      }
      safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
      this.emitAuthState();
      return { user, needsConfirmation: false };
    }

    async confirmSignUp({ email, code }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanCode = String(code || '').trim();
      if (!cleanEmail || !cleanCode) {
        throw new Error('Email and verification code are required.');
      }
      if (this.mode === 'amplify-gen3') {
        const res = await this.gen3Fetch(`/auth/verify-email?token=${encodeURIComponent(cleanCode)}`, {
          method: 'GET'
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || data.message || 'Invalid verification code.');
        }
        return true;
      }
      if (this.isConfigured && this.outputs?.auth?.user_pool_client_id && this.outputs?.auth?.aws_region) {
        const endpoint = `https://cognito-idp.${this.outputs.auth.aws_region}.amazonaws.com/`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-amz-json-1.1',
            'X-Amz-Target': 'AWSCognitoIdentityProviderService.ConfirmSignUp'
          },
          body: JSON.stringify({
            ClientId: this.outputs.auth.user_pool_client_id,
            Username: cleanEmail,
            ConfirmationCode: cleanCode
          })
        });
        const data = await res.json();
        if (!res.ok || data.__type) {
          throw new Error(data.message || 'Invalid verification code.');
        }
        return true;
      }
      return true;
    }

    getUserBadgeInfo(user) {
      if (!user) {
        return { badge: 'Guest', role: 'user', isAdmin: false, isVerifiedCampus: false, collegeDomain: '' };
      }
      const groups = Array.isArray(user.groups) ? user.groups : [];
      const role = user.role === 'admin' || groups.includes('ADMINS') ? 'admin' : 'user';
      const isAdmin = role === 'admin';
      const isEdu = this.isEduEmail(user.email);
      const collegeDomain = user.collegeDomain || (isEdu ? (user.email.split('@')[1] || '').toLowerCase() : '');
      const isVerifiedCampus = Boolean(isEdu && user.emailVerified);
      const badge = isAdmin
        ? 'Admin'
        : (user.badge === 'Verified Campus' || isVerifiedCampus ? 'Verified Campus' : 'Global User');
      return { badge, role, isAdmin, isVerifiedCampus, collegeDomain };
    }

    async fetchBackendProfile(user) {
      if (!this.isGen3 || !this.outputs?.backendUrl || !user?.email) return user;
      if (!user.idToken && !user.accessToken && !user.sessionToken) return user;
      if (String(user.uid || '').startsWith('demo_')) return user;

      const emailKey = String(user.email).trim().toLowerCase();
      return this.dedupeRequest(`profile:${emailKey}`, async () => {
        if (!this.isThreePartJwt(user.idToken) && user.sessionToken) {
          const refreshedJwt = await this.exchangeSessionForJwt(user.sessionToken);
          if (refreshedJwt) {
            user = { ...user, idToken: refreshedJwt, accessToken: refreshedJwt };
            safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, user);
          }
        }

        const params = new URLSearchParams();
        if (user.email) params.set('email', `eq.${emailKey}`);
        else if (user.uid) params.set('id', `eq.${user.uid}`);

        try {
          const res = await this.gen3Fetch(`/rest/user_profiles?${params.toString()}`);
          if (!res.ok) {
            return user;
          }
          const raw = await res.json();
          const profile = Array.isArray(raw) ? raw[0] : (raw?.profile || raw?.data || raw);
          console.log('[Apex] Profile loaded:', profile);

          if (!profile || typeof profile !== 'object') {
            return user;
          }
          const role = String(profile.role || 'user').toLowerCase() === 'admin' ? 'admin' : 'user';
          const updated = {
            ...user,
            role,
            isAdmin: role === 'admin',
            badge: role === 'admin' ? 'ADMIN' : (profile.badge || user.badge || 'GLOBAL USER'),
            collegeDomain: profile.college_domain || profile.collegeDomain || user.collegeDomain || ''
          };
          safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, updated);
          return updated;
        } catch (_) {
          return user;
        }
      });
    }

    async fetchLeetCodeStats(username) {
      if (!username) return { solvedCount: null, error: null };
      if (!this.isGen3 || !this.outputs?.backendUrl) {
        return {
          solvedCount: null,
          error: 'LeetCode live sync requires Cloud Mode backend proxy (to avoid browser CORS). Cached stats kept.'
        };
      }
      try {
        const res = await this.gen3Fetch(`/api/leetcode/stats?username=${encodeURIComponent(username)}`);
        if (!res.ok) {
          return { solvedCount: null, error: `LeetCode proxy returned HTTP ${res.status}. Cached stats kept.` };
        }
        const data = await res.json();
        const solvedCount = typeof data?.totalSolved === 'number'
          ? data.totalSolved
          : (typeof data?.solvedCount === 'number' ? data.solvedCount : null);
        return { solvedCount, error: solvedCount === null ? 'No LeetCode stats returned.' : null };
      } catch (err) {
        return { solvedCount: null, error: `LeetCode sync unavailable (${err.message}). Cached stats kept.` };
      }
    }

    // ─────────────────────────────────────────────
    // Real-Time ChatMessage Helpers (AppSync + Guest Demo Fallback)
    // ─────────────────────────────────────────────
    async listChatMessages(channel = 'global') {
      return this.dedupeRequest(`chat_messages:${channel}`, async () => {
        const user = this.getCurrentUser();
        if (this.mode === 'amplify-gen3') {
          try {
            const res = await this.gen3Fetch(`/rest/chat_messages?channel=eq.${encodeURIComponent(channel)}`);
            if (res.ok) {
              const raw = await res.json();
              const list = Array.isArray(raw) ? raw : (raw?.items || raw?.messages || raw?.data || []);
              if (Array.isArray(list) && list.length > 0) {
                return list.map((m) => ({
                  id: m.id,
                  roomId: channel === 'global' ? 'general_lounge' : channel,
                  channel: m.channel || channel,
                  senderId: m.senderId || m.sender_id,
                  senderName: m.senderName || m.sender_name,
                  senderBadge: m.senderBadge || m.sender_badge || 'GLOBAL USER',
                  text: m.content ?? m.text ?? '',
                  content: m.content ?? m.text ?? '',
                  createdAt: m.createdAt || m.created_at
                }));
              }
            }
          } catch (_) {}
        } else if (this.isConfigured && this.outputs?.data?.url && user?.idToken) {
          try {
            const data = await this.graphql(
              `query ListChatMessages($channel: String!) {
                listChatMessages(filter: { channel: { eq: $channel } }, limit: 100) {
                  items { id channel senderId senderName senderBadge content createdAt }
                }
              }`,
              { channel },
              'userPool'
            );
            const items = (data?.listChatMessages?.items || []).map((m) => ({
              id: m.id,
              roomId: channel === 'global' ? 'general_lounge' : channel,
              channel: m.channel,
              senderId: m.senderId,
              senderName: m.senderName,
              senderBadge: m.senderBadge || 'GLOBAL USER',
              text: m.content,
              content: m.content,
              createdAt: m.createdAt
            }));
            return items;
          } catch (_) {}
        }
        const roomId = channel === 'global' ? 'general_lounge' : channel;
        return this.listMessages(roomId);
      });
    }

    async createChatMessage({ channel = 'global', content = '', roomId = 'general_lounge', attachment = null, replyTo = null }) {
      const cleanContent = String(content || '').slice(0, 500);
      const user = this.getCurrentUser();
      const meta = this.getUserBadgeInfo(user);
      const senderId = user?.uid || localStorage.getItem('apex_anon_uid') || 'guest';
      const senderName = localStorage.getItem('apex_chat_handle') || user?.displayName || 'Guest Explorer';
      const createdAt = new Date().toISOString();

      if (this.isConfigured && user?.idToken && !attachment && cleanContent) {
        try {
          const id = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await this.graphql(
            `mutation CreateChatMessage($input: CreateChatMessageInput!) {
              createChatMessage(input: $input) {
                id channel senderId senderName senderBadge content createdAt
              }
            }`,
            {
              input: {
                id,
                channel,
                senderId,
                senderName,
                senderBadge: meta.badge,
                content: cleanContent,
                createdAt
              }
            },
            'userPool'
          );
          this.notifyMessageListeners(roomId);
          return { id, channel, senderId, senderName, senderBadge: meta.badge, text: cleanContent, content: cleanContent, createdAt };
        } catch (err) {
          console.warn('AppSync ChatMessage.create fallback to local lounge:', err.message);
        }
      }

      return this.createMessage({
        roomId,
        senderId,
        senderName,
        senderBadge: meta.badge,
        text: cleanContent,
        attachment,
        replyTo,
        createdAt
      });
    }

    async deleteChatMessage(id, roomId = 'general_lounge') {
      const user = this.getCurrentUser();
      const meta = this.getUserBadgeInfo(user);
      if (this.isGen3 && this.outputs?.backendUrl && user?.idToken) {
        if (meta.role !== 'admin') {
          throw new Error('Forbidden: only admin users can delete other messages.');
        }
        try {
          const res = await this.gen3Fetch(`/rest/chat_messages?id=eq.${encodeURIComponent(id)}`, {
            method: 'DELETE'
          });
          if (!res.ok && res.status !== 401 && res.status !== 404 && res.status !== 403) {
            throw new Error(`Delete failed (HTTP ${res.status})`);
          }
        } catch (_) {}
      } else if (this.isConfigured && user?.idToken && meta.isAdmin) {
        try {
          await this.graphql(
            `mutation DeleteChatMessage($input: DeleteChatMessageInput!) {
              deleteChatMessage(input: $input) { id }
            }`,
            { input: { id } },
            'userPool'
          );
        } catch (err) {
          console.warn('AppSync ChatMessage.delete note:', err.message);
        }
      }
      this.deleteMessage(roomId, id);
    }

    async updateProfile({ displayName, photoURL }) {
      const user = this.getCurrentUser();
      if (!user) return null;
      const updated = {
        ...user,
        displayName: displayName || user.displayName,
        photoURL: photoURL !== undefined ? photoURL : user.photoURL
      };
      safeJsonSave(DEMO_STORAGE_KEYS.sessionUser, updated);
      this.emitAuthState();
      return updated;
    }

    async signOut() {
      localStorage.removeItem(DEMO_STORAGE_KEYS.sessionUser);
      this.emitAuthState();
    }

    isEduEmail(email) {
      if (!email) return false;
      const domain = (email.split('@')[1] || '').toLowerCase();
      return domain.endsWith('.edu.in') || domain.endsWith('.edu') || domain.endsWith('.ac.in') || domain.includes('.edu.') || domain.includes('.ac.');
    }

    // ─────────────────────────────────────────────
    // Data Models (Message, LeaderboardEntry, UserBackup)
    // ─────────────────────────────────────────────
    async listMessages(roomId = 'general_lounge') {
      return this.dedupeRequest(`messages:${roomId}`, async () => {
        if (this.mode === 'amplify-gen3') {
          try {
            const res = await this.gen3Fetch(`/rest/chat_messages?channel=eq.${encodeURIComponent(roomId)}`);
            if (res.ok) {
              const raw = await res.json();
              const list = Array.isArray(raw) ? raw : (raw?.items || raw?.messages || raw?.data || []);
              if (Array.isArray(list) && list.length > 0) {
                return list.map((m) => ({
                  ...m,
                  roomId: m.roomId || m.channel || roomId,
                  text: m.text ?? m.content ?? ''
                }));
              }
            }
          } catch (_) {}
        } else if (this.isConfigured && this.outputs?.data?.url) {
          try {
            const data = await this.graphql(
              `query ListMessages {
                listMessages {
                  items { id senderName text theme createdAt }
                }
              }`,
              {},
              'identityPool'
            );
            const items = (data?.listMessages?.items || []).map((m) => ({
              ...m,
              roomId: m.roomId || 'general_lounge'
            }));
            if (items.length > 0) {
              return items.filter((m) => !roomId || m.roomId === roomId);
            }
          } catch (_) {}
        }

        const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.messages), getDefaultDemoMessages());
        return all.filter((m) => (m.roomId || 'general_lounge') === roomId);
      });
    }

    async createMessage(input) {
      const activeTheme = input.theme || document.documentElement.getAttribute('data-theme') || 'obsidian';
      const record = {
        id: input.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        roomId: input.roomId || 'general_lounge',
        senderId: input.senderId || 'guest',
        senderName: input.senderName || 'Guest',
        text: input.text || '',
        theme: activeTheme,
        attachment: input.attachment || null,
        poll: input.poll || null,
        replyTo: input.replyTo || null,
        reactions: input.reactions || {},
        isAnonymous: Boolean(input.isAnonymous),
        hideAdminBadge: Boolean(input.hideAdminBadge),
        createdAt: input.createdAt || new Date().toISOString()
      };

      if (this.mode === 'amplify-gen3') {
        try {
          await this.gen3Fetch('/rest/chat_messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          });
        } catch (err) {
          console.warn('Gen 3 Message.create stored locally:', err.message);
        }
      } else if (this.isConfigured && this.outputs?.data?.url && this.getCurrentUser()?.idToken) {
        try {
          await this.graphql(
            `mutation CreateMessage($input: CreateMessageInput!) {
              createMessage(input: $input) { id senderName text theme createdAt }
            }`,
            {
              input: {
                id: record.id,
                senderName: record.senderName,
                text: record.text,
                theme: record.theme,
                createdAt: record.createdAt
              }
            },
            'userPool'
          );
        } catch (err) {
          console.warn('Amplify Message.create stored locally:', err.message);
        }
      }

      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.messages), getDefaultDemoMessages());
      all.push(record);
      safeJsonSave(DEMO_STORAGE_KEYS.messages, all.slice(-200));

      // Update room preview
      const rooms = this.listRooms();
      const room = rooms.find((r) => r.id === record.roomId);
      if (room) {
        const preview = record.attachment
          ? (record.attachment.type === 'sticker' ? '✨ Sticker' : '📎 Attachment')
          : (record.poll ? '📊 Poll' : record.text);
        room.lastMessage = preview.length > 50 ? preview.slice(0, 50) + '...' : preview;
        room.lastMessageSender = record.senderName;
        room.lastMessageTime = record.createdAt;
        safeJsonSave(DEMO_STORAGE_KEYS.rooms, rooms);
      }

      this.notifyMessageListeners(record.roomId);
      return record;
    }

    updateMessage(roomId, msgId, updater) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.messages), getDefaultDemoMessages());
      const idx = all.findIndex((m) => m.id === msgId && (m.roomId || 'general_lounge') === roomId);
      if (idx === -1) return null;
      all[idx] = typeof updater === 'function' ? updater({ ...all[idx] }) : { ...all[idx], ...updater };
      safeJsonSave(DEMO_STORAGE_KEYS.messages, all);
      this.notifyMessageListeners(roomId);
      return all[idx];
    }

    deleteMessage(roomId, msgId) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.messages), getDefaultDemoMessages());
      const filtered = all.filter((m) => !(m.id === msgId && (m.roomId || 'general_lounge') === roomId));
      safeJsonSave(DEMO_STORAGE_KEYS.messages, filtered);
      this.notifyMessageListeners(roomId);
    }

    clearRoomMessages(roomId) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.messages), getDefaultDemoMessages());
      const filtered = all.filter((m) => (m.roomId || 'general_lounge') !== roomId);
      safeJsonSave(DEMO_STORAGE_KEYS.messages, filtered);
      this.notifyMessageListeners(roomId);
    }

    onMessagesChanged(callback) {
      if (typeof callback !== 'function') return () => {};
      this.messageListeners.add(callback);
      return () => this.messageListeners.delete(callback);
    }

    notifyMessageListeners(roomId) {
      this.messageListeners.forEach((cb) => {
        try {
          cb(roomId);
        } catch (err) {
          console.warn('Message listener warning:', err);
        }
      });
    }

    listRooms() {
      const rooms = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.rooms), getDefaultDemoRooms());
      return rooms.length > 0 ? rooms : getDefaultDemoRooms();
    }

    saveRoom(room) {
      const rooms = this.listRooms();
      const idx = rooms.findIndex((r) => r.id === room.id);
      if (idx >= 0) {
        rooms[idx] = { ...rooms[idx], ...room };
      } else {
        rooms.push(room);
      }
      safeJsonSave(DEMO_STORAGE_KEYS.rooms, rooms);
      return room;
    }

    deleteRoom(roomId) {
      const rooms = this.listRooms().filter((r) => r.id !== roomId);
      safeJsonSave(DEMO_STORAGE_KEYS.rooms, rooms);
      this.clearRoomMessages(roomId);
    }

    async listLeaderboardEntries() {
      return this.dedupeRequest('leaderboard', async () => {
        if (this.mode === 'amplify-gen3') {
          try {
            const res = await this.gen3Fetch('/rest/leaderboard');
            if (res.ok) {
              const raw = await res.json();
              const items = Array.isArray(raw) ? raw : (raw?.items || raw?.entries || raw?.data || []);
              if (Array.isArray(items) && items.length > 0) {
                return items.sort((a, b) => (b.apexScore || b.apex_score || 0) - (a.apexScore || a.apex_score || 0));
              }
            }
          } catch (_) {}
        } else if (this.isConfigured && this.outputs?.data?.url) {
          try {
            const data = await this.graphql(
              `query ListLeaderboardEntries {
                listLeaderboardEntries {
                  items {
                    id
                    username
                    githubScore
                    leetcodeScore
                    hackerrankScore
                    tryhackmeScore
                    apexScore
                    updatedAt
                  }
                }
              }`,
              {},
              'identityPool'
            );
            const items = data?.listLeaderboardEntries?.items || [];
            if (items.length > 0) {
              return items.sort((a, b) => (b.apexScore || 0) - (a.apexScore || 0));
            }
          } catch (_) {}
        }

        const entries = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.leaderboard), getDefaultDemoLeaderboard());
        return entries.sort((a, b) => (b.apexScore || 0) - (a.apexScore || 0));
      });
    }

    async upsertLeaderboardEntry(entry) {
      const record = {
        id: entry.id || `lb_${Date.now()}`,
        username: entry.username || 'Apex Student',
        collegeDomain: entry.collegeDomain || '',
        github: entry.github || '',
        leetcode: entry.leetcode || '',
        hackerrank: entry.hackerrank || '',
        tryhackme: entry.tryhackme || '',
        codechef: entry.codechef || '',
        avatarUrl: entry.avatarUrl || '',
        githubScore: Number(entry.githubScore) || 0,
        leetcodeScore: Number(entry.leetcodeScore) || 0,
        hackerrankScore: Number(entry.hackerrankScore) || 0,
        tryhackmeScore: Number(entry.tryhackmeScore) || 0,
        streakDays: Number(entry.streakDays) || 0,
        apexScore: Number(entry.apexScore) || 0,
        lastSyncedAt: entry.lastSyncedAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const user = this.getCurrentUser();
      if (this.isGen3 && this.outputs?.backendUrl && user?.idToken) {
        try {
          const res = await this.gen3Fetch('/rest/leaderboard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          });
          if (!res.ok && res.status !== 401 && res.status !== 404 && res.status !== 403) {
            const errBody = await res.json().catch(() => null);
            if (errBody?.code !== '42501') {
              console.warn('Gen 3 leaderboard sync HTTP', res.status);
            }
          }
        } catch (_) {}
      } else if (this.isConfigured && user?.idToken) {
        try {
          await this.graphql(
            `mutation CreateLeaderboardEntry($input: CreateLeaderboardEntryInput!) {
              createLeaderboardEntry(input: $input) {
                id username githubScore leetcodeScore hackerrankScore tryhackmeScore apexScore updatedAt
              }
            }`,
            {
              input: {
                id: record.id,
                username: record.username,
                githubScore: record.githubScore,
                leetcodeScore: record.leetcodeScore,
                hackerrankScore: record.hackerrankScore,
                tryhackmeScore: record.tryhackmeScore,
                apexScore: record.apexScore,
                updatedAt: record.updatedAt
              }
            },
            'userPool'
          );
        } catch (err) {
          console.warn('Amplify LeaderboardEntry upsert stored locally:', err.message);
        }
      }

      const entries = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.leaderboard), getDefaultDemoLeaderboard());
      const idx = entries.findIndex((e) => e.id === record.id || e.username === record.username);
      if (idx >= 0) {
        entries[idx] = { ...entries[idx], ...record };
      } else {
        entries.push(record);
      }
      safeJsonSave(DEMO_STORAGE_KEYS.leaderboard, entries);
      return record;
    }

    // Shared Feed Posts (Local / Demo mode support)
    listSharedNotes() {
      return safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.sharedNotes), getDefaultDemoSharedNotes());
    }

    addSharedNote(note) {
      const notes = this.listSharedNotes();
      const record = {
        ...note,
        id: note.id || `post_${Date.now()}`,
        createdAt: note.createdAt || new Date().toISOString()
      };
      notes.unshift(record);
      safeJsonSave(DEMO_STORAGE_KEYS.sharedNotes, notes);
      return record;
    }

    deleteSharedNote(id) {
      const notes = this.listSharedNotes().filter((n) => n.id !== id);
      safeJsonSave(DEMO_STORAGE_KEYS.sharedNotes, notes);
    }

    // Shared Songs Feed (Local / Demo mode support)
    listSharedSongs() {
      return safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.sharedSongs), []);
    }

    addSharedSong(song) {
      const songs = this.listSharedSongs();
      const record = {
        ...song,
        id: song.id || `song_${Date.now()}`,
        createdAt: song.createdAt || new Date().toISOString()
      };
      songs.unshift(record);
      safeJsonSave(DEMO_STORAGE_KEYS.sharedSongs, songs);
      return record;
    }

    deleteSharedSong(id) {
      const songs = this.listSharedSongs().filter((s) => s.id !== id);
      safeJsonSave(DEMO_STORAGE_KEYS.sharedSongs, songs);
    }

    // Library Hub Uploads (Local / Demo mode support)
    listLibraryUploads(domain) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.libraryUploads), []);
      return domain ? all.filter((u) => (u.domain || '').toLowerCase() === domain.toLowerCase()) : all;
    }

    addLibraryUpload(upload) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.libraryUploads), []);
      const record = {
        ...upload,
        id: upload.id || `lib_${Date.now()}`,
        uploadedAt: upload.uploadedAt || new Date().toISOString()
      };
      all.unshift(record);
      safeJsonSave(DEMO_STORAGE_KEYS.libraryUploads, all);
      return record;
    }

    deleteLibraryUpload(id) {
      const all = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.libraryUploads), []);
      safeJsonSave(DEMO_STORAGE_KEYS.libraryUploads, all.filter((u) => u.id !== id));
    }

    // ─────────────────────────────────────────────
    // UserBackup + S3 apexSpaceBackups Metadata Helper
    // ─────────────────────────────────────────────
    async saveBackupMetadata(backupObj) {
      const user = this.getCurrentUser();
      const entityId = user?.uid || 'guest';
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupKey = `backups/${entityId}/apex_backup_${timestamp}.json`;

      const record = {
        id: `bkp_${Date.now()}`,
        owner: entityId,
        backupKey,
        updatedAt: new Date().toISOString(),
        sizeBytes: JSON.stringify(backupObj || {}).length
      };

      if (this.mode === 'amplify-gen3' && user?.idToken) {
        try {
          await this.gen3Fetch('/rest/backups', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          });
        } catch (err) {
          console.warn('Gen 3 UserBackup metadata saved locally:', err.message);
        }
      } else if (this.isConfigured && this.outputs?.data?.url && user?.idToken) {
        try {
          await this.graphql(
            `mutation CreateUserBackup($input: CreateUserBackupInput!) {
              createUserBackup(input: $input) { id owner backupKey updatedAt }
            }`,
            {
              input: {
                id: record.id,
                owner: record.owner,
                backupKey: record.backupKey,
                updatedAt: record.updatedAt
              }
            },
            'userPool'
          );
        } catch (err) {
          console.warn('Amplify UserBackup metadata saved locally:', err.message);
        }
      }

      const list = safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.backups), []);
      list.unshift(record);
      safeJsonSave(DEMO_STORAGE_KEYS.backups, list.slice(0, 20));
      return record;
    }

    listBackups() {
      return safeJsonParse(localStorage.getItem(DEMO_STORAGE_KEYS.backups), []);
    }
  }

  window.apexAmplify = new ApexAmplifyClient();
})();
