/**
 * Apex Personal Dashboard - Competition Hub & Leaderboard Module
 * - Clean URL/handle parsing for GitHub, LeetCode, HackerRank, TryHackMe, CodeChef
 * - Live GitHub stats from api.github.com; LeetCode via backend proxy (graceful fallback)
 * - HackerRank, TryHackMe, CodeChef stored strictly as clickable profile links/badges (no scraping)
 * - 30s sync cooldown, loading state, and Amplify Gen 3 + localStorage persistence
 */

const SYNC_COOLDOWN_MS = 30000;

class CompetitionModule {
  constructor() {
    this.currentFilter = 'global'; // 'global' | 'college'
    this.leaderboardData = [];
    this.userProfiles = this.loadLocalProfile();
    this.lastSyncTimestamp = 0;

    this.init();
  }

  init() {
    this.wireEvents();
    this.loadLeaderboard();
  }

  loadLocalProfile() {
    try {
      const raw = localStorage.getItem('apex_competition_profile');
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed) {
        return {
          github: parsed.github || '',
          leetcode: parsed.leetcode || '',
          hackerrank: parsed.hackerrank || '',
          tryhackme: parsed.tryhackme || '',
          codechef: parsed.codechef || '',
          solvedCount: Number(parsed.solvedCount) || 0,
          repos: Number(parsed.repos) || 0,
          followers: Number(parsed.followers) || 0,
          avatarUrl: parsed.avatarUrl || '',
          streakDays: Number(parsed.streakDays) || 0,
          score: Number(parsed.score) || 0,
          lastSyncedAt: parsed.lastSyncedAt || parsed.updatedAt || ''
        };
      }
    } catch (_) {}
    return {
      github: '',
      leetcode: '',
      hackerrank: '',
      tryhackme: '',
      codechef: '',
      solvedCount: 0,
      repos: 0,
      followers: 0,
      avatarUrl: '',
      streakDays: 0,
      score: 0,
      lastSyncedAt: ''
    };
  }

  saveLocalProfile(profile) {
    this.userProfiles = profile;
    localStorage.setItem('apex_competition_profile', JSON.stringify(profile));
  }

  wireEvents() {
    const globalBtn = document.getElementById('tab-leaderboard-global');
    const collegeBtn = document.getElementById('tab-leaderboard-college');

    globalBtn?.addEventListener('click', () => {
      this.currentFilter = 'global';
      globalBtn.classList.add('active');
      collegeBtn?.classList.remove('active');
      this.renderLeaderboard();
    });

    collegeBtn?.addEventListener('click', () => {
      this.currentFilter = 'college';
      collegeBtn.classList.add('active');
      globalBtn?.classList.remove('active');
      this.renderLeaderboard();
    });

    document.getElementById('btn-open-link-profiles')?.addEventListener('click', () => this.openProfileModal());

    document.getElementById('form-link-profiles')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.syncAndSaveProfiles();
    });

    document.querySelectorAll('[data-close="modal-link-profiles"]').forEach(btn => {
      btn.addEventListener('click', () => this.closeProfileModal());
    });
  }

  openProfileModal() {
    const modal = document.getElementById('modal-link-profiles');
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('input-github-handle', this.userProfiles.github);
    setVal('input-leetcode-handle', this.userProfiles.leetcode);
    setVal('input-hackerrank-handle', this.userProfiles.hackerrank);
    setVal('input-tryhackme-handle', this.userProfiles.tryhackme);
    setVal('input-codechef-handle', this.userProfiles.codechef);
    if (modal) modal.classList.add('active');
  }

  closeProfileModal() {
    document.getElementById('modal-link-profiles')?.classList.remove('active');
  }

  /**
   * Parse either a full profile URL or bare username/handle.
   * Strips query params, hash fragments, trailing slashes, and leading '@'.
   */
  cleanHandle(input) {
    if (!input) return '';
    let str = String(input).trim();
    str = str.split('?')[0].split('#')[0];
    while (str.endsWith('/')) str = str.slice(0, -1);
    const parts = str.split('/').filter(Boolean);
    const last = parts.length > 0 ? parts[parts.length - 1] : '';
    return last.replace(/^@+/, '').trim();
  }

  getUserCollegeInfo() {
    const currentUser = window.apexAmplify ? window.apexAmplify.getCurrentUser() : null;
    const storedCollegeEmail = localStorage.getItem('apex_college_email');
    const storedCollegeDomain = localStorage.getItem('apex_college_domain');
    const authProfile = window.authManager ? window.authManager.userProfile : null;

    const email = storedCollegeEmail ||
      (authProfile && authProfile.collegeEmail ? authProfile.collegeEmail : '') ||
      (currentUser ? currentUser.email : '');

    let domain = storedCollegeDomain ||
      (authProfile && authProfile.collegeDomain ? authProfile.collegeDomain : '');

    if (!domain && email && email.includes('@')) {
      domain = email.split('@')[1];
    }

    return { email, domain };
  }

  setInlineStatus(message, isWarning = false) {
    let statusEl = document.getElementById('competition-sync-status');
    const container = document.getElementById('competition-leaderboard-list');
    if (!container) return;
    if (!statusEl) {
      statusEl = document.createElement('div');
      statusEl.id = 'competition-sync-status';
      container.parentNode?.insertBefore(statusEl, container);
    }
    if (!message) {
      statusEl.style.display = 'none';
      return;
    }
    statusEl.style.display = 'block';
    statusEl.style.cssText = `padding:10px 14px;border-radius:10px;margin-bottom:12px;font-size:12px;border:1px solid ${isWarning ? 'rgba(251,191,36,0.4)' : 'rgba(52,211,153,0.4)'};background:${isWarning ? 'rgba(251,191,36,0.1)' : 'rgba(52,211,153,0.1)'};color:${isWarning ? '#fde68a' : '#a7f3d0'};`;
    statusEl.textContent = message;
  }

  async syncAndSaveProfiles() {
    const now = Date.now();
    if (this.lastSyncTimestamp && (now - this.lastSyncTimestamp) < SYNC_COOLDOWN_MS) {
      const waitSec = Math.ceil((SYNC_COOLDOWN_MS - (now - this.lastSyncTimestamp)) / 1000);
      this.notify(`Please wait ${waitSec}s before syncing again.`, 'info');
      return;
    }

    const github = this.cleanHandle(document.getElementById('input-github-handle')?.value || '');
    const leetcode = this.cleanHandle(document.getElementById('input-leetcode-handle')?.value || '');
    const hackerrank = this.cleanHandle(document.getElementById('input-hackerrank-handle')?.value || '');
    const tryhackme = this.cleanHandle(document.getElementById('input-tryhackme-handle')?.value || '');
    const codechef = this.cleanHandle(document.getElementById('input-codechef-handle')?.value || '');

    const btnSubmit = document.querySelector('#form-link-profiles button[type="submit"]');
    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerText = 'Syncing Stats... ⏳';
    }

    let ghRepos = this.userProfiles.repos || 0;
    let ghFollowers = this.userProfiles.followers || 0;
    let avatarUrl = this.userProfiles.avatarUrl || '';
    let lcSolved = this.userProfiles.solvedCount || 0;
    const warnings = [];

    // 1. Live GitHub public stats
    if (github) {
      try {
        const res = await fetch(`https://api.github.com/users/${encodeURIComponent(github)}`);
        if (res.ok) {
          const data = await res.json();
          ghRepos = Number(data.public_repos) || 0;
          ghFollowers = Number(data.followers) || 0;
          avatarUrl = data.avatar_url || avatarUrl;
        } else {
          warnings.push(`GitHub (${res.status})`);
        }
      } catch (_) {
        warnings.push('GitHub unreachable');
      }
    } else {
      ghRepos = 0;
      ghFollowers = 0;
    }

    // 2. Live LeetCode stats via backend proxy (graceful fallback if unavailable)
    if (leetcode) {
      if (window.apexAmplify && typeof window.apexAmplify.fetchLeetCodeStats === 'function') {
        const lcRes = await window.apexAmplify.fetchLeetCodeStats(leetcode);
        if (typeof lcRes.solvedCount === 'number') {
          lcSolved = lcRes.solvedCount;
        } else if (lcRes.error) {
          warnings.push(lcRes.error);
        }
      }
    } else {
      lcSolved = 0;
    }

    const streakDays = (window.streakModule && Number(window.streakModule.currentStreak)) || 0;

    // 3. Calculate Apex Score from synced GitHub + LeetCode + Streak (resilient to 0s)
    const githubScore = (ghRepos * 15) + (ghFollowers * 2);
    const leetcodeScore = lcSolved * 10;
    const totalScore = githubScore + leetcodeScore + (streakDays * 20);
    const lastSyncedAt = new Date().toISOString();

    const profileData = {
      github,
      leetcode,
      hackerrank,
      tryhackme,
      codechef,
      solvedCount: lcSolved,
      repos: ghRepos,
      followers: ghFollowers,
      avatarUrl,
      streakDays,
      score: totalScore,
      lastSyncedAt,
      updatedAt: lastSyncedAt
    };

    this.saveLocalProfile(profileData);
    this.lastSyncTimestamp = Date.now();

    // 4. Sync to Amplify Gen 3 backend (when Cloud Mode is active) + demo leaderboard mirror
    const currentUser = window.apexAmplify ? window.apexAmplify.getCurrentUser() : null;
    const userHandle = localStorage.getItem('apex_chat_handle') || (currentUser ? currentUser.displayName : 'Guest Student');
    const { domain: userDomain } = this.getUserCollegeInfo();

    if (window.apexAmplify) {
      try {
        await window.apexAmplify.upsertLeaderboardEntry({
          id: currentUser ? currentUser.uid : 'guest_me',
          username: userHandle,
          collegeDomain: userDomain,
          github,
          leetcode,
          hackerrank,
          tryhackme,
          codechef,
          githubScore,
          leetcodeScore,
          hackerrankScore: 0,
          tryhackmeScore: 0,
          streakDays,
          apexScore: totalScore,
          avatarUrl,
          lastSyncedAt,
          updatedAt: lastSyncedAt
        });
      } catch (e) {
        console.warn('Leaderboard sync note:', e);
      }
    }

    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerText = 'Sync & Save Profiles';
    }
    this.closeProfileModal();

    if (warnings.length > 0) {
      this.setInlineStatus(`Partial sync: ${warnings.join(' • ')}`, true);
      this.notify(`Profiles saved (partial sync) • Score: ${totalScore} pts`, 'info');
    } else {
      this.setInlineStatus(`Profiles synced at ${new Date(lastSyncedAt).toLocaleTimeString()} • Apex Score: ${totalScore} pts`, false);
      this.notify(`Profiles Synced! Score: ${totalScore} pts 🏆`, 'success');
    }

    await this.loadLeaderboard();
  }

  notify(msg, type = 'info') {
    if (window.socialModule && window.socialModule.showToast) {
      window.socialModule.showToast(msg, type);
    } else {
      alert(msg);
    }
  }

  async loadLeaderboard() {
    if (this._leaderboardPromise) {
      return this._leaderboardPromise;
    }
    this._leaderboardPromise = (async () => {
      if (window.apexAmplify && typeof window.apexAmplify.listLeaderboardEntries === 'function') {
        try {
          const items = await window.apexAmplify.listLeaderboardEntries();
          this.leaderboardData = Array.isArray(items) ? items : [];
        } catch (_) {
          this.leaderboardData = this.getRealLocalUserOnly();
        }
      } else {
        this.leaderboardData = this.getRealLocalUserOnly();
      }
    })();

    try {
      await this._leaderboardPromise;
    } finally {
      this._leaderboardPromise = null;
    }

    if (this.leaderboardData.length === 0 && (this.userProfiles.github || this.userProfiles.leetcode || this.userProfiles.tryhackme || this.userProfiles.hackerrank || this.userProfiles.codechef)) {
      this.leaderboardData = this.getRealLocalUserOnly();
    }

    this.renderLeaderboard();
  }

  getRealLocalUserOnly() {
    const p = this.userProfiles;
    if (!p.github && !p.leetcode && !p.tryhackme && !p.hackerrank && !p.codechef && !p.score) return [];

    const currentUser = window.apexAmplify ? window.apexAmplify.getCurrentUser() : null;
    const userHandle = localStorage.getItem('apex_chat_handle') || (currentUser ? currentUser.displayName : 'You');
    const { domain: userDomain } = this.getUserCollegeInfo();

    return [
      {
        id: currentUser ? currentUser.uid : 'user_me',
        username: userHandle,
        collegeDomain: userDomain,
        githubScore: (p.repos * 15) + (p.followers * 2),
        leetcodeScore: p.solvedCount * 10,
        streakDays: p.streakDays || 0,
        apexScore: p.score || 0,
        avatarUrl: p.avatarUrl || '',
        github: p.github,
        leetcode: p.leetcode,
        hackerrank: p.hackerrank,
        tryhackme: p.tryhackme,
        codechef: p.codechef,
        lastSyncedAt: p.lastSyncedAt || ''
      }
    ];
  }

  renderLeaderboard() {
    const container = document.getElementById('competition-leaderboard-list');
    if (!container) return;

    const { domain: myDomain } = this.getUserCollegeInfo();

    const list = this.leaderboardData.filter(item => {
      if (this.currentFilter === 'college') {
        if (!myDomain) return true;
        return (item.collegeDomain || '').toLowerCase() === myDomain.toLowerCase();
      }
      return true;
    });

    let collegeBannerHtml = '';
    if (this.currentFilter === 'college') {
      const domainDisplay = myDomain ? `@${myDomain}` : 'All Educational Domains';
      collegeBannerHtml = `
        <div style="padding: 10px 16px; background: rgba(0,230,118,0.08); border: 1px solid rgba(0,230,118,0.3); border-radius: 14px; margin-bottom: 14px; font-size: 13px; color: #a5d6a7; display: flex; align-items: center; justify-content: space-between;">
          <span>🎓 Filtered College Leaderboard: <strong>${domainDisplay}</strong></span>
          <span style="font-size: 11px; opacity: 0.8;">(${list.length} verified student${list.length === 1 ? '' : 's'})</span>
        </div>
      `;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:50px 20px; color:var(--text-muted); background:rgba(255,255,255,0.02); border-radius:var(--radius-md); border:1px solid var(--border-subtle);">
          <div style="font-size:36px; margin-bottom:10px;">🏆</div>
          <h4 style="font-size:16px; font-weight:700; color:#fff; margin-bottom:6px;">No Ranked Profiles Yet</h4>
          <p style="font-size:13px; max-width:400px; margin:0 auto 16px auto; line-height:1.5;">Click <strong>"Link Profiles"</strong> above to sync your GitHub, LeetCode, HackerRank, TryHackMe, and CodeChef handles.</p>
          <button class="btn-primary" onclick="window.competitionModule.openProfileModal()" style="width:auto; display:inline-block; padding:8px 20px;">🔗 Link Your Profiles</button>
        </div>
      `;
      return;
    }

    container.innerHTML = collegeBannerHtml + list.map((item, index) => {
      const rank = index + 1;
      let badge = `#${rank}`;
      if (rank === 1) badge = '🥇 1st';
      if (rank === 2) badge = '🥈 2nd';
      if (rank === 3) badge = '🥉 3rd';

      const displayName = item.username || item.displayName || 'Apex Student';
      const initial = displayName.charAt(0).toUpperCase();
      const domain = item.collegeDomain || '';
      const isEdu = domain.includes('.edu') || domain.includes('.ac.');
      const apexScore = item.apexScore ?? item.score ?? 0;
      const ghPts = item.githubScore ?? ((item.repos || 0) * 15);
      const lcPts = item.leetcodeScore ?? ((item.solvedCount || 0) * 10);

      const linkStyle = 'color:var(--text-muted);text-decoration:none;display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);';

      return `
        <div class="glass-panel" style="display:flex; align-items:center; gap:14px; padding:14px 18px; margin-bottom:10px; border-radius:var(--radius-md);">
          <div style="font-size:16px; font-weight:800; min-width:50px; color:${rank <= 3 ? '#ffffff' : 'var(--text-muted)'};">${badge}</div>
          <div style="width:38px; height:38px; border-radius:50%; background:rgba(255,255,255,0.12); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:15px; color:#fff; border:1px solid rgba(255,255,255,0.2); overflow:hidden;">
            ${item.avatarUrl ? `<img src="${this.escapeHtml(item.avatarUrl)}" alt="${this.escapeHtml(displayName)}" style="width:100%;height:100%;object-fit:cover;">` : initial}
          </div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span style="font-size:14px; font-weight:700; color:#fff;">${this.escapeHtml(displayName)}</span>
              ${isEdu ? `<span style="font-size:10px; padding:2px 6px; border-radius:10px; background:rgba(52,211,153,0.15); color:#34d399; border:1px solid rgba(52,211,153,0.3);">Verified ${this.escapeHtml(domain)}</span>` : ''}
            </div>
            <div style="font-size:11px; color:var(--text-muted); margin-top:5px; display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
              ${item.github ? `<a href="https://github.com/${this.escapeHtml(item.github)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">🐙 GitHub (${ghPts})</a>` : ''}
              ${item.leetcode ? `<a href="https://leetcode.com/u/${this.escapeHtml(item.leetcode)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">🧩 LeetCode (${lcPts})</a>` : ''}
              ${item.hackerrank ? `<a href="https://www.hackerrank.com/profile/${this.escapeHtml(item.hackerrank)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">🎯 HackerRank</a>` : ''}
              ${item.tryhackme ? `<a href="https://tryhackme.com/p/${this.escapeHtml(item.tryhackme)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">🛡️ TryHackMe</a>` : ''}
              ${item.codechef ? `<a href="https://www.codechef.com/users/${this.escapeHtml(item.codechef)}" target="_blank" rel="noopener noreferrer" style="${linkStyle}">👨‍🍳 CodeChef</a>` : ''}
              <span>🔥 Streak: <strong>${item.streakDays || 0}d</strong></span>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:18px; font-weight:900; color:#fff;">${apexScore}</div>
            <div style="font-size:10px; color:var(--text-muted); text-transform:uppercase;">Apex Points</div>
          </div>
        </div>
      `;
    }).join('');
  }

  escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}

window.CompetitionModule = CompetitionModule;
document.addEventListener('DOMContentLoaded', () => {
  window.competitionModule = new CompetitionModule();
});
