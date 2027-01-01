// The Broadsheet (v4) — Multi-Source Deduplicated Deck, Email OTP Sync,
// Accessible Ad-Free Reader (A-/A+ + Progress), Swipe-Up-to-Read, Undo Toast & PWA Install

(function () {
  const Algo = window.BroadsheetAlgo;
  const AudioEngine = window.BroadsheetAudio ? window.BroadsheetAudio.engine : null;
  const LOCAL_STORAGE_KEY = 'broadsheet_state_v1';
  const FEED_CACHE_KEY = 'broadsheet_feed_cache_v2';

  let state = Algo.createDefaultState();
  let currentUser = null; // { email, name, phone, saveDetails, initial } when signed in via OTP
  let guestProfile = { name: '', phone: '', email: '', saveDetails: true };
  let allArticles = [];
  let duplicatesMergedCount = 0;
  let deck = [];
  let currentTab = 'deck';
  let archiveFilter = 'all';
  let archiveSearchQuery = '';
  let isAnimatingSwipe = false;
  let saveTimer = null;
  let toastTimer = null;
  let toastActionCb = null;
  let activeReaderArticle = null;
  let activeReaderParagraphs = [];
  let activeReaderMode = 'full'; // 'full' | 'eli5'
  let activeEli5Data = null;
  let readerPushedHistory = false;
  let pendingFeedbackArticle = null;
  let pendingAuthEmail = '';
  let deferredInstallPrompt = null;

  const $ = (id) => document.getElementById(id);
  const el = {
    liveDot: $('liveDot'),
    mastheadSub: $('mastheadSub'),
    refreshBtn: $('refreshBtn'),
    accountHeaderBtn: $('accountHeaderBtn'),
    accountAvatarLetter: $('accountAvatarLetter'),
    deckLoading: $('deckLoading'),
    deckEmpty: $('deckEmpty'),
    emptyTitle: $('emptyTitle'),
    emptySub: $('emptySub'),
    emptyRefreshBtn: $('emptyRefreshBtn'),
    emptyResurfaceBtn: $('emptyResurfaceBtn'),
    cardStack: $('cardStack'),
    navArchiveCount: $('navArchiveCount'),
    navMusicDot: $('navMusicDot'),
    archiveSubtitle: $('archiveSubtitle'),
    archiveSearch: $('archiveSearch'),
    archiveFilters: $('archiveFilters'),
    archiveList: $('archiveList'),
    exportArchiveBtn: $('exportArchiveBtn'),
    statRated: $('statRated'),
    statLikeRatio: $('statLikeRatio'),
    statSaved: $('statSaved'),
    accountStatusBadge: $('accountStatusBadge'),
    accountPanelDesc: $('accountPanelDesc'),
    openAuthModalBtn: $('openAuthModalBtn'),
    logoutBtn: $('logoutBtn'),
    readingVibeControl: $('readingVibeControl'),
    dedupBadge: $('dedupBadge'),
    sourceToggles: $('sourceToggles'),
    primarySourceSelect: $('primarySourceSelect'),
    toggleSurprises: $('toggleSurprises'),
    surpriseSubcontrols: $('surpriseSubcontrols'),
    surpriseRateControl: $('surpriseRateControl'),
    toggleBreaking: $('toggleBreaking'),
    toggleHeartBoost: $('toggleHeartBoost'),
    sectionSliders: $('sectionSliders'),
    mutedSubtopicsGroup: $('mutedSubtopicsGroup'),
    mutedSubtopics: $('mutedSubtopics'),
    boostedKeywords: $('boostedKeywords'),
    mutedKeywords: $('mutedKeywords'),
    installAppDesc: $('installAppDesc'),
    installPwaBtn: $('installPwaBtn'),
    clearHistoryBtn: $('clearHistoryBtn'),
    resetAlgoBtn: $('resetAlgoBtn'),
    musicHeroCard: $('musicHeroCard'),
    musicStatusPill: $('musicStatusPill'),
    musicNowTitle: $('musicNowTitle'),
    musicNowSub: $('musicNowSub'),
    toggleMusic: $('toggleMusic'),
    musicMoodControl: $('musicMoodControl'),
    musicVolumeSlider: $('musicVolumeSlider'),
    musicVolumeVal: $('musicVolumeVal'),
    onboardingModal: $('onboardingModal'),
    onboardingTopics: $('onboardingTopics'),
    onboardingStartBtn: $('onboardingStartBtn'),
    onboardingSkipBtn: $('onboardingSkipBtn'),
    welcomePromptModal: $('welcomePromptModal'),
    feedbackModal: $('feedbackModal'),
    feedbackQuote: $('feedbackQuote'),
    feedbackOptions: $('feedbackOptions'),
    feedbackSkipBtn: $('feedbackSkipBtn'),
    authModal: $('authModal'),
    authCloseBtn: $('authCloseBtn'),
    authEmailForm: $('authEmailForm'),
    authNameInput: $('authNameInput'),
    authEmailInput: $('authEmailInput'),
    authPhoneInput: $('authPhoneInput'),
    authSaveDetails: $('authSaveDetails'),
    authEmailError: $('authEmailError'),
    authSendOtpBtn: $('authSendOtpBtn'),
    authSkipBtn: $('authSkipBtn'),
    authCodeForm: $('authCodeForm'),
    otpPreviewBanner: $('otpPreviewBanner'),
    authSentEmail: $('authSentEmail'),
    authCodeInput: $('authCodeInput'),
    authCodeError: $('authCodeError'),
    authVerifyOtpBtn: $('authVerifyOtpBtn'),
    authBackToEmailBtn: $('authBackToEmailBtn'),
    aboutModal: $('aboutModal'),
    aboutCloseBtn: $('aboutCloseBtn'),
    aboutStatusText: $('aboutStatusText'),
    aboutProfileForm: $('aboutProfileForm'),
    aboutNameInput: $('aboutNameInput'),
    aboutPhoneInput: $('aboutPhoneInput'),
    aboutEmailInput: $('aboutEmailInput'),
    aboutSaveDetails: $('aboutSaveDetails'),
    aboutProfileError: $('aboutProfileError'),
    aboutSaveBtn: $('aboutSaveBtn'),
    aboutSignInOtpBtn: $('aboutSignInOtpBtn'),
    aboutLogoutBtn: $('aboutLogoutBtn'),
    readerOverlay: $('readerOverlay'),
    readerProgressFill: $('readerProgressFill'),
    readerBackBtn: $('readerBackBtn'),
    readerDoneBtn: $('readerDoneBtn'),
    readerFontDown: $('readerFontDown'),
    readerFontUp: $('readerFontUp'),
    readerHeartBtn: $('readerHeartBtn'),
    readerExternalLink: $('readerExternalLink'),
    readerExternalLabel: $('readerExternalLabel'),
    readerScroll: $('readerScroll'),
    readerMeta: $('readerMeta'),
    readerHeadline: $('readerHeadline'),
    readerSummary: $('readerSummary'),
    readerByline: $('readerByline'),
    readerModeSwitch: $('readerModeSwitch'),
    readerFigure: $('readerFigure'),
    readerImg: $('readerImg'),
    readerCaption: $('readerCaption'),
    readerEli5Box: $('readerEli5Box'),
    readerBody: $('readerBody'),
    readerAlsoCovered: $('readerAlsoCovered'),
    toast: $('toast'),
    toastMessage: $('toastMessage'),
    toastActionBtn: $('toastActionBtn')
  };

  const isLocalDirect = (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(window.location.hostname)
  );

  function showToast(message, options = {}) {
    const duration = typeof options === 'number' ? options : (options.duration || 2400);
    const actionLabel = typeof options === 'object' ? options.actionLabel : null;
    const onAction = typeof options === 'object' ? options.onAction : null;

    el.toastMessage.textContent = message;
    toastActionCb = onAction || null;
    if (actionLabel && onAction) {
      el.toastActionBtn.textContent = actionLabel;
      el.toastActionBtn.classList.remove('hidden');
    } else {
      el.toastActionBtn.classList.add('hidden');
    }

    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove('show');
      toastActionCb = null;
    }, duration);
  }

  function relativeTime(isoOrTs) {
    if (!isoOrTs) return 'Today';
    const ts = typeof isoOrTs === 'number' ? isoOrTs * 1000 : Date.parse(isoOrTs);
    if (!ts || Number.isNaN(ts)) return 'Today';
    const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (diffMin < 1) return 'Now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h`;
    const diffDay = Math.floor(diffHr / 24);
    return diffDay === 1 ? '1d' : `${diffDay}d`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const PROFILE_STORAGE_KEY = 'broadsheet_guest_profile_v1';
  const FIRST_PROMPT_KEY = 'broadsheet_otp_prompted_v1';

  function loadGuestProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) guestProfile = { ...guestProfile, ...JSON.parse(raw) };
    } catch (_) {}
  }

  function saveGuestProfile() {
    try {
      if (guestProfile.saveDetails) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(guestProfile));
      } else {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
      }
    } catch (_) {}
  }

  // --- AUTH & ABOUT PROFILE ---
  async function checkAuthSession() {
    loadGuestProfile();
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        currentUser = data.signedIn
          ? {
              email: data.email,
              name: data.name || '',
              phone: data.phone || '',
              saveDetails: data.saveDetails !== false,
              initial: data.initial || (data.name || data.email || 'U')[0].toUpperCase()
            }
          : null;
      }
    } catch (_) {
      currentUser = null;
    }
    syncAuthUI();
  }

  function syncAuthUI() {
    const signedIn = Boolean(currentUser);
    const displayInitial = signedIn
      ? currentUser.initial
      : (guestProfile.name ? guestProfile.name[0].toUpperCase() : '');

    el.accountHeaderBtn.classList.toggle('signed-in', signedIn);
    const guestIcon = el.accountHeaderBtn.querySelector('.account-guest-icon');
    if (guestIcon) guestIcon.classList.toggle('hidden', Boolean(displayInitial));
    el.accountAvatarLetter.classList.toggle('hidden', !displayInitial);
    el.accountAvatarLetter.textContent = displayInitial;
    el.accountHeaderBtn.setAttribute(
      'aria-label',
      signedIn ? `About ${currentUser.name || currentUser.email}` : 'About and My Profile'
    );
    el.accountHeaderBtn.title = signedIn ? `About: ${currentUser.name || currentUser.email}` : 'About & Profile';

    if (el.accountStatusBadge) {
      el.accountStatusBadge.textContent = signedIn ? 'SYNCED' : 'GUEST MODE';
      el.accountStatusBadge.className = signedIn ? 'panel-badge-lime' : 'panel-badge-cyan';
    }
    if (el.accountPanelDesc) {
      el.accountPanelDesc.textContent = signedIn
        ? `Signed in as ${currentUser.name ? `${currentUser.name} (${currentUser.email})` : currentUser.email}. Your swipes, taste sliders, and Saved Archive sync privately.`
        : 'Sign in with a 6-digit Email OTP to sync your algorithm and Saved Archive privately across your phone and laptop.';
    }
    if (el.openAuthModalBtn) el.openAuthModalBtn.classList.toggle('hidden', signedIn);
    if (el.logoutBtn) el.logoutBtn.classList.toggle('hidden', !signedIn);
  }

  function openAboutModal() {
    const prof = currentUser || guestProfile;
    el.aboutNameInput.value = prof.name || '';
    el.aboutPhoneInput.value = prof.phone || '';
    el.aboutEmailInput.value = prof.email || '';
    el.aboutSaveDetails.checked = prof.saveDetails !== false;
    el.aboutProfileError.classList.add('hidden');

    if (currentUser) {
      el.aboutStatusText.textContent = `Signed in & synced via OTP (${currentUser.email}). Edit your details anytime below.`;
      el.aboutSignInOtpBtn.classList.add('hidden');
      el.aboutLogoutBtn.classList.remove('hidden');
    } else {
      el.aboutStatusText.textContent = 'Update your details below, or verify with OTP to sync your profile across devices.';
      el.aboutSignInOtpBtn.classList.remove('hidden');
      el.aboutLogoutBtn.classList.add('hidden');
    }

    el.aboutModal.classList.remove('hidden');
    setTimeout(() => el.aboutNameInput.focus(), 50);
  }

  function closeAboutModal() {
    el.aboutModal.classList.add('hidden');
  }

  function openAuthModal(isFirstLaunch = false) {
    el.authEmailForm.classList.remove('hidden');
    el.authCodeForm.classList.add('hidden');
    el.authEmailError.classList.add('hidden');
    el.authCodeError.classList.add('hidden');
    el.otpPreviewBanner.classList.add('hidden');
    el.authCodeInput.value = '';
    el.authNameInput.value = guestProfile.name || '';
    el.authEmailInput.value = guestProfile.email || '';
    el.authPhoneInput.value = guestProfile.phone || '';
    el.authSaveDetails.checked = guestProfile.saveDetails !== false;
    el.authSkipBtn.classList.toggle('hidden', !isFirstLaunch);
    el.authModal.classList.remove('hidden');
    setTimeout(() => (el.authNameInput.value ? el.authEmailInput.focus() : el.authNameInput.focus()), 60);
  }

  function closeAuthModal() {
    el.authModal.classList.add('hidden');
  }

  async function loadState() {
    let localRaw = null;
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) localRaw = JSON.parse(saved);
    } catch (_) {}

    let serverRaw = null;
    if (currentUser || isLocalDirect) {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (res.ok) {
          const payload = await res.json();
          if (payload && payload.state) serverRaw = payload.state;
        }
      } catch (_) {}
    }

    // Signed-in cloud account state takes priority; guests stay private in localStorage
    state = Algo.normalizeState(currentUser ? (serverRaw || localRaw) : (localRaw || serverRaw));
    persistStateImmediate();
  }

  function persistStateImmediate() {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function scheduleSave() {
    persistStateImmediate();
    if (!currentUser && !isLocalDirect) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state)
        });
      } catch (_) {}
    }, 200);
  }

  function updateMastheadSub() {
    const enabled = state.settings.enabledSources || { hindu: true, ie: true, ndtv: true, toi: true };
    const labels = [];
    if (enabled.hindu) labels.push('THE HINDU');
    if (enabled.ie) labels.push('IE');
    if (enabled.ndtv) labels.push('NDTV');
    if (enabled.toi) labels.push('TOI');
    el.mastheadSub.textContent = labels.length ? labels.join(' · ') : 'THE HINDU';
  }

  function loadCachedFeedsImmediate() {
    try {
      const raw = localStorage.getItem(FEED_CACHE_KEY);
      if (!raw) return false;
      const cached = JSON.parse(raw);
      if (cached && Array.isArray(cached.articles) && cached.articles.length) {
        allArticles = cached.articles;
        duplicatesMergedCount = cached.duplicatesMerged || 0;
        el.deckLoading.classList.add('hidden');
        rebuildDeck();
        return true;
      }
    } catch (_) {}
    return false;
  }

  function saveCachedFeeds(articles, mergedCount) {
    try {
      // Cache top 140 freshest articles locally so reopening the app renders in < 0.1s!
      const slim = articles.slice(0, 140);
      localStorage.setItem(FEED_CACHE_KEY, JSON.stringify({
        ts: Date.now(),
        duplicatesMerged: mergedCount || 0,
        articles: slim
      }));
    } catch (_) {}
  }

  // --- LIVE FEEDS ---
  async function fetchFeeds(force = false, isFollowUp = false) {
    el.liveDot.className = 'edition-dot loading';
    if (!isFollowUp) el.refreshBtn.classList.add('spinning');
    if (!allArticles.length) {
      el.deckLoading.classList.remove('hidden');
      el.deckEmpty.classList.add('hidden');
    }

    try {
      const url = force ? '/api/feeds?refresh=1' : '/api/feeds';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (Array.isArray(data.articles) && data.articles.length) {
        allArticles = data.articles;
        duplicatesMergedCount = data.duplicatesMerged || 0;
        saveCachedFeeds(allArticles, duplicatesMergedCount);
        rebuildDeck();
      }
      el.liveDot.className = data.stale ? 'edition-dot error' : 'edition-dot';

      // If server returned the ultra-fast Front Page pass during a cold start, silently pull the full 4-paper set 5s later!
      if (data.fastPass && !isFollowUp) {
        setTimeout(() => fetchFeeds(false, true), 5500);
      }

      if (force) {
        showToast(allArticles.length ? `Fresh edition loaded (${duplicatesMergedCount} duplicates merged)` : 'No fresh stories right now');
      }
    } catch (_) {
      el.liveDot.className = 'edition-dot error';
      el.deckLoading.classList.add('hidden');
      if (!allArticles.length) {
        el.deckEmpty.classList.remove('hidden');
        el.emptyTitle.textContent = 'Couldn’t load feeds right now';
        el.emptySub.textContent = 'Check your connection and tap Refresh to try again.';
      }
    } finally {
      el.refreshBtn.classList.remove('spinning');
      el.deckLoading.classList.add('hidden');
    }
  }

  // --- ACCESSIBLE AD-FREE IN-APP READER ---
  function applyReaderFontSize() {
    const size = state.settings.readerFontSize || 'md';
    el.readerScroll.setAttribute('data-font-size', size);
  }

  function stepReaderFontSize(delta) {
    const order = ['sm', 'md', 'lg'];
    const idx = order.indexOf(state.settings.readerFontSize || 'md');
    const next = order[Math.max(0, Math.min(order.length - 1, idx + delta))];
    state.settings.readerFontSize = next;
    applyReaderFontSize();
    scheduleSave();
  }

  function setReaderMode(mode) {
    activeReaderMode = mode;
    el.readerModeSwitch.querySelectorAll('[data-reader-mode]').forEach(btn => {
      const isActive = btn.dataset.readerMode === mode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    if (mode === 'eli5') {
      el.readerBody.classList.add('hidden');
      el.readerEli5Box.classList.remove('hidden');
      loadAndRenderEli5();
    } else {
      el.readerEli5Box.classList.add('hidden');
      el.readerBody.classList.remove('hidden');
    }
  }

  async function loadAndRenderEli5() {
    if (!activeReaderArticle) return;
    if (activeEli5Data && activeEli5Data.url === activeReaderArticle.url) {
      renderEli5Box(activeEli5Data);
      return;
    }

    el.readerEli5Box.innerHTML = `
      <div class="reader-loading">
        <div class="spinner"></div>
        <span>Breaking this down into simple plain English…</span>
      </div>
    `;

    const targetUrl = activeReaderArticle.url;
    try {
      const res = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          title: activeReaderArticle.title || '',
          summary: activeReaderArticle.summary || '',
          paragraphs: activeReaderParagraphs
        })
      });
      const data = await res.json();
      if (!activeReaderArticle || activeReaderArticle.url !== targetUrl) return;
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not summarize');

      activeEli5Data = { ...data, url: targetUrl };
      renderEli5Box(activeEli5Data);
    } catch (_) {
      if (!activeReaderArticle || activeReaderArticle.url !== targetUrl) return;
      el.readerEli5Box.innerHTML = `
        <div class="reader-notice">
          Couldn’t build the ELI5 summary right now — switch back to <strong>Full Article</strong> to read the report.
        </div>
      `;
    }
  }

  function renderEli5Box(data) {
    const sents = Array.isArray(data.sentences) ? data.sentences : [];
    const jargon = Array.isArray(data.jargon) ? data.jargon : [];
    const countLabel = `${sents.length} ${sents.length === 1 ? 'sentence' : 'sentences'} · ${data.weightLabel || 'Summary'}`;

    const jargonHtml = jargon.length
      ? `<div class="eli5-jargon">
           <span class="eli5-jargon-title">Words made simple</span>
           <div class="eli5-jargon-list">
             ${jargon.map(j => `<div class="eli5-jargon-item"><strong>${escapeHtml(j.term)}:</strong> ${escapeHtml(j.meaning)}</div>`).join('')}
           </div>
         </div>`
      : '';

    el.readerEli5Box.innerHTML = `
      <div class="eli5-header">
        <span class="eli5-pill">✦ ELI5 · Plain English</span>
        <span class="eli5-weight-tag">${escapeHtml(countLabel)}</span>
      </div>
      ${data.takeaway ? `<p class="eli5-takeaway">${escapeHtml(data.takeaway)}</p>` : ''}
      <ol class="eli5-list">
        ${sents.map((s, i) => `<li><span class="eli5-num">${i + 1}</span><span>${escapeHtml(s)}</span></li>`).join('')}
      </ol>
      ${jargonHtml}
    `;
  }

  async function openArticleReader(article) {
    if (!article) return;
    activeReaderArticle = article;
    activeReaderParagraphs = [];
    activeEli5Data = null;
    setReaderMode('full');

    try {
      if (!readerPushedHistory) {
        window.history.pushState({ broadsheetReader: true }, '');
        readerPushedHistory = true;
      }
    } catch (_) {}

    applyReaderFontSize();
    el.readerScroll.scrollTop = 0;
    el.readerProgressFill.style.width = '0%';
    el.readerExternalLink.href = article.url || '#';
    el.readerExternalLabel.textContent = `${article.sourceShort || 'Source'} ↗`;
    syncReaderHeartState();

    const catDiffers = article.category && article.category.toLowerCase() !== (article.sectionLabel || '').toLowerCase();
    el.readerMeta.innerHTML = `
      <span class="section-tag" data-section="${escapeHtml(article.section || 'national')}">${escapeHtml(article.sectionLabel || 'India')}</span>
      ${catDiffers ? `<span class="category-tag">${escapeHtml(article.category)}</span>` : ''}
      <span class="time-tag">${escapeHtml(relativeTime(article.publishedTs || article.publishedAt))}</span>
    `;
    el.readerHeadline.textContent = article.title || '';
    el.readerSummary.textContent = article.summary || '';
    el.readerSummary.classList.toggle('hidden', !article.summary);
    el.readerByline.textContent = `${article.source || 'The Hindu'}`;

    if (article.image) {
      el.readerImg.src = article.image;
      el.readerCaption.textContent = '';
      el.readerFigure.classList.remove('hidden');
    } else {
      el.readerFigure.classList.add('hidden');
    }

    // "Also covered by" multi-paper switcher inside reader
    const also = Array.isArray(article.alsoCoveredBy) ? article.alsoCoveredBy : [];
    if (also.length) {
      el.readerAlsoCovered.classList.remove('hidden');
      el.readerAlsoCovered.innerHTML = `
        <span class="also-covered-label">Also covered by (merged to avoid duplicates)</span>
        <div class="also-covered-links">
          ${also.map((v, i) => `<button type="button" class="also-covered-btn" data-alt-idx="${i}">Read ${escapeHtml(v.source)} version →</button>`).join('')}
        </div>
      `;
      el.readerAlsoCovered.querySelectorAll('.also-covered-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const v = also[parseInt(btn.dataset.altIdx, 10)];
          if (!v) return;
          openArticleReader({
            ...article,
            title: v.title || article.title,
            summary: v.summary || article.summary,
            url: v.url,
            source: v.source,
            sourceKey: v.sourceKey,
            sourceShort: v.sourceShort,
            image: v.image || article.image,
            alsoCoveredBy: [
              {
                source: article.source,
                sourceKey: article.sourceKey,
                sourceShort: article.sourceShort,
                title: article.title,
                summary: article.summary,
                url: article.url,
                image: article.image
              },
              ...also.filter(x => x.sourceKey !== v.sourceKey)
            ]
          });
        });
      });
    } else {
      el.readerAlsoCovered.classList.add('hidden');
    }

    el.readerBody.innerHTML = `
      <div class="reader-loading">
        <div class="spinner"></div>
        <span>Loading report from ${escapeHtml(article.source || 'The Hindu')}…</span>
      </div>
    `;

    el.readerOverlay.classList.remove('hidden');
    setTimeout(() => el.readerBackBtn.focus(), 40);

    try {
      const res = await fetch(`/api/article?url=${encodeURIComponent(article.url)}`);
      const data = await res.json();
      if (activeReaderArticle?.url !== article.url) return;

      if (data && data.ok) {
        const readTime = data.readMinutes ? ` · ${data.readMinutes} min read` : '';
        const authorPart = data.author ? `By ${data.author} · ` : '';
        el.readerByline.textContent = `${authorPart}${article.source || 'The Hindu'}${readTime}`;

        if (data.image) {
          el.readerImg.src = data.image;
          el.readerCaption.textContent = data.imageCaption || '';
          el.readerFigure.classList.remove('hidden');
        }

        const paragraphs = Array.isArray(data.paragraphs) ? data.paragraphs : [];
        activeReaderParagraphs = paragraphs;
        let bodyHtml = paragraphs.map(p => `<p>${escapeHtml(p)}</p>`).join('');

        if (data.isPaywalled && paragraphs.length < 4) {
          bodyHtml += `
            <div class="reader-notice">
              Subscriber story on <strong>${escapeHtml(article.source || 'The Hindu')}</strong>.
              <a href="${escapeHtml(article.url)}" target="_blank" rel="noopener noreferrer">Continue on ${escapeHtml(article.source || 'website')} ↗</a>
            </div>
          `;
        } else if (!paragraphs.length) {
          bodyHtml = `
            <div class="reader-notice">
              Full inline text wasn’t available for this update.
              <a href="${escapeHtml(article.url)}" target="_blank" rel="noopener noreferrer">Open on ${escapeHtml(article.source || 'source')} ↗</a>
            </div>
          `;
        }

        el.readerBody.innerHTML = bodyHtml;
        if (activeReaderMode === 'eli5') {
          activeEli5Data = null;
          loadAndRenderEli5();
        }
      } else {
        throw new Error('Parse error');
      }
    } catch (_) {
      if (activeReaderArticle?.url !== article.url) return;
      el.readerBody.innerHTML = `
        <div class="reader-notice">
          Couldn’t load the full text inline right now.
          <a href="${escapeHtml(article.url)}" target="_blank" rel="noopener noreferrer">Open on ${escapeHtml(article.source || 'source')} ↗</a>
        </div>
      `;
    }
  }

  function closeArticleReader(fromPopState = false) {
    if (el.readerOverlay.classList.contains('hidden')) return;
    el.readerOverlay.classList.add('hidden');
    activeReaderArticle = null;

    if (!fromPopState && readerPushedHistory) {
      readerPushedHistory = false;
      try { window.history.back(); } catch (_) {}
    } else {
      readerPushedHistory = false;
    }
  }

  function syncReaderHeartState() {
    if (!activeReaderArticle) return;
    el.readerHeartBtn.classList.toggle('saved', Boolean(state.archive[activeReaderArticle.id]));
  }

  // --- PERIODIC DISLIKE CHECK-IN ---
  function openFeedbackModal(article) {
    pendingFeedbackArticle = article;
    const options = Algo.buildDislikeOptions(article);

    el.feedbackQuote.textContent = `“${article.title}”`;
    el.feedbackOptions.innerHTML = options.map(opt => `
      <button type="button" class="feedback-opt-btn" data-feedback-id="${escapeHtml(opt.id)}">
        <strong>${escapeHtml(opt.label)}</strong>
        <small>${escapeHtml(opt.detail)}</small>
      </button>
    `).join('');

    el.feedbackOptions.querySelectorAll('.feedback-opt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        Algo.applyDislikeFeedback(state, article, btn.dataset.feedbackId);
        scheduleSave();
        closeFeedbackModal();
        rebuildDeck();
        showToast('Got it — fine-tuned your mix!');
      });
    });

    el.feedbackModal.classList.remove('hidden');
  }

  function closeFeedbackModal() {
    el.feedbackModal.classList.add('hidden');
    pendingFeedbackArticle = null;
  }

  // --- DECK RENDERING ---
  function rebuildDeck() {
    updateMastheadSub();
    deck = Algo.buildDeck(allArticles, state);
    renderDeck();
    updateArchiveBadge();
  }

  function renderDeck() {
    el.cardStack.innerHTML = '';

    if (!deck.length) {
      el.deckEmpty.classList.remove('hidden');
      el.emptyTitle.textContent = allArticles.length ? 'All caught up!' : 'No stories loaded';
      el.emptySub.textContent = allArticles.length
        ? 'Refresh for fresh headlines or replay skipped stories.'
        : 'Tap Fetch Fresh News to pull today’s live headlines.';
      return;
    }

    el.deckEmpty.classList.add('hidden');
    const visible = deck.slice(0, 3);
    for (let i = visible.length - 1; i >= 0; i--) {
      el.cardStack.appendChild(createCardElement(visible[i], i));
    }
  }

  function createCardElement(article, stackIndex) {
    const card = document.createElement('article');
    const meta = article.matchMeta || {};
    const isSaved = Boolean(state.archive[article.id]);

    card.className = 'news-card';
    if (stackIndex === 0) card.classList.add('top-card');
    else if (stackIndex === 1) card.classList.add('second-card');
    else card.classList.add('third-card');

    const badgeIcon = meta.type === 'hot' ? '🔥 ' : (meta.type === 'wildcard' ? '✦ ' : '');
    const badgeHtml = meta.badge
      ? `<span class="special-badge ${escapeHtml(meta.type || 'fresh')}">${badgeIcon}${escapeHtml(meta.badge)}</span>`
      : '<span></span>';

    const sourceChipHtml = `<span class="source-chip" data-source="${escapeHtml(article.sourceKey || 'hindu')}">${escapeHtml(article.source || 'The Hindu')}</span>`;

    const mediaHtml = article.image
      ? `<div class="card-media">
           <div class="card-top-badges">${badgeHtml}${sourceChipHtml}</div>
           <img src="${escapeHtml(article.image)}" alt="" loading="eager" referrerpolicy="no-referrer" />
         </div>`
      : `<div class="card-media no-photo">
           <div class="card-top-badges">${badgeHtml}${sourceChipHtml}</div>
           <div class="no-photo-watermark">${escapeHtml((article.source || 'THE HINDU').toUpperCase())}</div>
         </div>`;

    const summaryHtml = article.summary
      ? `<p class="card-summary">${escapeHtml(article.summary)}</p>`
      : `<p class="card-summary empty-summary">Tap or swipe up to read the full report ad-free.</p>`;

    const catDiffers = article.category && article.category.toLowerCase() !== (article.sectionLabel || '').toLowerCase();
    const alsoCount = Array.isArray(article.alsoCoveredBy) ? article.alsoCoveredBy.length : 0;
    const corroborationHtml = alsoCount > 0
      ? `<span class="corroboration-tag" title="Deduplicated across multiple papers">+${alsoCount} ${alsoCount === 1 ? 'paper' : 'papers'}</span>`
      : '';

    card.innerHTML = `
      <div class="swipe-stamp stamp-right">MORE LIKE THIS</div>
      <div class="swipe-stamp stamp-left">NOT FOR ME</div>
      <div class="card-accent-strip" data-section="${escapeHtml(article.section || 'national')}"></div>
      ${mediaHtml}
      <div class="card-body">
        <div class="card-meta-row">
          <span class="section-tag" data-section="${escapeHtml(article.section || 'national')}">${escapeHtml(article.sectionLabel || 'India')}</span>
          ${catDiffers ? `<span class="category-tag">${escapeHtml(article.category)}</span>` : ''}
          ${corroborationHtml}
          <span class="time-tag">${escapeHtml(relativeTime(article.publishedTs || article.publishedAt))}</span>
        </div>
        <div class="card-headline-link" role="button" tabindex="0" data-action="read">
          <h2 class="card-headline">${escapeHtml(article.title)}</h2>
        </div>
        ${summaryHtml}
      </div>
      <div class="card-footer">
        <button type="button" class="read-link" data-action="read">Read story →</button>
        <div class="card-footer-actions">
          <button type="button" class="undo-card-btn" data-action="undo" aria-label="Undo last swipe" title="Undo last swipe" ${state.swipeOrder.length ? '' : 'disabled'}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 14L4 9l5-5" />
              <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
            </svg>
          </button>
          <button type="button" class="save-heart-btn ${isSaved ? 'saved' : ''}" data-action="heart" aria-label="${isSaved ? 'Remove from Archive' : 'Save to Archive'}" title="${isSaved ? 'Saved in Archive' : 'Save to Archive'}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
        </div>
      </div>
    `;

    const img = card.querySelector('img');
    if (img) {
      img.addEventListener('error', () => {
        const media = card.querySelector('.card-media');
        if (media) {
          img.remove();
          media.classList.add('no-photo');
          const wm = document.createElement('div');
          wm.className = 'no-photo-watermark';
          wm.textContent = (article.source || 'THE HINDU').toUpperCase();
          media.appendChild(wm);
        }
      });
    }

    card.querySelectorAll('[data-action="read"]').forEach(trigger => {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (card.dataset.justDragged === '1') {
          card.dataset.justDragged = '0';
          return;
        }
        openArticleReader(article);
      });
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openArticleReader(article);
        }
      });
    });

    const undoBtn = card.querySelector('[data-action="undo"]');
    if (undoBtn) {
      undoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleUndo();
      });
    }

    const heartBtn = card.querySelector('[data-action="heart"]');
    if (heartBtn) {
      heartBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleHeartArticle(article);
      });
    }

    if (stackIndex === 0) attachDragHandlers(card, article);
    return card;
  }

  // Smooth Swipe Left/Right + Swipe Up to Read Physics
  function attachDragHandlers(card, article) {
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let dragging = false;
    let gestureAxis = null; // 'x' | 'y'
    let startTime = 0;

    const stampRight = card.querySelector('.stamp-right');
    const stampLeft = card.querySelector('.stamp-left');

    card.addEventListener('pointerdown', (e) => {
      if (isAnimatingSwipe) return;
      if (e.target.closest('button')) return;

      dragging = true;
      gestureAxis = null;
      card.dataset.justDragged = '0';
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dy = 0;
      startTime = Date.now();
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const curX = e.clientX - startX;
      const curY = e.clientY - startY;

      if (!gestureAxis) {
        if (Math.abs(curX) < 10 && Math.abs(curY) < 10) return;
        gestureAxis = Math.abs(curY) > Math.abs(curX) * 1.25 ? 'y' : 'x';
        card.dataset.justDragged = '1';
        card.classList.add('dragging');
        try { card.setPointerCapture(e.pointerId); } catch (_) {}
      }

      if (gestureAxis === 'x') {
        dx = curX;
        dy = curY * 0.25;
        card.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${dx * 0.045}deg)`;
        const progress = Math.min(1, Math.abs(dx) / 95);
        if (dx > 0) {
          stampRight.style.opacity = progress;
          stampLeft.style.opacity = 0;
        } else {
          stampLeft.style.opacity = progress;
          stampRight.style.opacity = 0;
        }
      } else if (gestureAxis === 'y' && curY < 0) {
        // Gentle upward pull preview toward ad-free reader
        dy = Math.max(-90, curY * 0.55);
        card.style.transform = `translate3d(0, ${dy}px, 0) scale(${1 + Math.abs(dy) * 0.0004})`;
      }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove('dragging');

      const elapsed = Math.max(1, Date.now() - startTime);
      const velocityX = Math.abs(dx) / elapsed;

      if (gestureAxis === 'x' && (Math.abs(dx) > 85 || (Math.abs(dx) > 42 && velocityX > 0.42))) {
        commitSwipe(dx > 0 ? 'right' : 'left', card);
      } else if (gestureAxis === 'y' && dy < -48) {
        card.style.transform = '';
        openArticleReader(article);
      } else {
        card.style.transform = '';
        stampRight.style.opacity = 0;
        stampLeft.style.opacity = 0;
      }
    };

    card.addEventListener('pointerup', endDrag);
    card.addEventListener('pointercancel', endDrag);

    // MacBook trackpad two-finger horizontal swipe
    let wheelAccum = 0;
    let wheelResetTimer = null;
    card.addEventListener('wheel', (e) => {
      if (isAnimatingSwipe) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
      e.preventDefault();
      wheelAccum += e.deltaX;
      clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => { wheelAccum = 0; }, 180);

      if (Math.abs(wheelAccum) > 70) {
        const dir = wheelAccum < 0 ? 'right' : 'left';
        wheelAccum = 0;
        commitSwipe(dir, card);
      }
    }, { passive: false });
  }

  function showSwipeToastWithUndo(direction) {
    let msg = direction === 'right' ? 'Liked' : 'Passed';
    if (direction === 'right') {
      if (state.stats.right === 1) msg = 'Interested! We’ll show you more like this.';
      else if (state.stats.right === 2) msg = 'Got it — tuning your feed toward this beat.';
      else if (state.stats.right === 3) msg = 'Nice pick! Your mix is learning fast.';
    } else {
      if (state.stats.left === 1) msg = 'Not your style — we’ll show less of this.';
      else if (state.stats.left === 2) msg = 'Passed! Dialing this topic down.';
      else if (state.stats.left === 3) msg = 'Noted — keeping these lighter.';
    }

    showToast(msg, {
      duration: 3200,
      actionLabel: 'Undo',
      onAction: handleUndo
    });
  }

  function commitSwipe(direction, existingTopCard = null) {
    if (isAnimatingSwipe || !deck.length) return;
    isAnimatingSwipe = true;

    const topArticle = deck[0];
    const card = existingTopCard || el.cardStack.querySelector('.top-card');

    if (card) {
      const stamp = card.querySelector(direction === 'right' ? '.stamp-right' : '.stamp-left');
      if (stamp) stamp.style.opacity = 1;

      const flyX = direction === 'right' ? window.innerWidth * 0.9 + 220 : -(window.innerWidth * 0.9 + 220);
      card.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease';
      card.style.transform = `translate3d(${flyX}px, 24px, 0) rotate(${direction === 'right' ? 20 : -20}deg)`;
      card.style.opacity = '0';
    }

    Algo.applySwipe(state, topArticle, direction);
    scheduleSave();

    const shouldAskWhy = Algo.shouldPromptDislikeFeedback(state, direction);
    if (!shouldAskWhy) {
      showSwipeToastWithUndo(direction);
    }

    setTimeout(() => {
      const nextId = deck[1] ? deck[1].id : null;
      const freshDeck = Algo.buildDeck(allArticles, state);

      if (nextId) {
        const idx = freshDeck.findIndex(a => a.id === nextId);
        if (idx > 0) {
          const [peeked] = freshDeck.splice(idx, 1);
          freshDeck.unshift(peeked);
        }
      }

      deck = freshDeck;
      isAnimatingSwipe = false;
      renderDeck();

      if (shouldAskWhy) openFeedbackModal(topArticle);
    }, 230);
  }

  function handleUndo() {
    if (isAnimatingSwipe || !state.swipeOrder.length) return;
    const restoredId = Algo.undoLastSwipe(state);
    if (!restoredId) return;
    scheduleSave();

    const freshDeck = Algo.buildDeck(allArticles, state);
    const idx = freshDeck.findIndex(a => a.id === restoredId);
    if (idx > 0) {
      const [restored] = freshDeck.splice(idx, 1);
      freshDeck.unshift(restored);
    }
    deck = freshDeck;
    renderDeck();
    showToast('Swiped story brought back');
  }

  function handleHeartArticle(article) {
    if (!article) return;
    const { saved } = Algo.toggleHeart(state, article);
    scheduleSave();

    if (deck[0] && deck[0].id === article.id) {
      const cardHeart = el.cardStack.querySelector('.top-card [data-action="heart"]');
      if (cardHeart) cardHeart.classList.toggle('saved', saved);
    }
    syncReaderHeartState();
    updateArchiveBadge();
    if (currentTab === 'archive') renderArchive();

    showToast(saved ? 'Saved to Archive ♥' : 'Removed from Archive');
  }

  // --- ARCHIVE VIEW ---
  function updateArchiveBadge() {
    const count = Object.keys(state.archive || {}).length;
    el.navArchiveCount.textContent = count;
    el.navArchiveCount.classList.toggle('hidden', count === 0);
  }

  function renderArchive() {
    const entries = Object.values(state.archive || {}).sort(
      (a, b) => Date.parse(b.savedAt || 0) - Date.parse(a.savedAt || 0)
    );
    const unreadCount = entries.filter(e => !e.read).length;

    el.archiveSubtitle.textContent = entries.length
      ? `${entries.length} saved · ${unreadCount} unread`
      : 'Tap ♥ on any card to save it here.';

    const sectionCounts = {};
    entries.forEach(({ article }) => {
      const sec = article.section || 'national';
      sectionCounts[sec] = (sectionCounts[sec] || 0) + 1;
    });

    const chips = [
      { key: 'all', label: `All (${entries.length})` },
      { key: 'unread', label: `Unread (${unreadCount})` }
    ];
    Algo.SECTIONS.forEach(s => {
      if (sectionCounts[s.key]) chips.push({ key: s.key, label: `${s.label} (${sectionCounts[s.key]})` });
    });

    if (!chips.some(c => c.key === archiveFilter)) archiveFilter = 'all';

    el.archiveFilters.innerHTML = chips
      .map(c => `<button type="button" class="chip-btn ${c.key === archiveFilter ? 'active' : ''}" data-filter="${c.key}">${escapeHtml(c.label)}</button>`)
      .join('');

    el.archiveFilters.querySelectorAll('.chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        archiveFilter = btn.dataset.filter;
        renderArchive();
      });
    });

    const q = archiveSearchQuery.trim().toLowerCase();
    const filtered = entries.filter(item => {
      if (archiveFilter === 'unread' && item.read) return false;
      if (archiveFilter !== 'all' && archiveFilter !== 'unread' && item.article.section !== archiveFilter) return false;
      if (!q) return true;
      const hay = `${item.article.title} ${item.article.summary || ''} ${item.article.sectionLabel || ''} ${item.article.source || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      el.archiveList.innerHTML = `
        <div class="archive-empty">
          <div class="heart-icon">♥</div>
          <p class="placeholder-title">${entries.length ? 'No matching stories' : 'Nothing saved yet'}</p>
          <p class="placeholder-sub">${entries.length ? 'Try another search or filter.' : 'Tap the heart at the bottom right of any story card to keep it here.'}</p>
        </div>
      `;
      return;
    }

    el.archiveList.innerHTML = filtered.map(item => {
      const a = item.article;
      return `
        <article class="archive-card ${item.read ? 'is-read' : ''}">
          <div class="archive-card-top">
            ${a.image ? `<img class="archive-thumb" src="${escapeHtml(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ''}
            <div style="flex:1; min-width:0;">
              <div class="archive-meta">
                <span class="section-tag" data-section="${escapeHtml(a.section || 'national')}">${escapeHtml(a.sectionLabel || 'India')}</span>
                <span class="category-tag">${escapeHtml(a.source || 'The Hindu')}</span>
                <span class="time-tag">${escapeHtml(relativeTime(item.savedAt))}</span>
              </div>
              <h3 class="archive-headline">
                <span role="button" tabindex="0" data-read-archive="${escapeHtml(a.id)}">${escapeHtml(a.title)}</span>
              </h3>
            </div>
          </div>
          ${a.summary ? `<p class="archive-summary">${escapeHtml(a.summary)}</p>` : ''}
          <div class="archive-actions">
            <button type="button" class="read-link" data-read-archive="${escapeHtml(a.id)}">Read story →</button>
            <div class="archive-action-group">
              <button type="button" class="mini-btn ${item.read ? 'active' : ''}" data-toggle-read="${escapeHtml(a.id)}">${item.read ? '✓ Read' : 'Mark Read'}</button>
              <button type="button" class="mini-btn remove" data-remove-archive="${escapeHtml(a.id)}">Remove</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    el.archiveList.querySelectorAll('[data-read-archive]').forEach(trigger => {
      const openSaved = (e) => {
        e.preventDefault();
        const id = trigger.dataset.readArchive;
        if (state.archive[id]?.article) openArticleReader(state.archive[id].article);
      };
      trigger.addEventListener('click', openSaved);
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') openSaved(e);
      });
    });

    el.archiveList.querySelectorAll('[data-toggle-read]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleRead;
        if (state.archive[id]) {
          state.archive[id].read = !state.archive[id].read;
          scheduleSave();
          renderArchive();
        }
      });
    });

    el.archiveList.querySelectorAll('[data-remove-archive]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.removeArchive;
        delete state.archive[id];
        scheduleSave();
        updateArchiveBadge();
        renderArchive();
        showToast('Removed from Archive');
      });
    });
  }

  function exportArchiveMarkdown() {
    const entries = Object.values(state.archive || {}).sort(
      (a, b) => Date.parse(b.savedAt || 0) - Date.parse(a.savedAt || 0)
    );
    if (!entries.length) {
      showToast('No saved stories to export yet');
      return;
    }

    const lines = [`# The Broadsheet — Saved Archive`, ''];
    entries.forEach(item => {
      const a = item.article;
      lines.push(`- **[${a.title}](${a.url})** _(${a.source || 'The Hindu'} · ${a.sectionLabel || 'News'})_${item.read ? ' ✓' : ''}`);
      if (a.summary) lines.push(`  > ${a.summary}`);
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `broadsheet-archive-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Exported Archive');
  }

  // --- MY TASTE VIEW ---
  function renderTaste() {
    const right = state.stats.right || 0;
    const left = state.stats.left || 0;
    const total = right + left;
    const saved = Object.keys(state.archive || {}).length;

    el.statRated.textContent = total;
    el.statLikeRatio.textContent = total ? `${Math.round((right / total) * 100)}%` : '—';
    el.statSaved.textContent = saved;
    syncAuthUI();

    // Reading Vibe
    const curVibe = state.settings.readingVibe || 'regular';
    el.readingVibeControl.querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.vibe === curVibe);
    });

    // Multi-source toggles + deduplication badge
    el.dedupBadge.textContent = `${duplicatesMergedCount} MERGED`;
    const enabled = state.settings.enabledSources || { hindu: true, ie: true, ndtv: true, toi: true };
    el.sourceToggles.innerHTML = Algo.SOURCES.map(src => `
      <label class="source-toggle-row">
        <div class="source-toggle-info">
          <strong>${escapeHtml(src.name)}</strong>
          <small>${escapeHtml(src.tagline)}</small>
        </div>
        <input type="checkbox" data-source-toggle="${src.key}" ${enabled[src.key] ? 'checked' : ''} />
      </label>
    `).join('');

    el.sourceToggles.querySelectorAll('[data-source-toggle]').forEach(cb => {
      cb.addEventListener('change', () => {
        const key = cb.dataset.sourceToggle;
        const nextEnabled = { ...state.settings.enabledSources, [key]: cb.checked };
        if (!Object.values(nextEnabled).some(Boolean)) {
          cb.checked = true;
          showToast('Keep at least one newspaper enabled');
          return;
        }
        state.settings.enabledSources = nextEnabled;
        scheduleSave();
        rebuildDeck();
        showToast('Updated your newspapers');
      });
    });

    el.primarySourceSelect.value = state.settings.primarySource || 'hindu';

    // Surprises
    const surprisesOn = state.settings.surprisesEnabled !== false;
    el.toggleSurprises.checked = surprisesOn;
    el.surpriseSubcontrols.classList.toggle('disabled', !surprisesOn);

    const curRate = state.settings.surpriseRate ?? 0.2;
    el.surpriseRateControl.querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.rate) - curRate) < 0.03);
    });

    el.toggleBreaking.checked = Boolean(state.settings.alwaysBreaking);
    el.toggleHeartBoost.checked = Boolean(state.settings.heartBoostsAlgo);

    // Beat Sliders
    const summary = Algo.getTasteSummary(state);
    el.sectionSliders.innerHTML = summary.sections.map(s => {
      const cls = s.weight > 0.2 ? 'pos' : (s.weight < -0.2 ? 'neg' : '');
      const sign = s.weight > 0 ? `+${s.weight}` : `${s.weight}`;
      return `
        <div class="slider-item">
          <div class="slider-top">
            <span class="slider-name">${escapeHtml(s.label)}</span>
            <span class="slider-val ${cls}" data-val-for="${s.key}">${sign}</span>
          </div>
          <input type="range" min="-10" max="10" step="0.5" value="${s.weight}" data-section-slider="${s.key}" aria-label="${escapeHtml(s.label)} preference" />
        </div>
      `;
    }).join('');

    el.sectionSliders.querySelectorAll('[data-section-slider]').forEach(input => {
      input.addEventListener('input', () => {
        const key = input.dataset.sectionSlider;
        const val = parseFloat(input.value);
        state.sectionWeights[key] = val;
        const badge = el.sectionSliders.querySelector(`[data-val-for="${key}"]`);
        if (badge) {
          badge.textContent = val > 0 ? `+${val}` : `${val}`;
          badge.className = `slider-val ${val > 0.2 ? 'pos' : (val < -0.2 ? 'neg' : '')}`;
        }
      });
      input.addEventListener('change', () => {
        scheduleSave();
        rebuildDeck();
        showToast('Rebalanced your feed');
      });
    });

    if (summary.mutedSubtopics.length) {
      el.mutedSubtopicsGroup.classList.remove('hidden');
      el.mutedSubtopics.innerHTML = summary.mutedSubtopics.map(st => `
        <span class="kw-pill sub">
          ${escapeHtml(st.label)}
          <button type="button" data-del-sub="${escapeHtml(st.key)}" aria-label="Reset ${escapeHtml(st.label)}">×</button>
        </span>
      `).join('');
    } else {
      el.mutedSubtopicsGroup.classList.add('hidden');
    }

    el.boostedKeywords.innerHTML = summary.boostedKeywords.length
      ? summary.boostedKeywords.map(k => `
          <span class="kw-pill pos">
            ${escapeHtml(k.word)}
            <button type="button" data-del-kw="${escapeHtml(k.word)}" aria-label="Remove ${escapeHtml(k.word)}">×</button>
          </span>
        `).join('')
      : '<span class="kw-empty">Swipe right on stories you enjoy to build this list.</span>';

    el.mutedKeywords.innerHTML = summary.mutedKeywords.length
      ? summary.mutedKeywords.map(k => `
          <span class="kw-pill neg">
            ${escapeHtml(k.word)}
            <button type="button" data-del-kw="${escapeHtml(k.word)}" aria-label="Remove ${escapeHtml(k.word)}">×</button>
          </span>
        `).join('')
      : '<span class="kw-empty">Swipe left on topics you want less of.</span>';

    document.querySelectorAll('[data-del-sub]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sub = btn.dataset.delSub;
        delete state.subtopicWeights[sub];
        if (sub === 'cricket') delete state.categoryWeights['Cricket'];
        scheduleSave();
        rebuildDeck();
        renderTaste();
        showToast('Reset sub-topic preference');
      });
    });

    document.querySelectorAll('[data-del-kw]').forEach(btn => {
      btn.addEventListener('click', () => {
        const kw = btn.dataset.delKw;
        delete state.keywordWeights[kw];
        scheduleSave();
        rebuildDeck();
        renderTaste();
        showToast(`Forgot "${kw}"`);
      });
    });
  }

  // --- DEDICATED MUSIC LOUNGE ---
  function syncMusicUI() {
    const enabled = Boolean(state.settings.musicEnabled);
    const playing = AudioEngine ? AudioEngine.isPlaying : false;
    const mood = state.settings.musicMood || 'sunrise';
    const volPct = Math.round((state.settings.musicVolume ?? 0.5) * 100);
    const moodMeta = window.BroadsheetAudio?.MOODS?.[mood] || { name: 'Sunrise Calm', subtitle: '' };

    if (el.navMusicDot) el.navMusicDot.classList.toggle('hidden', !playing);
    if (el.toggleMusic) el.toggleMusic.checked = enabled;
    if (el.musicHeroCard) el.musicHeroCard.classList.toggle('playing', playing);
    if (el.musicStatusPill) el.musicStatusPill.textContent = playing ? 'NOW PLAYING' : 'OFF AIR';
    if (el.musicNowTitle) el.musicNowTitle.textContent = playing ? moodMeta.name : 'Reading Soundtrack';
    if (el.musicNowSub) {
      el.musicNowSub.textContent = playing
        ? moodMeta.subtitle
        : 'Flip the switch or tap any track below to play background music while you read.';
    }

    if (el.musicMoodControl) {
      el.musicMoodControl.querySelectorAll('.track-card').forEach(card => {
        const active = card.dataset.mood === mood;
        card.classList.toggle('active', active);
        const stateTag = card.querySelector('.track-state');
        if (stateTag) stateTag.textContent = active ? (playing ? 'PLAYING' : 'SELECTED') : 'PLAY';
      });
    }

    if (el.musicVolumeSlider) el.musicVolumeSlider.value = volPct;
    if (el.musicVolumeVal) el.musicVolumeVal.textContent = `${volPct}%`;
  }

  function setMusicEnabled(shouldEnable, announce = true) {
    state.settings.musicEnabled = shouldEnable;
    scheduleSave();

    if (AudioEngine) {
      AudioEngine.setMood(state.settings.musicMood || 'sunrise');
      AudioEngine.setVolume(state.settings.musicVolume ?? 0.5);
      if (shouldEnable) AudioEngine.start();
      else AudioEngine.stop();
    }

    syncMusicUI();
    if (announce) {
      const moodName = window.BroadsheetAudio?.MOODS?.[state.settings.musicMood || 'sunrise']?.name || 'Music';
      showToast(shouldEnable ? `Playing ${moodName}` : 'Music paused');
    }
  }

  function setupAutoResumeMusicIfPreferred() {
    if (!state.settings.musicEnabled || !AudioEngine || AudioEngine.isPlaying) return;
    const resumeOnce = () => {
      if (state.settings.musicEnabled && !AudioEngine.isPlaying) {
        AudioEngine.setMood(state.settings.musicMood || 'sunrise');
        AudioEngine.setVolume(state.settings.musicVolume ?? 0.5);
        AudioEngine.start();
        syncMusicUI();
      }
      window.removeEventListener('pointerdown', resumeOnce);
      window.removeEventListener('keydown', resumeOnce);
    };
    window.addEventListener('pointerdown', resumeOnce, { once: true });
    window.addEventListener('keydown', resumeOnce, { once: true });
  }

  // --- FIRST-LAUNCH OTP PROFILE -> FLOATING SWIPE HINT -> BEAT PICKER ---
  function startFirstLaunchFlow() {
    const alreadyPromptedOtp = Boolean(localStorage.getItem(FIRST_PROMPT_KEY));
    if (!currentUser && !alreadyPromptedOtp) {
      localStorage.setItem(FIRST_PROMPT_KEY, '1');
      openAuthModal(true);
      return;
    }
    showWelcomePromptThenOnboarding();
  }

  function showWelcomePromptThenOnboarding() {
    el.welcomePromptModal.classList.remove('hidden');
    el.welcomePromptModal.onclick = () => {
      el.welcomePromptModal.classList.add('hidden');
      maybeShowOnboarding();
    };
  }

  function maybeShowOnboarding() {
    if (state.onboarded) return;
    const selected = new Set();

    el.onboardingTopics.innerHTML = Algo.SECTIONS.map(s => `
      <button type="button" class="topic-pick-btn" data-pick="${s.key}">${escapeHtml(s.label)}</button>
    `).join('');

    el.onboardingTopics.querySelectorAll('.topic-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.pick;
        if (selected.has(k)) {
          selected.delete(k);
          btn.classList.remove('selected');
        } else {
          selected.add(k);
          btn.classList.add('selected');
        }
      });
    });

    el.onboardingStartBtn.onclick = () => {
      selected.forEach(k => { state.sectionWeights[k] = 3.0; });
      state.onboarded = true;
      scheduleSave();
      el.onboardingModal.classList.add('hidden');
      rebuildDeck();
    };

    el.onboardingSkipBtn.onclick = () => {
      state.onboarded = true;
      scheduleSave();
      el.onboardingModal.classList.add('hidden');
    };

    el.onboardingModal.classList.remove('hidden');
  }

  // --- NAVIGATION ---
  function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-view').forEach(v => v.classList.remove('active'));
    const target = $(`view-${tab}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('.bottom-nav .nav-item').forEach(btn => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (tab === 'archive') renderArchive();
    if (tab === 'taste') renderTaste();
    if (tab === 'music') syncMusicUI();
  }

  // --- PWA SERVICE WORKER & INSTALL PROMPT ---
  function initPwa() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (el.installPwaBtn) el.installPwaBtn.classList.remove('hidden');
    });
    if (el.installPwaBtn) {
      el.installPwaBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        el.installPwaBtn.classList.add('hidden');
      });
    }
  }

  // --- EVENTS ---
  function bindEvents() {
    document.querySelectorAll('.bottom-nav .nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    el.toastActionBtn.addEventListener('click', () => {
      if (toastActionCb) {
        const cb = toastActionCb;
        toastActionCb = null;
        el.toast.classList.remove('show');
        cb();
      }
    });

    el.refreshBtn.addEventListener('click', () => fetchFeeds(true));
    el.emptyRefreshBtn.addEventListener('click', () => fetchFeeds(true));
    el.emptyResurfaceBtn.addEventListener('click', () => {
      state.swipes = {};
      state.swipeOrder = [];
      scheduleSave();
      rebuildDeck();
      showToast('Re-loaded stories');
    });

    // Account / About / OTP Events
    el.accountHeaderBtn.addEventListener('click', openAboutModal);
    el.aboutCloseBtn.addEventListener('click', closeAboutModal);
    el.aboutSignInOtpBtn.addEventListener('click', () => {
      closeAboutModal();
      openAuthModal(false);
    });

    el.aboutProfileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      el.aboutProfileError.classList.add('hidden');
      const name = el.aboutNameInput.value.trim();
      const phone = el.aboutPhoneInput.value.trim();
      const email = el.aboutEmailInput.value.trim();
      const saveDetails = el.aboutSaveDetails.checked;

      if (currentUser) {
        el.aboutSaveBtn.disabled = true;
        el.aboutSaveBtn.textContent = 'Saving…';
        try {
          const res = await fetch('/api/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone, email, saveDetails })
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || 'Could not save profile');
          currentUser = data.user;
          syncAuthUI();
          closeAboutModal();
          showToast('Profile saved');
        } catch (err) {
          el.aboutProfileError.textContent = err.message;
          el.aboutProfileError.classList.remove('hidden');
        } finally {
          el.aboutSaveBtn.disabled = false;
          el.aboutSaveBtn.textContent = 'Save Changes';
        }
      } else {
        guestProfile = { name, phone, email, saveDetails };
        saveGuestProfile();
        syncAuthUI();
        closeAboutModal();
        showToast(saveDetails ? 'Details saved on this device' : 'Updated for this session');
      }
    });

    const handleSignOut = async () => {
      try { await fetch('/api/auth/logout', { method: 'POST' }); } catch (_) {}
      currentUser = null;
      syncAuthUI();
      closeAboutModal();
      showToast('Signed out — now in private guest mode');
    };

    el.openAuthModalBtn.addEventListener('click', () => openAuthModal(false));
    el.authCloseBtn.addEventListener('click', () => {
      closeAuthModal();
      if (!state.onboarded && el.welcomePromptModal.classList.contains('hidden')) {
        showWelcomePromptThenOnboarding();
      }
    });
    el.authSkipBtn.addEventListener('click', () => {
      closeAuthModal();
      showWelcomePromptThenOnboarding();
    });

    el.authEmailForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = el.authEmailInput.value.trim();
      guestProfile = {
        name: el.authNameInput.value.trim(),
        phone: el.authPhoneInput.value.trim(),
        email,
        saveDetails: el.authSaveDetails.checked
      };
      saveGuestProfile();

      el.authEmailError.classList.add('hidden');
      el.authSendOtpBtn.disabled = true;
      el.authSendOtpBtn.textContent = 'Sending code…';

      try {
        const res = await fetch('/api/auth/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Could not send code');

        pendingAuthEmail = data.email;
        el.authSentEmail.textContent = data.email;
        el.authEmailForm.classList.add('hidden');
        el.authCodeForm.classList.remove('hidden');

        if (data.previewCode) {
          el.otpPreviewBanner.textContent = `Preview mode (add RESEND_API_KEY in cloud for live emails): your 6-digit code is ${data.previewCode}`;
          el.otpPreviewBanner.classList.remove('hidden');
        } else {
          el.otpPreviewBanner.classList.add('hidden');
        }
        setTimeout(() => el.authCodeInput.focus(), 50);
      } catch (err) {
        el.authEmailError.textContent = err.message;
        el.authEmailError.classList.remove('hidden');
      } finally {
        el.authSendOtpBtn.disabled = false;
        el.authSendOtpBtn.textContent = 'Send 6-Digit OTP';
      }
    });

    el.authCodeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = el.authCodeInput.value.trim();
      el.authCodeError.classList.add('hidden');
      el.authVerifyOtpBtn.disabled = true;
      el.authVerifyOtpBtn.textContent = 'Verifying…';

      try {
        const res = await fetch('/api/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: pendingAuthEmail,
            code,
            name: guestProfile.name,
            phone: guestProfile.phone,
            saveDetails: guestProfile.saveDetails,
            guestState: state
          })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'Invalid code');

        currentUser = data.user;
        if (data.state) {
          state = Algo.normalizeState(data.state);
          persistStateImmediate();
        }
        syncAuthUI();
        closeAuthModal();
        rebuildDeck();
        if (currentTab === 'taste') renderTaste();
        if (currentTab === 'archive') renderArchive();
        showToast(`Welcome${currentUser.name ? `, ${currentUser.name}` : ''}!`);
        if (!state.onboarded) showWelcomePromptThenOnboarding();
      } catch (err) {
        el.authCodeError.textContent = err.message;
        el.authCodeError.classList.remove('hidden');
      } finally {
        el.authVerifyOtpBtn.disabled = false;
        el.authVerifyOtpBtn.textContent = 'Verify & Create Profile';
      }
    });

    el.authBackToEmailBtn.addEventListener('click', () => {
      el.authCodeForm.classList.add('hidden');
      el.authEmailForm.classList.remove('hidden');
      el.authCodeError.classList.add('hidden');
    });

    el.logoutBtn.addEventListener('click', handleSignOut);
    el.aboutLogoutBtn.addEventListener('click', handleSignOut);

    // Reader
    el.readerModeSwitch.querySelectorAll('[data-reader-mode]').forEach(btn => {
      btn.addEventListener('click', () => setReaderMode(btn.dataset.readerMode));
    });
    el.readerBackBtn.addEventListener('click', () => closeArticleReader(false));
    el.readerDoneBtn.addEventListener('click', () => closeArticleReader(false));
    el.readerHeartBtn.addEventListener('click', () => handleHeartArticle(activeReaderArticle));
    el.readerFontDown.addEventListener('click', () => stepReaderFontSize(-1));
    el.readerFontUp.addEventListener('click', () => stepReaderFontSize(1));
    el.readerScroll.addEventListener('scroll', () => {
      const max = Math.max(1, el.readerScroll.scrollHeight - el.readerScroll.clientHeight);
      const pct = Math.min(100, Math.round((el.readerScroll.scrollTop / max) * 100));
      el.readerProgressFill.style.width = `${pct}%`;
    });
    window.addEventListener('popstate', () => {
      if (!el.readerOverlay.classList.contains('hidden')) closeArticleReader(true);
    });

    // Dislike Check-In Skip
    el.feedbackSkipBtn.addEventListener('click', () => {
      if (pendingFeedbackArticle) {
        Algo.applyDislikeFeedback(state, pendingFeedbackArticle, 'skip');
        scheduleSave();
      }
      closeFeedbackModal();
    });

    // Archive
    el.archiveSearch.addEventListener('input', (e) => {
      archiveSearchQuery = e.target.value;
      renderArchive();
    });
    el.exportArchiveBtn.addEventListener('click', exportArchiveMarkdown);

    // My Taste Controls
    el.readingVibeControl.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings.readingVibe = btn.dataset.vibe;
        scheduleSave();
        rebuildDeck();
        renderTaste();
        const label = btn.dataset.vibe === 'deep' ? 'Deep Reads' : (btn.dataset.vibe === 'lighter' ? 'Lighter Vibe' : 'Regular Mix');
        showToast(`Switched to ${label}`);
      });
    });

    el.primarySourceSelect.addEventListener('change', () => {
      state.settings.primarySource = el.primarySourceSelect.value;
      scheduleSave();
      rebuildDeck();
      showToast('Updated primary newspaper');
    });

    el.toggleSurprises.addEventListener('change', () => {
      state.settings.surprisesEnabled = el.toggleSurprises.checked;
      el.surpriseSubcontrols.classList.toggle('disabled', !el.toggleSurprises.checked);
      scheduleSave();
      rebuildDeck();
      showToast(el.toggleSurprises.checked ? 'Hot News & Wildcards on' : 'Hot News & Wildcards off');
    });

    el.surpriseRateControl.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        state.settings.surpriseRate = parseFloat(btn.dataset.rate);
        scheduleSave();
        rebuildDeck();
        renderTaste();
      });
    });

    el.toggleBreaking.addEventListener('change', () => {
      state.settings.alwaysBreaking = el.toggleBreaking.checked;
      scheduleSave();
      rebuildDeck();
    });

    el.toggleHeartBoost.addEventListener('change', () => {
      state.settings.heartBoostsAlgo = el.toggleHeartBoost.checked;
      scheduleSave();
    });

    el.clearHistoryBtn.addEventListener('click', () => {
      state.swipes = {};
      state.swipeOrder = [];
      scheduleSave();
      rebuildDeck();
      renderTaste();
      showToast('Cleared seen history');
    });

    el.resetAlgoBtn.addEventListener('click', () => {
      if (!confirm('Reset all weights, sub-topics, and seen history? Your Saved Archive stays safe.')) return;
      const preservedArchive = state.archive;
      state = Algo.createDefaultState();
      state.archive = preservedArchive;
      state.onboarded = true;
      scheduleSave();
      rebuildDeck();
      renderTaste();
      showToast('Algorithm reset');
    });

    // Dedicated Music Lounge
    el.toggleMusic.addEventListener('change', () => setMusicEnabled(el.toggleMusic.checked, true));

    el.musicMoodControl.querySelectorAll('.track-card').forEach(card => {
      card.addEventListener('click', () => {
        const mood = card.dataset.mood;
        state.settings.musicMood = mood;
        scheduleSave();
        if (AudioEngine) AudioEngine.setMood(mood);
        if (!state.settings.musicEnabled || (AudioEngine && !AudioEngine.isPlaying)) {
          setMusicEnabled(true, false);
        }
        syncMusicUI();
        const name = window.BroadsheetAudio?.MOODS?.[mood]?.name || mood;
        showToast(`Playing ${name}`);
      });
    });

    el.musicVolumeSlider.addEventListener('input', () => {
      const pct = parseInt(el.musicVolumeSlider.value, 10);
      el.musicVolumeVal.textContent = `${pct}%`;
      state.settings.musicVolume = pct / 100;
      if (AudioEngine) AudioEngine.setVolume(state.settings.musicVolume);
    });
    el.musicVolumeSlider.addEventListener('change', () => scheduleSave());

    // Keyboard accessibility
    window.addEventListener('keydown', (e) => {
      if (!el.aboutModal.classList.contains('hidden')) {
        if (e.key === 'Escape') { e.preventDefault(); closeAboutModal(); }
        return;
      }
      if (!el.authModal.classList.contains('hidden')) {
        if (e.key === 'Escape') { e.preventDefault(); closeAuthModal(); }
        return;
      }
      if (!el.readerOverlay.classList.contains('hidden')) {
        if (e.key === 'Escape') { e.preventDefault(); closeArticleReader(false); }
        return;
      }
      if (!el.feedbackModal.classList.contains('hidden')) {
        if (e.key === 'Escape') { e.preventDefault(); el.feedbackSkipBtn.click(); }
        return;
      }
      if (!el.welcomePromptModal.classList.contains('hidden')) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          el.welcomePromptModal.click();
        }
        return;
      }
      if (currentTab !== 'deck') return;
      if (!el.onboardingModal.classList.contains('hidden')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowLeft') { e.preventDefault(); commitSwipe('left'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); commitSwipe('right'); }
      else if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); handleUndo(); }
      else if (e.key === 's' || e.key === 'S') { e.preventDefault(); if (deck[0]) handleHeartArticle(deck[0]); }
    });
  }

  async function init() {
    initPwa();
    bindEvents();

    // 1. Render locally saved state & cached deck IMMEDIATELY (< 0.05s!) while cloud syncs in background
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) state = Algo.normalizeState(JSON.parse(saved));
    } catch (_) {}
    loadGuestProfile();
    updateMastheadSub();
    syncMusicUI();
    setupAutoResumeMusicIfPreferred();
    updateArchiveBadge();
    loadCachedFeedsImmediate();
    startFirstLaunchFlow();

    // 2. Fetch live feeds + check OTP session in parallel (no waterfall delay!)
    const feedsPromise = fetchFeeds(false);
    await checkAuthSession();
    await loadState();
    updateMastheadSub();
    syncMusicUI();
    updateArchiveBadge();
    if (allArticles.length) rebuildDeck();
    await feedsPromise;
  }

  init();
})();
