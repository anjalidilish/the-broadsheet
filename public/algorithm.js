// Broadsheet Personal Algorithm Engine (v4)
// Multi-source deduplicated recommender (The Hindu + Deccan Herald + Times of India),
// Reading Vibe modes, sub-topic intelligence, periodic dislike check-ins & anti-streak diversity.

(function (global) {
  const SECTIONS = [
    { key: 'national',      label: 'India',               tagline: 'Politics, states, policy & courts' },
    { key: 'international', label: 'World',               tagline: 'Global affairs & geopolitics' },
    { key: 'business',      label: 'Business',            tagline: 'Markets, economy & industry' },
    { key: 'scitech',       label: 'Science & Tech',      tagline: 'AI, space, gadgets & research' },
    { key: 'opinion',       label: 'Opinion & Editorial', tagline: 'Essays, columns & analysis' },
    { key: 'environment',   label: 'Environment',         tagline: 'Climate, nature & energy' },
    { key: 'sport',         label: 'Sport',               tagline: 'Cricket, football, tennis, chess & more' },
    { key: 'entertainment', label: 'Entertainment',       tagline: 'Cinema, music, arts & reviews' },
    { key: 'lifestyle',     label: 'Life & Culture',      tagline: 'Books, society, food & travel' }
  ];

  const SOURCES = [
    { key: 'hindu', name: 'The Hindu',          short: 'TH',   tagline: 'In-depth journalism & editorials' },
    { key: 'ie',    name: 'The Indian Express', short: 'IE',   tagline: 'Investigative reporting & Explained' },
    { key: 'ndtv',  name: 'NDTV',               short: 'NDTV', tagline: 'Fast breaking news, Tech & Sport' },
    { key: 'toi',   name: 'Times of India',     short: 'TOI',  tagline: 'Broad national & lifestyle desk' }
  ];

  const DEEP_SECTIONS = new Set(['opinion', 'scitech', 'international', 'business', 'environment']);
  const LIGHTER_SECTIONS = new Set(['lifestyle', 'entertainment', 'sport', 'scitech', 'environment']);

  const SUBTOPIC_RULES = [
    { key: 'cricket',     label: 'Cricket',             regex: /\b(cricket|ipl|bcci|icc|ranji|ashes|t20|odi|test match|wicket|batsman|batter|bowler|kohli|rohit|bumrah|dhoni|ashwin|csk|rcb|mi|wpl)\b/i },
    { key: 'football',    label: 'Football',            regex: /\b(football|soccer|fifa|premier league|la liga|champions league|isl|messi|ronaldo|arsenal|liverpool|manchester|barcelona|madrid)\b/i },
    { key: 'tennis',      label: 'Tennis',              regex: /\b(tennis|atp|wta|wimbledon|grand slam|australian open|french open|us open|djokovic|alcaraz|sinner|swiatek|sabalenka)\b/i },
    { key: 'chess',       label: 'Chess',               regex: /\b(chess|fide|grandmaster|carlsen|gukesh|praggnanandhaa|rapid chess|blitz|checkmate)\b/i },
    { key: 'badminton',   label: 'Badminton',           regex: /\b(badminton|bwf|sindhu|lakshya|satwik|chirag|shuttle)\b/i },
    { key: 'politics',    label: 'Political angle',     regex: /\b(bjp|congress|dmk|aiadmk|aap|tmc|cpi|rjd|jdu|mp|mla|parliament|lok sabha|rajya sabha|election|poll|cabinet|party|opposition|minister|cm|pm|modi|rahul|trump|governance|bill|resolution)\b/i },
    { key: 'crime',       label: 'Crime & Police',      regex: /\b(police|arrested|murder|killed|accused|probe|cbi|ed|cybercrime|scam|fraud|raid|custody|drug|narcotics)\b/i },
    { key: 'cinema',      label: 'Cinema & Reviews',    regex: /\b(movie|film|cinema|box office|trailer|actor|actress|director|ott|netflix|review|bollywood|kollywood|tollywood|sandalwood|iffk)\b/i },
    { key: 'markets',     label: 'Stocks & Markets',    regex: /\b(sensex|nifty|stock|shares|ipo|sebi|rbi|rupee|inflation|gdp|earnings|quarter|mutual fund|bull|bear)\b/i },
    { key: 'ai_tech',     label: 'AI & Big Tech',       regex: /\b(\bai\b|artificial intelligence|openai|google|apple|microsoft|meta|cyber|iphone|android|chip|semiconductor|quantum|startup)\b/i },
    { key: 'space',       label: 'Space & Astronomy',   regex: /\b(isro|nasa|space|rocket|satellite|orbit|moon|mars|asteroid|telescope|galaxy|astronaut)\b/i },
    { key: 'climate',     label: 'Climate & Wildlife',  regex: /\b(climate|emissions|warming|wildlife|tiger|elephant|forest|drought|flood|renewable|solar|pollution|aqi)\b/i }
  ];

  const SHORT_TOPIC_WORDS = new Set([
    'ai', 'rbi', 'gdp', 'ipl', 'usa', 'uk', 'eu', 'un', 'tax', 'oil', 'war',
    'ev', '5g', 'f1', 'art', 'law', 'ngo', 'gst', 'sebi', 'isro', 'nasa', 'nato'
  ]);

  const STOPWORDS = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'over', 'after',
    'amid', 'under', 'about', 'against', 'between', 'during', 'before', 'while',
    'where', 'when', 'what', 'which', 'their', 'there', 'these', 'those', 'have',
    'has', 'had', 'will', 'would', 'could', 'should', 'being', 'been', 'were',
    'they', 'them', 'says', 'said', 'say', 'tells', 'told', 'calls', 'called',
    'urges', 'urged', 'seeks', 'sought', 'asks', 'asked', 'wants', 'needs',
    'makes', 'made', 'takes', 'took', 'gives', 'gave', 'gets', 'got', 'goes',
    'went', 'comes', 'came', 'sees', 'seen', 'shows', 'held', 'hold', 'sets',
    'new', 'more', 'most', 'some', 'many', 'much', 'very', 'just', 'only', 'also',
    'even', 'still', 'back', 'down', 'away', 'near', 'here', 'than', 'then',
    'first', 'last', 'next', 'year', 'years', 'month', 'months', 'week', 'weeks',
    'today', 'live', 'updates', 'update', 'report', 'reports', 'news', 'hindu',
    'chief', 'minister', 'leader', 'leaders', 'officials', 'government', 'govt',
    'state', 'city', 'high', 'major', 'likely', 'plan', 'plans', 'move', 'case',
    'two', 'three', 'four', 'five', 'crore', 'lakh', 'days', 'day', 'time', 'not',
    'but', 'are', 'was', 'its', 'his', 'her', 'our', 'you', 'your', 'all', 'out',
    'off', 'now', 'how', 'why', 'who', 'may', 'can', 'did', 'does', 'one', 'per',
    'own', 'she', 'him', 'left', 'right', 'again', 'vows', 'tries', 'issues',
    'failed', 'attempt', 'return', 'deeply', 'several', 'another', 'other',
    'others', 'through', 'without', 'within', 'following', 'according',
    'million', 'billion', 'percent', 'india', 'indian', 'world', 'national'
  ]);

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function round1(val) {
    return Math.round(val * 10) / 10;
  }

  function createDefaultState() {
    const sectionWeights = {};
    SECTIONS.forEach(s => { sectionWeights[s.key] = 0; });
    return {
      version: 4,
      onboarded: false,
      sectionWeights,
      categoryWeights: {},
      subtopicWeights: {},
      keywordWeights: {},
      swipes: {},
      swipeOrder: [],
      archive: {},
      stats: {
        right: 0,
        left: 0,
        hearts: 0,
        swipesSinceFeedback: 0
      },
      settings: {
        surprisesEnabled: true,
        surpriseRate: 0.2,
        alwaysBreaking: true,
        heartBoostsAlgo: true,
        readingVibe: 'regular', // 'regular' | 'deep' | 'lighter'
        readerFontSize: 'md',   // 'sm' | 'md' | 'lg'
        primarySource: 'hindu',
        enabledSources: {
          hindu: true,
          ie: true,
          ndtv: true,
          toi: true
        },
        musicEnabled: false,
        musicMood: 'sunrise',
        musicVolume: 0.50
      }
    };
  }

  function normalizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    const rawSettings = raw.settings || {};
    const settings = {
      ...base.settings,
      ...rawSettings,
      enabledSources: {
        ...base.settings.enabledSources,
        ...(rawSettings.enabledSources || {})
      }
    };
    if (!['sunrise', 'groovy', 'jazz'].includes(settings.musicMood)) settings.musicMood = 'sunrise';
    if (!['regular', 'deep', 'lighter'].includes(settings.readingVibe)) settings.readingVibe = 'regular';
    if (!['sm', 'md', 'lg'].includes(settings.readerFontSize)) settings.readerFontSize = 'md';
    if (!['hindu', 'ie', 'ndtv', 'toi'].includes(settings.primarySource)) settings.primarySource = 'hindu';

    // Ensure at least one newspaper source is enabled
    if (!Object.values(settings.enabledSources).some(Boolean)) {
      settings.enabledSources.hindu = true;
    }

    return {
      ...base,
      ...raw,
      sectionWeights: { ...base.sectionWeights, ...(raw.sectionWeights || {}) },
      categoryWeights: { ...(raw.categoryWeights || {}) },
      subtopicWeights: { ...(raw.subtopicWeights || {}) },
      keywordWeights: { ...(raw.keywordWeights || {}) },
      swipes: { ...(raw.swipes || {}) },
      swipeOrder: Array.isArray(raw.swipeOrder) ? [...raw.swipeOrder] : [],
      archive: { ...(raw.archive || {}) },
      stats: { ...base.stats, ...(raw.stats || {}) },
      settings
    };
  }

  function detectSubtopics(article) {
    const hay = `${article.title || ''} ${article.summary || ''} ${article.category || ''}`;
    const found = [];
    for (const rule of SUBTOPIC_RULES) {
      if (rule.regex.test(hay)) found.push(rule);
    }
    return found;
  }

  function extractKeywords(article) {
    const text = `${article.title || ''} ${article.category || ''}`;
    const tokens = text
      .toLowerCase()
      .replace(/['’]s\b/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(w => ((w.length >= 4) || SHORT_TOPIC_WORDS.has(w)) && !STOPWORDS.has(w) && !/^\d+$/.test(w));

    const seen = new Set();
    const out = [];
    for (const w of tokens) {
      if (!seen.has(w)) {
        seen.add(w);
        out.push(w);
        if (out.length >= 5) break;
      }
    }
    return out;
  }

  // Resolve a deduplicated cluster to the user's preferred enabled newspaper (zero duplicates!)
  function resolveArticleForUserSources(article, settings) {
    const enabled = settings.enabledSources || { hindu: true, ie: true, ndtv: true, toi: true };
    const preferred = settings.primarySource || 'hindu';

    const leadKey = article.sourceKey || 'hindu';
    const variants = Array.isArray(article.alsoCoveredBy) ? article.alsoCoveredBy : [];

    // Build all candidate versions of this single story
    const candidates = [
      {
        source: article.source || 'The Hindu',
        sourceKey: leadKey,
        sourceShort: article.sourceShort || 'TH',
        title: article.title,
        summary: article.summary,
        url: article.url,
        image: article.image
      },
      ...variants
    ].filter(c => enabled[c.sourceKey]);

    if (!candidates.length) return null;

    // Pick user's preferred primary source if available in this cluster, else first enabled
    const chosen = candidates.find(c => c.sourceKey === preferred) || candidates[0];
    const others = candidates.filter(c => c.sourceKey !== chosen.sourceKey);

    return {
      ...article,
      source: chosen.source,
      sourceKey: chosen.sourceKey,
      sourceShort: chosen.sourceShort,
      title: chosen.title || article.title,
      summary: chosen.summary || article.summary,
      url: chosen.url || article.url,
      image: chosen.image || article.image,
      alsoCoveredBy: others,
      coverageCount: Math.max(article.coverageCount || 1, candidates.length)
    };
  }

  function applySwipe(state, article, direction) {
    const isRight = direction === 'right';
    const secKey = article.section || 'national';
    const catKey = (article.category || '').trim();
    const keywords = extractKeywords(article);
    const subtopics = detectSubtopics(article);

    const hasSpecificSubtopic = subtopics.length > 0;
    const isCricketPass = !isRight && secKey === 'sport' && (catKey.toLowerCase() === 'cricket' || subtopics.some(s => s.key === 'cricket'));

    const secDelta = isRight ? 0.65 : (isCricketPass ? -0.12 : (hasSpecificSubtopic ? -0.35 : -0.55));
    const catDelta = isRight ? 0.45 : (isCricketPass ? -1.4 : -0.55);
    const subDelta = isRight ? 0.55 : (isCricketPass ? -1.5 : -0.75);
    const kwDelta = isRight ? 0.35 : -0.25;

    const prevSec = state.sectionWeights[secKey] || 0;
    const nextSec = round1(clamp(prevSec + secDelta, -10, 10));
    const appliedSecDelta = round1(nextSec - prevSec);
    state.sectionWeights[secKey] = nextSec;

    let appliedCatDelta = 0;
    if (catKey) {
      const prevCat = state.categoryWeights[catKey] || 0;
      const nextCat = round1(clamp(prevCat + catDelta, -6, 6));
      appliedCatDelta = round1(nextCat - prevCat);
      state.categoryWeights[catKey] = nextCat;
    }

    const appliedSubDeltas = {};
    subtopics.forEach(st => {
      const prev = state.subtopicWeights[st.key] || 0;
      const next = round1(clamp(prev + subDelta, -6, 6));
      appliedSubDeltas[st.key] = round1(next - prev);
      if (Math.abs(next) < 0.05) delete state.subtopicWeights[st.key];
      else state.subtopicWeights[st.key] = next;
    });

    const appliedKwDeltas = {};
    keywords.forEach(kw => {
      const prev = state.keywordWeights[kw] || 0;
      const next = round1(clamp(prev + kwDelta, -3.5, 3.5));
      appliedKwDeltas[kw] = round1(next - prev);
      if (Math.abs(next) < 0.05) delete state.keywordWeights[kw];
      else state.keywordWeights[kw] = next;
    });

    pruneKeywords(state);

    state.swipes[article.id] = {
      dir: direction,
      at: new Date().toISOString(),
      section: secKey,
      category: catKey,
      keywords,
      subtopics: subtopics.map(s => s.key),
      deltas: {
        section: appliedSecDelta,
        category: appliedCatDelta,
        subtopics: appliedSubDeltas,
        keywords: appliedKwDeltas
      }
    };

    state.swipeOrder.push(article.id);
    if (state.swipeOrder.length > 250) {
      state.swipeOrder = state.swipeOrder.slice(-250);
    }

    if (isRight) state.stats.right += 1;
    else state.stats.left += 1;
    state.stats.swipesSinceFeedback = (state.stats.swipesSinceFeedback || 0) + 1;

    return state;
  }

  function shouldPromptDislikeFeedback(state, direction) {
    if (direction !== 'left') return false;
    return (state.stats.swipesSinceFeedback || 0) >= 15;
  }

  function buildDislikeOptions(article) {
    const secLabel = article.sectionLabel || 'this beat';
    const cat = (article.category || '').trim();
    const subtopics = detectSubtopics(article);
    const options = [];
    const seenKeys = new Set();

    subtopics.forEach(st => {
      if (seenKeys.has(st.key)) return;
      seenKeys.add(st.key);
      if (st.key === 'politics' && article.section !== 'national') {
        options.push({
          id: `sub:${st.key}`,
          label: `Not into the political angle in ${secLabel}`,
          detail: `Dials down political stories while keeping ${secLabel} intact`
        });
      } else {
        options.push({
          id: `sub:${st.key}`,
          label: `Not interested in ${st.label}`,
          detail: `Shows less ${st.label} without muting all of ${secLabel}`
        });
      }
    });

    if (cat && cat.toLowerCase() !== secLabel.toLowerCase() && !subtopics.some(s => s.label.toLowerCase() === cat.toLowerCase())) {
      options.push({
        id: `cat:${cat}`,
        label: `Less from "${cat}"`,
        detail: `Dials down ${cat} stories specifically`
      });
    }

    options.push({
      id: `sec:${article.section || 'national'}`,
      label: `Not interested in ${secLabel} overall`,
      detail: `Turns down the whole ${secLabel} beat`
    });

    options.push({
      id: 'story_only',
      label: 'Just not this specific headline',
      detail: `Keep my ${secLabel} balance as it is`
    });

    return options.slice(0, 4);
  }

  function applyDislikeFeedback(state, article, optionId) {
    state.stats.swipesSinceFeedback = 0;
    if (!optionId || optionId === 'skip') return state;

    const swipeRec = state.swipes[article.id];
    const secKey = article.section || 'national';

    const restoreSectionDelta = () => {
      if (swipeRec && swipeRec.deltas && swipeRec.deltas.section) {
        state.sectionWeights[secKey] = round1(
          clamp((state.sectionWeights[secKey] || 0) - swipeRec.deltas.section, -10, 10)
        );
        swipeRec.deltas.section = 0;
      }
    };

    if (optionId === 'story_only') {
      restoreSectionDelta();
      return state;
    }

    if (optionId.startsWith('sub:')) {
      const subKey = optionId.slice(4);
      restoreSectionDelta();
      state.subtopicWeights[subKey] = round1(clamp((state.subtopicWeights[subKey] || 0) - 3.2, -6, 6));
      if (subKey === 'cricket') {
        state.categoryWeights['Cricket'] = round1(clamp((state.categoryWeights['Cricket'] || 0) - 3.5, -6, 6));
      }
    } else if (optionId.startsWith('cat:')) {
      const catKey = optionId.slice(4);
      restoreSectionDelta();
      state.categoryWeights[catKey] = round1(clamp((state.categoryWeights[catKey] || 0) - 3.2, -6, 6));
    } else if (optionId.startsWith('sec:')) {
      const targetSec = optionId.slice(4);
      state.sectionWeights[targetSec] = round1(clamp((state.sectionWeights[targetSec] || 0) - 2.2, -10, 10));
    }

    return state;
  }

  function undoLastSwipe(state) {
    if (!state.swipeOrder.length) return null;
    const lastId = state.swipeOrder.pop();
    const rec = state.swipes[lastId];
    if (!rec) return null;

    const secKey = rec.section;
    if (secKey && rec.deltas) {
      state.sectionWeights[secKey] = round1(
        clamp((state.sectionWeights[secKey] || 0) - (rec.deltas.section || 0), -10, 10)
      );
    }
    if (rec.category && rec.deltas && rec.deltas.category) {
      const nextCat = round1(clamp((state.categoryWeights[rec.category] || 0) - rec.deltas.category, -6, 6));
      if (Math.abs(nextCat) < 0.05) delete state.categoryWeights[rec.category];
      else state.categoryWeights[rec.category] = nextCat;
    }
    if (rec.deltas && rec.deltas.subtopics) {
      Object.entries(rec.deltas.subtopics).forEach(([st, delta]) => {
        const next = round1(clamp((state.subtopicWeights[st] || 0) - delta, -6, 6));
        if (Math.abs(next) < 0.05) delete state.subtopicWeights[st];
        else state.subtopicWeights[st] = next;
      });
    }
    if (rec.deltas && rec.deltas.keywords) {
      Object.entries(rec.deltas.keywords).forEach(([kw, delta]) => {
        const next = round1(clamp((state.keywordWeights[kw] || 0) - delta, -3.5, 3.5));
        if (Math.abs(next) < 0.05) delete state.keywordWeights[kw];
        else state.keywordWeights[kw] = next;
      });
    }

    if (rec.dir === 'right') state.stats.right = Math.max(0, state.stats.right - 1);
    else state.stats.left = Math.max(0, state.stats.left - 1);
    state.stats.swipesSinceFeedback = Math.max(0, (state.stats.swipesSinceFeedback || 1) - 1);

    delete state.swipes[lastId];
    return lastId;
  }

  function toggleHeart(state, article) {
    const existing = state.archive[article.id];
    if (existing) {
      delete state.archive[article.id];
      return { saved: false };
    }

    state.archive[article.id] = {
      article: {
        id: article.id,
        title: article.title,
        summary: article.summary,
        url: article.url,
        source: article.source || 'The Hindu',
        sourceKey: article.sourceKey || 'hindu',
        sourceShort: article.sourceShort || 'TH',
        section: article.section,
        sectionLabel: article.sectionLabel,
        category: article.category,
        image: article.image,
        publishedAt: article.publishedAt,
        publishedTs: article.publishedTs,
        alsoCoveredBy: article.alsoCoveredBy || []
      },
      savedAt: new Date().toISOString(),
      read: false
    };
    state.stats.hearts += 1;

    if (state.settings.heartBoostsAlgo) {
      const secKey = article.section || 'national';
      state.sectionWeights[secKey] = round1(clamp((state.sectionWeights[secKey] || 0) + 0.9, -10, 10));
      const keywords = extractKeywords(article);
      keywords.forEach(kw => {
        state.keywordWeights[kw] = round1(clamp((state.keywordWeights[kw] || 0) + 0.45, -3.5, 3.5));
      });
      pruneKeywords(state);
    }

    return { saved: true };
  }

  function pruneKeywords(state) {
    const entries = Object.entries(state.keywordWeights);
    if (entries.length <= 120) return;
    entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const kept = {};
    entries.slice(0, 120).forEach(([k, v]) => { kept[k] = v; });
    state.keywordWeights = kept;
  }

  function scoreWithinSection(article, state, nowSec) {
    const secKey = article.section || 'national';
    const secWeight = state.sectionWeights[secKey] || 0;
    const catWeight = state.categoryWeights[article.category] || 0;
    const subtopics = detectSubtopics(article);
    const keywords = extractKeywords(article);

    let subTotal = 0;
    subtopics.forEach(st => { subTotal += (state.subtopicWeights[st.key] || 0); });

    let kwTotal = 0;
    const matchedPos = [];
    keywords.forEach(kw => {
      const w = state.keywordWeights[kw] || 0;
      kwTotal += w;
      if (w >= 0.5) matchedPos.push(kw);
    });

    const isCricket = secKey === 'sport' && (
      (article.category || '').toLowerCase() === 'cricket' ||
      subtopics.some(s => s.key === 'cricket')
    );
    const sportVarietyNudge = (secKey === 'sport' && !isCricket) ? 1.4 : 0;

    // Gentle preference for user's primary trusted paper + corroborated multi-paper stories
    const primaryBonus = (article.sourceKey === (state.settings.primarySource || 'hindu')) ? 1.1 : 0;
    const corroborationBonus = ((article.coverageCount || 1) >= 2) ? 1.6 : 0;

    const ageHours = article.publishedTs ? Math.max(0, (nowSec - article.publishedTs) / 3600) : 24;
    // Strong freshness preference for today's stories & staleness penalty for > 3-day-old RSS items
    let freshness;
    if (ageHours <= 24) {
      freshness = 5.5 - ageHours * 0.14;
    } else if (ageHours <= 72) {
      freshness = 2.1 - ((ageHours - 24) / 48) * 2.1;
    } else {
      freshness = -Math.min(10, ((ageHours - 72) / 24) * 1.4);
    }
    const summaryBonus = article.summary && article.summary.length > 18 ? 2.6 : -1.5;
    const imageBonus = article.image ? 0.9 : 0;

    const hash = Array.from(article.id || '').reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) % 997, 7);
    const jitter = ((hash % 100) / 100) * 1.0;

    const withinScore = (subTotal * 2.2) + (catWeight * 1.6) + (kwTotal * 1.1) +
      sportVarietyNudge + primaryBonus + corroborationBonus + freshness + summaryBonus + imageBonus + jitter;

    return {
      score: round1(withinScore + secWeight),
      withinScore: round1(withinScore),
      secWeight,
      catWeight,
      subTotal,
      subtopics,
      matchedPos: matchedPos.slice(0, 2)
    };
  }

  function sectionTargetShare(weight, secKey, vibe) {
    if (weight <= -7.5) return 0.04;
    let base = Math.pow(1.28, clamp(weight, -6, 10));
    if (vibe === 'deep' && DEEP_SECTIONS.has(secKey)) base *= 2.4;
    if (vibe === 'lighter' && LIGHTER_SECTIONS.has(secKey)) base *= 2.6;
    if (vibe === 'lighter' && (secKey === 'national' || secKey === 'opinion')) base *= 0.22;
    return base;
  }

  function buildDeck(articles, state) {
    if (!Array.isArray(articles) || !articles.length) return [];

    const nowSec = Math.floor(Date.now() / 1000);
    const vibe = state.settings.readingVibe || 'regular';

    // 1. Filter by unread & enabled newspaper sources (resolving each cluster to preferred enabled paper)
    const unread = [];
    for (const raw of articles) {
      if (state.swipes[raw.id]) continue;
      const resolved = resolveArticleForUserSources(raw, state.settings);
      if (!resolved) continue;
      unread.push(resolved);
    }
    if (!unread.length) return [];

    const totalSwipes = (state.stats.right || 0) + (state.stats.left || 0);
    const hasTaste = totalSwipes >= 2 || Object.values(state.sectionWeights).some(v => Math.abs(v) >= 1.0);

    let scored = unread.map(article => ({
      article,
      meta: scoreWithinSection(article, state, nowSec)
    }));

    // In "Lighter Vibe" mode, filter out heavy crime & hard politics stories
    if (vibe === 'lighter') {
      const lightOnly = scored.filter(({ meta }) => !meta.subtopics.some(s => s.key === 'crime' || s.key === 'politics'));
      if (lightOnly.length >= 12) scored = lightOnly;
    }

    const sortedSecEntries = Object.entries(state.sectionWeights).sort((a, b) => b[1] - a[1]);
    const likedSections = new Set(sortedSecEntries.filter(([, w]) => w >= 0.6).map(([k]) => k));
    if (likedSections.size >= 6) {
      likedSections.clear();
      sortedSecEntries.slice(0, 3).forEach(([k]) => likedSections.add(k));
    }

    const buckets = {};
    const bucketIdx = {};
    scored.forEach(item => {
      const sec = item.article.section || 'national';
      if (!buckets[sec]) {
        buckets[sec] = [];
        bucketIdx[sec] = 0;
      }
      buckets[sec].push(item);
    });
    Object.values(buckets).forEach(list => list.sort((a, b) => b.meta.withinScore - a.meta.withinScore));

    const availableSecs = Object.keys(buckets);
    const rawShares = {};
    let totalRawShare = 0;
    availableSecs.forEach(sec => {
      const s = sectionTargetShare(state.sectionWeights[sec] || 0, sec, vibe);
      rawShares[sec] = s;
      totalRawShare += s;
    });

    const shares = {};
    const deficits = {};
    availableSecs.forEach(sec => {
      const norm = totalRawShare > 0 ? (rawShares[sec] / totalRawShare) : (1 / availableSecs.length);
      shares[sec] = Math.min(0.38, norm);
      deficits[sec] = shares[sec];
    });

    // Hot News / Must-Know: strongly favors multi-paper corroborated stories & outside-bubble front page
    const hotCandidates = scored
      .filter(({ article, meta }) => meta.subTotal > -3.5 && (article.isBreaking || (article.coverageCount || 1) >= 2 || (article.isFrontPage && (article.frontPageRank || 99) <= 14)))
      .sort((a, b) => {
        const aCov = (a.article.coverageCount || 1) >= 2 ? 0 : 1;
        const bCov = (b.article.coverageCount || 1) >= 2 ? 0 : 1;
        if (aCov !== bCov) return aCov - bCov;
        const aOut = likedSections.has(a.article.section) ? 1 : 0;
        const bOut = likedSections.has(b.article.section) ? 1 : 0;
        if (aOut !== bOut) return aOut - bOut;
        return (a.article.frontPageRank || 99) - (b.article.frontPageRank || 99);
      });

    // Wildcard Surprise: strictly outside likedSections & strictly respects hard-muted subtopics
    const wildcardCandidates = scored
      .filter(({ article, meta }) => {
        const hasSummary = article.summary && article.summary.length > 22;
        const notHardMuted = meta.secWeight > -8 && meta.subTotal > -2.5;
        const genuinelyDifferentGenre = !likedSections.has(article.section);
        return hasSummary && notHardMuted && genuinelyDifferentGenre;
      })
      .sort((a, b) => b.meta.withinScore - a.meta.withinScore);

    const surprisesOn = state.settings.surprisesEnabled !== false;
    const rate = surprisesOn ? (state.settings.surpriseRate ?? 0.2) : 0;
    const interval = rate >= 0.28 ? 3 : (rate <= 0.12 ? 9 : 5);

    const usedIds = new Set();
    const deck = [];
    const recentSections = [];

    const countInRecent = (sec) => recentSections.filter(s => s === sec).length;
    const lastSection = () => (recentSections.length ? recentSections[recentSections.length - 1] : null);
    const pushRecent = (sec) => {
      recentSections.push(sec);
      if (recentSections.length > 5) recentSections.shift();
    };

    const nextUnusedFromBucket = (sec) => {
      const list = buckets[sec];
      if (!list) return null;
      while (bucketIdx[sec] < list.length && usedIds.has(list[bucketIdx[sec]].article.id)) {
        bucketIdx[sec]++;
      }
      if (bucketIdx[sec] >= list.length) return null;
      return list[bucketIdx[sec]];
    };

    const takeFromPool = (pool, disallowLastSec = true) => {
      const prev = lastSection();
      if (disallowLastSec && prev) {
        const found = pool.find(item => !usedIds.has(item.article.id) && item.article.section !== prev);
        if (found) {
          usedIds.add(found.article.id);
          return found;
        }
      }
      const fallback = pool.find(item => !usedIds.has(item.article.id));
      if (fallback) {
        usedIds.add(fallback.article.id);
        return fallback;
      }
      return null;
    };

    const pickNextPersonalized = () => {
      const activeSecs = availableSecs.filter(sec => nextUnusedFromBucket(sec) !== null);
      if (!activeSecs.length) return null;

      activeSecs.forEach(sec => { deficits[sec] = (deficits[sec] || 0) + shares[sec]; });

      const prev = lastSection();
      let candidates = activeSecs.filter(sec => sec !== prev && countInRecent(sec) < 2);
      if (!candidates.length) candidates = activeSecs.filter(sec => sec !== prev);
      if (!candidates.length) candidates = activeSecs;

      candidates.sort((a, b) => (deficits[b] || 0) - (deficits[a] || 0));
      const chosenSec = candidates[0];
      const item = nextUnusedFromBucket(chosenSec);
      if (!item) return null;

      bucketIdx[chosenSec]++;
      usedIds.add(item.article.id);
      deficits[chosenSec] -= 1.0;
      return item;
    };

    const maxCards = Math.min(scored.length, 85);

    for (let slot = 0; slot < maxCards; slot++) {
      const globalSlot = totalSwipes + slot;
      const isSurpriseSlot = rate > 0 && globalSlot >= 2 && ((globalSlot - 2) % interval === 0);

      let picked = null;
      let cardType = 'personalized';
      let badge = null;
      let reason = '';

      if (isSurpriseSlot) {
        const surpriseOrdinal = Math.floor((globalSlot - 2) / interval);
        const wantHot = (surpriseOrdinal % 2 === 0) && state.settings.alwaysBreaking;

        if (wantHot) {
          picked = takeFromPool(hotCandidates, true);
          if (picked) {
            cardType = 'hot';
            badge = (picked.article.coverageCount || 1) >= 2 ? 'Hot News • Top Story' : 'Hot News • Must-Know';
            reason = (picked.article.coverageCount || 1) >= 2
              ? `Covered by ${picked.article.coverageCount} papers today`
              : `Front Page highlight (${picked.article.sectionLabel})`;
          }
        }

        if (!picked) {
          picked = takeFromPool(wildcardCandidates, true);
          if (picked) {
            cardType = 'wildcard';
            badge = 'Wildcard';
            reason = `New genre to explore · ${picked.article.sectionLabel}`;
          }
        }
      }

      if (!picked) {
        picked = pickNextPersonalized();
        if (!picked) break;

        if (!hasTaste) {
          cardType = 'fresh';
          badge = (picked.article.coverageCount || 1) >= 2 ? 'Top Story' : (picked.article.isBreaking ? 'Front Page' : null);
          reason = picked.article.sectionLabel;
        } else if (picked.meta.matchedPos.length > 0) {
          cardType = 'personalized';
          badge = picked.meta.secWeight >= 2.0 ? 'For You' : null;
          reason = `Matches: ${picked.meta.matchedPos.join(', ')}`;
        } else if (picked.meta.secWeight >= 1.0) {
          cardType = 'personalized';
          badge = picked.meta.secWeight >= 2.5 ? 'For You' : null;
          reason = `Because you like ${picked.article.sectionLabel}`;
        } else {
          cardType = 'fresh';
          badge = (picked.article.coverageCount || 1) >= 2 ? 'Top Story' : null;
          reason = `Balanced mix · ${picked.article.sectionLabel}`;
        }
      }

      pushRecent(picked.article.section || 'national');
      deck.push({
        ...picked.article,
        matchMeta: {
          type: cardType,
          badge,
          reason,
          score: picked.meta.score
        }
      });
    }

    return deck;
  }

  function getTasteSummary(state) {
    const sections = SECTIONS.map(s => ({
      ...s,
      weight: round1(state.sectionWeights[s.key] || 0)
    }));

    const ruleLabel = {};
    SUBTOPIC_RULES.forEach(r => { ruleLabel[r.key] = r.label; });

    const mutedSubtopics = Object.entries(state.subtopicWeights || {})
      .filter(([, w]) => w <= -0.8)
      .sort((a, b) => a[1] - b[1])
      .map(([key, weight]) => ({ key, label: ruleLabel[key] || key, weight: round1(weight) }));

    const kwEntries = Object.entries(state.keywordWeights || {});
    const boostedKeywords = kwEntries
      .filter(([, w]) => w >= 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 16)
      .map(([word, weight]) => ({ word, weight: round1(weight) }));

    const mutedKeywords = kwEntries
      .filter(([, w]) => w <= -0.4)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 12)
      .map(([word, weight]) => ({ word, weight: round1(weight) }));

    return { sections, mutedSubtopics, boostedKeywords, mutedKeywords };
  }

  global.BroadsheetAlgo = {
    SECTIONS,
    SOURCES,
    createDefaultState,
    normalizeState,
    detectSubtopics,
    extractKeywords,
    applySwipe,
    shouldPromptDislikeFeedback,
    buildDislikeOptions,
    applyDislikeFeedback,
    undoLastSwipe,
    toggleHeart,
    buildDeck,
    getTasteSummary
  };
})(window);
