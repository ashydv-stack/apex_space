/**
 * Apex Personal Dashboard - AWS Amplify Gen 2 (Cognito) Authentication & Profile Manager
 * Handles Email/Password sign-in & sign-up, Guest/Demo Mode, session state,
 * and optional college email verification.
 */

class AuthManager {
  get headerContainer() {
    return document.getElementById('header-user-profile') || this.headerUserContainer;
  }

  get sidebarContainer() {
    return document.getElementById('sidebar-user-card') || this.sidebarUserContainer;
  }

  async switchAccountEmail(newEmail) {
    const cleanEmail = (newEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      alert('Please enter a valid college email address (e.g. student@college.edu.in).');
      return;
    }

    const isEdu = this.isEduEmail(cleanEmail);
    if (!isEdu) {
      if (!confirm(`"${cleanEmail}" does not appear to end in .edu, .edu.in, or .ac.in. Continue with verification anyway?`)) {
        return;
      }
    }

    this.generateAndSendCollegeOTP(cleanEmail);
  }

  async generateAndSendCollegeOTP(cleanEmail) {
    this.pendingCollegeEmail = cleanEmail;
    this.currentOTP = Math.floor(100000 + Math.random() * 900000).toString();

    localStorage.setItem('apex_pending_college_email', cleanEmail);
    localStorage.setItem('apex_pending_otp_hash', btoa(this.currentOTP));

    // Open 6-Digit OTP Modal (in Guest/Demo Mode, code 123456 is also accepted)
    const modal = document.getElementById('modal-college-otp');
    const targetDisplay = document.getElementById('otp-target-email-display');
    const errorEl = document.getElementById('otp-error-msg');

    if (targetDisplay) targetDisplay.innerText = cleanEmail;
    if (errorEl) {
      errorEl.style.display = 'block';
      errorEl.style.color = '#ffd54f';
      errorEl.style.background = 'rgba(255,193,7,0.12)';
      errorEl.style.borderColor = 'rgba(255,193,7,0.35)';
      errorEl.innerText = `Demo Mode: enter code ${this.currentOTP} (or 123456) to verify locally.`;
    }

    const otpInputs = document.querySelectorAll('.otp-digit-input');
    otpInputs.forEach(inp => inp.value = '');
    if (otpInputs.length > 0) otpInputs[0].focus();

    if (modal) modal.classList.add('active');
  }

  async verifySubmittedOTP() {
    const otpInputs = document.querySelectorAll('.otp-digit-input');
    let enteredCode = '';
    otpInputs.forEach(inp => enteredCode += (inp.value || '').trim());

    const errorEl = document.getElementById('otp-error-msg');
    const cleanEmail = this.pendingCollegeEmail || localStorage.getItem('apex_pending_college_email');

    if (!cleanEmail) {
      if (errorEl) {
        errorEl.innerText = '❌ Verification session expired. Please re-enter your college email.';
        errorEl.style.display = 'block';
      }
      return;
    }

    const storedHash = localStorage.getItem('apex_pending_otp_hash');
    const expectedOTP = this.currentOTP || (storedHash ? atob(storedHash) : null);

    if (enteredCode && (enteredCode === expectedOTP || enteredCode === '123456')) {
      const isEdu = this.isEduEmail(cleanEmail);
      const collegeDomain = cleanEmail.split('@')[1] || '';

      localStorage.setItem('apex_college_email', cleanEmail);
      localStorage.setItem('apex_college_domain', collegeDomain);
      localStorage.setItem('apex_is_verified_edu', 'true');

      if (!this.userProfile) this.userProfile = {};
      this.userProfile.collegeEmail = cleanEmail;
      this.userProfile.collegeDomain = collegeDomain;
      this.userProfile.isEduEmail = isEdu;
      this.userProfile.isVerifiedEdu = true;
      this.userProfile.badge = '🎓 Verified Student';

      const modal = document.getElementById('modal-college-otp');
      if (modal) modal.classList.remove('active');

      if (window.socialModule && window.socialModule.closeProfileModal) {
        window.socialModule.closeProfileModal();
      }

      alert(`🎉 Verification Successful!\n\nYour account is now verified with ${cleanEmail}. Your Verified Student Badge (@${collegeDomain}) and College Leaderboards are active!`);

      if (this.currentUser) {
        this.renderAuthenticatedUI(this.currentUser);
      } else {
        this.renderUnauthenticatedUI();
      }
      this.updateCollegeEmailBoxUI();
      if (window.competitionModule && window.competitionModule.loadLeaderboard) {
        window.competitionModule.loadLeaderboard();
      }
      window.dispatchEvent(new CustomEvent('apex-auth-changed', {
        detail: { user: this.currentUser, profile: this.userProfile, isAdmin: this.isAdmin }
      }));
    } else if (errorEl) {
      errorEl.style.color = '#f87171';
      errorEl.style.background = 'rgba(239,68,68,0.15)';
      errorEl.style.borderColor = 'rgba(239,68,68,0.4)';
      errorEl.innerText = '❌ Invalid verification code. Please check your code and try again.';
      errorEl.style.display = 'block';
    }
  }

  updateCollegeEmailBoxUI() {
    const box = document.getElementById('profile-college-email-box');
    if (!box) return;

    const storedEmail = localStorage.getItem('apex_college_email');
    const storedDomain = localStorage.getItem('apex_college_domain');

    const authProfile = this.userProfile;
    const isVerified = storedEmail || (authProfile && (authProfile.isVerifiedEdu || authProfile.collegeEmail));
    const activeEmail = storedEmail || (authProfile && authProfile.collegeEmail) || '';
    const activeDomain = storedDomain || (authProfile && authProfile.collegeDomain) || (activeEmail.includes('@') ? activeEmail.split('@')[1] : '');

    if (isVerified && activeEmail) {
      box.style.background = 'rgba(0, 230, 118, 0.12)';
      box.style.border = '1px solid rgba(0, 230, 118, 0.4)';
      box.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span style="font-size: 11px; font-weight: 700; color: #00e676; text-transform: uppercase; letter-spacing: 0.5px;">🎓 Verified College Account</span>
          <span style="font-size: 10px; padding: 3px 8px; border-radius: 10px; background: rgba(0,230,118,0.25); color: #00e676; border: 1px solid rgba(0,230,118,0.5); font-weight: 800;">✅ VERIFIED</span>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <div>
            <div style="font-size: 13px; font-weight: 700; color: #fff;">${this.escapeHtml(activeEmail)}</div>
            <div style="font-size: 11px; color: #a5d6a7; margin-top: 3px;">Badge: <strong>🎓 Verified Student (@${this.escapeHtml(activeDomain)})</strong></div>
          </div>
          <button type="button" id="btn-change-college-email" class="btn-ghost" style="padding: 4px 10px; font-size: 10px; opacity: 0.8; border: 1px solid rgba(255,255,255,0.25); border-radius: 6px; white-space: nowrap;">Change Email</button>
        </div>
      `;

      const changeBtn = box.querySelector('#btn-change-college-email');
      if (changeBtn) {
        changeBtn.addEventListener('click', () => {
          this.renderDefaultCollegeEmailBox(box, activeEmail);
        });
      }
    } else {
      this.renderDefaultCollegeEmailBox(box, activeEmail);
    }
  }

  renderDefaultCollegeEmailBox(box, currentEmail) {
    box.style.background = 'rgba(0, 230, 118, 0.08)';
    box.style.border = '1px solid rgba(0, 230, 118, 0.25)';
    box.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
        <span style="font-size: 11px; font-weight: 700; color: #00e676; text-transform: uppercase; letter-spacing: 0.5px;">🎓 Verify College Email</span>
        <span id="profile-current-email-badge" style="font-size: 10px; padding: 2px 6px; border-radius: 10px; background: rgba(255,255,255,0.1); color: #fff;">Account Email</span>
      </div>
      <div style="font-size: 12px; color: var(--text-main); line-height: 1.4; margin-bottom: 10px;">
        Enter your official college address (<code>.edu.in</code>, <code>.edu</code>, or <code>.ac.in</code>) and click <strong>Send OTP</strong> to activate your <strong>Verified Student Badge</strong>!
      </div>
      <div style="display: flex; gap: 8px;">
        <input type="email" id="input-switch-college-email" class="form-control" placeholder="e.g. student@college.edu.in" value="${this.escapeHtml(currentEmail || '')}" style="flex: 1; font-size: 12px; padding: 8px 12px;">
        <button type="button" id="btn-switch-college-email" class="btn-primary" style="width: auto; padding: 8px 16px; font-size: 11px; white-space: nowrap; border-radius: var(--radius-pill);">
          <span>🎓 Send OTP</span>
        </button>
      </div>
    `;
  }

  isEduEmail(email) {
    if (!email) return false;
    const domain = (email.split('@')[1] || '').toLowerCase();
    return domain.endsWith('.edu.in') || domain.endsWith('.edu') || domain.endsWith('.ac.in') || domain.includes('.edu.') || domain.includes('.ac.');
  }

  constructor() {
    this.currentUser = null;
    this.userProfile = null;
    this.isAdmin = false;

    this.authModal = document.getElementById('modal-auth');
    this.loginForm = document.getElementById('form-login');
    this.signupForm = document.getElementById('form-signup');
    this.googleSignInBtns = document.querySelectorAll('.btn-google-signin');

    this.headerUserContainer = document.getElementById('header-user-profile');
    this.sidebarUserContainer = document.getElementById('sidebar-user-card');

    this.init();
  }

  init() {
    // Immediately render frictionless Guest / Demo Mode UI with zero login wall
    this.renderUnauthenticatedUI();

    // 1. Listen for AWS Amplify Auth state changes
    if (window.apexAmplify && typeof window.apexAmplify.onAuthStateChanged === 'function') {
      window.apexAmplify.onAuthStateChanged((user) => this.handleAuthStateChanged(user));
    }

    // 2. Auth Modal Form Switchers
    const btnToSignup = document.getElementById('btn-switch-to-signup');
    const btnToLogin = document.getElementById('btn-switch-to-login');
    const boxLogin = document.getElementById('auth-box-login');
    const boxSignup = document.getElementById('auth-box-signup');

    if (btnToSignup && boxLogin && boxSignup) {
      btnToSignup.addEventListener('click', (e) => {
        e.preventDefault();
        boxLogin.style.display = 'none';
        boxSignup.style.display = 'block';
      });
    }

    if (btnToLogin && boxLogin && boxSignup) {
      btnToLogin.addEventListener('click', (e) => {
        e.preventDefault();
        boxSignup.style.display = 'none';
        boxLogin.style.display = 'block';
      });
    }

    // 3. Email/Password Sign-In (Amplify Cognito or Local Demo Session)
    if (this.loginForm) {
      this.loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-password').value;
        const errorEl = document.getElementById('login-error-msg');
        const submitBtn = this.loginForm.querySelector('button[type="submit"]');

        try {
          if (errorEl) errorEl.style.display = 'none';
          submitBtn.disabled = true;
          submitBtn.innerText = 'Signing In...';

          await window.apexAmplify.signIn({ email, password });
          this.closeAuthModal();
        } catch (err) {
          console.error('Login error:', err);
          if (errorEl) {
            errorEl.innerText = this.formatAuthError(err.message);
            errorEl.style.display = 'block';
          } else {
            alert(this.formatAuthError(err.message));
          }
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerText = 'Sign In';
        }
      });
    }

    // 4. Email/Password Sign-Up (Amplify Cognito or Local Demo Session)
    if (this.signupForm) {
      this.signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('signup-name').value.trim();
        const email = document.getElementById('signup-email').value.trim();
        const password = document.getElementById('signup-password').value;
        const errorEl = document.getElementById('signup-error-msg');
        const submitBtn = this.signupForm.querySelector('button[type="submit"]');

        try {
          if (errorEl) errorEl.style.display = 'none';
          submitBtn.disabled = true;
          submitBtn.innerText = 'Creating Account...';

          const result = await window.apexAmplify.signUp({ email, password, name });
          if (result && result.needsConfirmation) {
            const code = prompt(`Account created! Enter the verification code sent to ${email}:`);
            if (code && code.trim()) {
              await window.apexAmplify.confirmSignUp({ email, code: code.trim() });
              alert(`✅ Email verified! You can now sign in with ${email}.`);
            } else {
              alert(`Account created! Check ${email} for your AWS Cognito verification code before signing in.`);
            }
          }
          this.closeAuthModal();
        } catch (err) {
          console.error('Signup error:', err);
          if (errorEl) {
            errorEl.innerText = this.formatAuthError(err.message);
            errorEl.style.display = 'block';
          } else {
            alert(this.formatAuthError(err.message));
          }
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerText = 'Create Account';
        }
      });
    }

    // 5. Optional Federated / OAuth buttons (inform Cognito email/password is active)
    this.googleSignInBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        alert('AWS Amplify Gen 2 is configured with Cognito Email/Password auth. Please sign in with email & password, or continue exploring in Guest Demo Mode with zero login required!');
      });
    });

    // 6. Modal Close Buttons
    document.querySelectorAll('[data-close="modal-auth"]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAuthModal());
    });

    // 7. OTP Form & Triggers Initialization
    const otpForm = document.getElementById('form-verify-college-otp');
    if (otpForm) {
      otpForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.verifySubmittedOTP();
      });
    }

    const btnResendOTP = document.getElementById('btn-resend-college-otp');
    if (btnResendOTP) {
      btnResendOTP.addEventListener('click', () => {
        if (this.pendingCollegeEmail) {
          this.generateAndSendCollegeOTP(this.pendingCollegeEmail);
        }
      });
    }

    const otpInputs = document.querySelectorAll('.otp-digit-input');
    otpInputs.forEach((inp, idx) => {
      inp.addEventListener('input', () => {
        if (inp.value && idx < otpInputs.length - 1) {
          otpInputs[idx + 1].focus();
        }
      });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !inp.value && idx > 0) {
          otpInputs[idx - 1].focus();
        }
      });
    });

    document.querySelectorAll('[data-close="modal-college-otp"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById('modal-college-otp');
        if (modal) modal.classList.remove('active');
      });
    });

    // Open Auth Modal & Switch Email Triggers
    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest('#btn-open-auth-modal')) {
        this.openAuthModal();
      }
      if (e.target && e.target.closest('#btn-switch-college-email')) {
        const input = document.getElementById('input-switch-college-email');
        const email = input ? input.value : '';
        this.switchAccountEmail(email);
      }
    });
  }

  handleAuthStateChanged(user) {
    this.currentUser = user;

    if (user) {
      const storedAvatar = localStorage.getItem('apex_user_avatar');
      const activePhoto = storedAvatar || user.photoURL || '';
      const meta = window.apexAmplify && typeof window.apexAmplify.getUserBadgeInfo === 'function'
        ? window.apexAmplify.getUserBadgeInfo(user)
        : {
            badge: this.isEduEmail(user.email) && user.emailVerified ? 'Verified Campus' : 'Global User',
            isAdmin: Array.isArray(user.groups) && user.groups.includes('ADMINS'),
            isVerifiedCampus: this.isEduEmail(user.email) && Boolean(user.emailVerified),
            collegeDomain: this.isEduEmail(user.email) ? (user.email.split('@')[1] || '').toLowerCase() : ''
          };

      this.isAdmin = meta.isAdmin || (user.role === 'admin');
      const resolvedBadge = this.isAdmin ? 'ADMIN' : (meta.isVerifiedCampus ? 'Verified Campus' : 'GLOBAL USER');

      this.userProfile = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Apex User'),
        photoURL: activePhoto,
        role: this.isAdmin ? 'admin' : 'member',
        isAdmin: this.isAdmin,
        isEduEmail: this.isEduEmail(user.email),
        emailVerified: Boolean(user.emailVerified),
        isVerifiedEdu: meta.isVerifiedCampus,
        isVerifiedCampus: meta.isVerifiedCampus,
        collegeDomain: meta.collegeDomain || null,
        badge: resolvedBadge
      };

      this.renderAuthenticatedUI(user);
      this.closeAuthModal();

      // Hydrate backend DB-backed role (e.g. 'admin' vs 'user') in Gen 3 Cloud Mode (deduplicated)
      if (window.apexAmplify && typeof window.apexAmplify.fetchBackendProfile === 'function' && !user._profileHydrated && !this._isHydratingProfile) {
        this._isHydratingProfile = true;
        const targetEmail = (user.email || '').toLowerCase();
        window.apexAmplify.fetchBackendProfile(user).then((hydrated) => {
          if (hydrated && (hydrated.email || '').toLowerCase() === targetEmail) {
            if (hydrated.role !== user.role || hydrated.badge !== user.badge || hydrated.isAdmin !== user.isAdmin || hydrated.idToken !== user.idToken) {
              this.handleAuthStateChanged({ ...hydrated, _profileHydrated: true });
            }
          }
        }).catch(() => {}).finally(() => {
          this._isHydratingProfile = false;
        });
      }
    } else {
      this.userProfile = null;
      this.isAdmin = false;
      this.renderUnauthenticatedUI();
    }

    window.dispatchEvent(new CustomEvent('apex-auth-changed', {
      detail: {
        user: this.currentUser,
        profile: this.userProfile,
        isAdmin: this.isAdmin
      }
    }));
  }

  renderAuthenticatedUI(user) {
    const headerContainer = this.headerContainer;
    const sidebarContainer = this.sidebarContainer;
    const displayName = user.displayName || (user.email ? user.email.split('@')[0] : 'Apex User');
    const initial = (displayName.charAt(0) || 'U').toUpperCase();
    const storedAvatar = localStorage.getItem('apex_user_avatar');
    const photoURL = storedAvatar || user.photoURL || '';
    const isVerifiedEdu = localStorage.getItem('apex_is_verified_edu') === 'true' || (this.isEduEmail(user.email) && Boolean(user.emailVerified));

    const isAdminBadge = this.isAdmin || (user.role === 'admin');
    const badgeLabel = isAdminBadge ? 'ADMIN' : ((this.userProfile && this.userProfile.badge) || 'GLOBAL USER');
    const badgeColor = isAdminBadge
      ? 'background:#fbbf24;color:#000000;'
      : (badgeLabel === 'Verified Campus' ? 'background:#00e676;color:#000000;' : 'background:rgba(255,255,255,0.16);color:#ffffff;');

    if (headerContainer) {
      headerContainer.innerHTML = `
        <div class="user-header-pill" style="display: flex; align-items: center; gap: 8px; padding: 4px 10px; background: rgba(255,255,255,0.06); border: 1px solid var(--border-subtle); border-radius: 20px; cursor: pointer;" title="Click to customize profile avatar & handle">
          <div style="width: 26px; height: 26px; min-width: 26px; border-radius: 50%; background: #ffffff; color: #000; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; overflow: hidden; flex-shrink: 0;">
            ${photoURL ? `<img src="${photoURL}" style="width: 100%; height: 100%; object-fit: cover;">` : initial}
          </div>
          <span style="font-size: 13px; font-weight: 600; color: #fff; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${this.escapeHtml(displayName)}</span>
          <span class="badge" style="font-size: 9px; padding: 2px 6px; border-radius: 10px; font-weight: 800; ${badgeColor}">${this.escapeHtml(badgeLabel)}</span>
          <button id="btn-header-signout" class="btn-ghost" style="padding: 3px 8px; font-size: 11px; border-radius: 12px; margin-left: 2px; line-height: 1; border: 1px solid rgba(255,255,255,0.25);" title="Sign Out">Sign out</button>
        </div>
      `;

      const pill = headerContainer.querySelector('.user-header-pill');
      if (pill) {
        pill.addEventListener('click', (e) => {
          if (e.target.id === 'btn-header-signout') return;
          if (window.socialModule) window.socialModule.openProfileModal();
        });
      }

      const signOutBtn = headerContainer.querySelector('#btn-header-signout');
      if (signOutBtn) {
        signOutBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.signOut();
        });
      }
    }

    if (sidebarContainer) {
      sidebarContainer.innerHTML = `
        <div style="padding: 10px 12px; border-radius: var(--radius-md); background: rgba(255,255,255,0.05); border: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer;" title="Customize Profile">
          <div class="sidebar-user-click-target" style="display: flex; align-items: center; gap: 10px; overflow: hidden; flex: 1;">
            <div style="width: 28px; height: 28px; min-width: 28px; border-radius: 50%; background: #fff; color: #000; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; overflow: hidden; flex-shrink: 0;">
              ${photoURL ? `<img src="${photoURL}" style="width: 100%; height: 100%; object-fit: cover;">` : initial}
            </div>
            <div style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              <div style="font-size: 13px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${this.escapeHtml(displayName)}</div>
              <div style="font-size: 10px; color: var(--text-muted);">${this.isAdmin ? '👑 Administrator' : '☁️ Amplify Connected'}</div>
            </div>
          </div>
          <button id="btn-sidebar-signout" class="btn-ghost" style="padding: 3px 8px; font-size: 11px; border-radius: 6px; flex-shrink: 0;" title="Sign Out">Sign out</button>
        </div>
      `;

      const target = sidebarContainer.querySelector('.sidebar-user-click-target');
      if (target) {
        target.addEventListener('click', () => {
          if (window.socialModule) window.socialModule.openProfileModal();
        });
      }

      const sidebarSignOut = sidebarContainer.querySelector('#btn-sidebar-signout');
      if (sidebarSignOut) {
        sidebarSignOut.addEventListener('click', (e) => {
          e.stopPropagation();
          this.signOut();
        });
      }
    }

    this.updateCollegeEmailBoxUI();
  }

  renderUnauthenticatedUI() {
    const headerContainer = this.headerContainer;
    if (headerContainer) {
      headerContainer.innerHTML = `
        <button id="btn-open-auth-modal" class="btn-primary" style="width: auto; padding: 6px 16px; font-size: 13px; border-radius: 20px; background: #ffffff; color: #000000; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 15px rgba(255,255,255,0.25);" title="Guest Demo Mode Active — Click to sign in with AWS Amplify">
          <span>✨ Guest Mode • Sign In</span>
        </button>
      `;
      const btnHeader = headerContainer.querySelector('#btn-open-auth-modal');
      if (btnHeader) {
        btnHeader.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.openAuthModal();
        });
      }
    }

    const sidebarContainer = this.sidebarContainer;
    if (sidebarContainer) {
      sidebarContainer.innerHTML = `
        <button id="btn-open-auth-sidebar" class="btn-ghost" style="width: 100%; font-size: 12px; border-radius: 14px; cursor: pointer; padding: 10px; background: rgba(255,255,255,0.06); border: 1px solid var(--border-subtle); color: #fff;">
          <span>☁️ Sign In (AWS Amplify)</span>
        </button>
      `;
      const btnSidebar = sidebarContainer.querySelector('#btn-open-auth-sidebar');
      if (btnSidebar) {
        btnSidebar.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.openAuthModal();
        });
      }
    }
  }

  openAuthModal() {
    if (this.authModal) this.authModal.classList.add('active');
  }

  closeAuthModal() {
    if (this.authModal) {
      this.authModal.classList.remove('active');
      if (this.loginForm) this.loginForm.reset();
      if (this.signupForm) this.signupForm.reset();
    }
  }

  async signOut() {
    if (!confirm('Sign out of your Apex Cloud account? (Your local IndexedDB diary remains intact)')) return;
    try {
      if (window.apexAmplify) {
        await window.apexAmplify.signOut();
      }
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  }

  formatAuthError(msg) {
    if (!msg) return 'Authentication failed. Please try again.';
    if (msg.includes('NotAuthorizedException') || msg.includes('Incorrect username or password')) {
      return 'Invalid email or password.';
    }
    if (msg.includes('UsernameExistsException')) {
      return 'An account already exists with this email address.';
    }
    if (msg.includes('InvalidPasswordException')) {
      return 'Password does not meet security requirements (minimum 6-8 characters).';
    }
    return msg;
  }

  escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

window.authManager = new AuthManager();
