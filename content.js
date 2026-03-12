/**
 * YouTube Minimal List — content.js (v4)
 *
 * Strategy: don't fight YouTube's class names.
 * Instead, find the data we need (title link, channel, duration) by
 * traversing the actual DOM structure, then hide everything in the card
 * and inject our own clean row. This survives YouTube renaming classes.
 */

// ─── Global page styles ──────────────────────────────────────────────────────

const PAGE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500&display=swap');

  html, body, ytd-app, ytd-page-manager, #page-manager, ytd-browse {
    background: #0a0a0a !important;
  }

  /* Grid → single column */
  ytd-rich-grid-renderer {
    --ytd-rich-grid-items-per-row: 1 !important;
  }
  ytd-rich-grid-row { display: contents !important; }
  ytd-rich-grid-renderer #contents {
    display: flex !important;
    flex-direction: column !important;
    max-width: 820px !important;
    margin: 0 auto !important;
    padding: 24px 32px 0 !important;
    width: 100% !important;
    box-sizing: border-box !important;
  }

  ytd-rich-item-renderer {
    width: 100% !important;
    max-width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    --ytd-rich-grid-item-margin: 0px !important;
  }

  /* Hide all original card content */
  ytd-rich-item-renderer #content,
  ytd-rich-item-renderer #dismissible,
  ytd-rich-item-renderer ytd-rich-grid-media,
  ytd-rich-item-renderer yt-lockup-view-model {
    display: none !important;
  }

  /* Hide ads/shorts/shelves */
  ytd-rich-shelf-renderer[is-shorts],
  ytd-reel-shelf-renderer,
  ytd-display-ad-renderer,
  ytd-in-feed-ad-layout-renderer,
  ytd-ad-slot-renderer,
  ytd-statement-banner-renderer,
  ytd-rich-section-renderer,
  ytd-ghost-grid-renderer { display: none !important; }

  /* Old-style search/subscriptions cards */
  ytd-video-renderer ytd-thumbnail,
  ytd-compact-video-renderer ytd-thumbnail { display: none !important; }

  ytd-video-renderer #dismissible,
  ytd-compact-video-renderer #dismissible {
    flex-direction: column !important;
    padding: 13px 0 !important;
    border-bottom: 1px solid #1c1c1c !important;
    background: transparent !important;
  }
  ytd-video-renderer #meta,
  ytd-compact-video-renderer #details {
    display: flex !important; flex-direction: column !important; gap: 4px !important;
  }
  ytd-video-renderer #video-title, ytd-compact-video-renderer #video-title {
    font-family: 'IBM Plex Sans', sans-serif !important;
    font-size: 15px !important; font-weight: 500 !important;
    color: #e2e2e2 !important; white-space: normal !important;
    -webkit-line-clamp: unset !important; overflow: visible !important;
  }
  ytd-video-renderer ytd-channel-name yt-formatted-string,
  ytd-compact-video-renderer ytd-channel-name yt-formatted-string {
    font-family: 'IBM Plex Mono', monospace !important;
    font-size: 11px !important; color: #555 !important;
    text-transform: uppercase !important; letter-spacing: 0.05em !important;
  }
  ytd-video-renderer #metadata-line,
  ytd-compact-video-renderer #metadata { display: none !important; }

  /* Our injected row */
  .yt-min-row {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 13px 0;
    border-bottom: 1px solid #1c1c1c;
    width: 100%;
    box-sizing: border-box;
  }
  .yt-min-title {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 20px;
    font-weight: 500;
    color: #e2e2e2;
    line-height: 1.4;
    text-decoration: none;
  }
  .yt-min-title:hover { color: #fff; text-decoration: underline; text-underline-offset: 3px; }
  .yt-min-meta {
    display: flex;
    gap: 16px;
    align-items: baseline;
    flex-wrap: wrap;
  }
  .yt-min-channel {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 15px;
    font-weight: 500;
    color: #e2e2e2;
    text-decoration: none;
  }
  .yt-min-channel:hover { color: #4a9eff; }
  .yt-min-dur {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 500;
    color: #3a7a5a;
    letter-spacing: 0.06em;
  }
  .yt-min-views {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 400;
    color: #555;
    letter-spacing: 0.03em;
  }
  .yt-min-age {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 400;
    color: #555;
    letter-spacing: 0.03em;
  }
  .yt-min-badge {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.06em;
    padding: 2px 6px;
    border-radius: 3px;
    text-transform: uppercase;
  }
  .yt-min-badge-live {
    background: #c00;
    color: #fff;
  }
  .yt-min-badge-members {
    background: #1a3a2a;
    color: #4caf7d;
    border: 1px solid #2a5a3a;
  }
  .yt-min-badge-new {
    background: #1a2a3a;
    color: #4a9eff;
    border: 1px solid #2a4a6a;
  }
`;

function injectStyles() {
  if (document.getElementById('yt-min-v4')) return;
  const s = document.createElement('style');
  s.id = 'yt-min-v4';
  s.textContent = PAGE_CSS;
  (document.head || document.documentElement).appendChild(s);
}

// ─── Data extraction ─────────────────────────────────────────────────────────

/**
 * DeArrow replaces titles by inserting its own element alongside the original.
 * This means a.textContent = "DeArrow TitleOriginal Title" — doubled.
 *
 * Strategy:
 * 1. Prefer the text of the FIRST visible child element (DeArrow puts its version first).
 * 2. Fall back to full textContent.
 * 3. As a safety net, detect and strip exact duplication.
 */
function extractTitleText(el) {
  // Walk immediate children — take text from the first non-empty one
  // DeArrow typically wraps its replacement in a span inserted before the original
  const children = Array.from(el.childNodes);

  // Collect text segments from each child
  const segments = children.map(n => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent.trim();
    if (n.nodeType === Node.ELEMENT_NODE) return n.textContent.trim();
    return '';
  }).filter(Boolean);

  if (segments.length === 0) return el.textContent.trim();

  // If there are 2+ segments and the first one looks like a full title, use just that.
  // This catches DeArrow's pattern of [replacement][original].
  if (segments.length >= 2) {
    const first = segments[0];
    const rest = segments.slice(1).join('');
    // If rest starts with the same text as first, it's a duplicate — return first
    if (rest.startsWith(first) || first.startsWith(rest)) {
      return first.length >= rest.length ? first : rest;
    }
    // Otherwise return first segment (DeArrow replacement)
    return first;
  }

  // Single segment — but check if the string itself is doubled
  const raw = segments[0];
  const half = Math.floor(raw.length / 2);
  if (raw.length > 20 && raw.slice(0, half) === raw.slice(half)) {
    return raw.slice(0, half);
  }

  return raw;
}

/**
 * Given a card element, extract { titleText, titleHref, channelText, channelHref, duration }.
 * We traverse the full subtree looking for semantic signals, not class names.
 */
function extractCardData(card) {
  // 1. Find the title: it's a link inside an h3, or the first prominent link with a /watch? href
  let titleEl = null;
  let titleHref = '';
  let titleText = '';

  // Try h3 > a first (most reliable)
  const h3link = card.querySelector('h3 a');
  if (h3link && h3link.href) {
    titleEl = h3link;
  } else {
    // Fall back: find a link with /watch? or /shorts/ in href
    const allLinks = card.querySelectorAll('a[href]');
    for (const a of allLinks) {
      const href = a.getAttribute('href') || '';
      if ((href.includes('/watch?') || href.includes('/shorts/')) && a.textContent.trim().length > 5) {
        titleEl = a;
        break;
      }
    }
  }

  if (titleEl) {
    titleText = extractTitleText(titleEl);
    const href = titleEl.getAttribute('href') || '';
    titleHref = href.startsWith('http') ? href : 'https://www.youtube.com' + href;
  }

  if (!titleText) return null; // Skip ads and non-video items

  // 2. Duration: look for time-status badge text (e.g. "14:17", "1:18:34")
  let duration = '';
  const allText = card.querySelectorAll('*');
  const durationRe = /^\d{1,2}:\d{2}(:\d{2})?$/;
  for (const el of allText) {
    if (el.children.length === 0) { // leaf node
      const t = el.textContent.trim();
      if (durationRe.test(t)) {
        duration = t;
        break;
      }
    }
  }

  // 3. Channel: find a link to a channel (/@... or /channel/...)
  let channelText = '';
  let channelHref = '';
  const channelLinkRe = /^\/(channel\/|c\/|@|user\/)/;
  const allLinks2 = card.querySelectorAll('a[href]');
  for (const a of allLinks2) {
    const href = a.getAttribute('href') || '';
    if (channelLinkRe.test(href) && a.textContent.trim().length > 1) {
      channelText = a.textContent.trim();
      channelHref = href.startsWith('http') ? href : 'https://www.youtube.com' + href;
      break;
    }
  }

  // 4. View count: scan leaf nodes for patterns like "121K views", "1.2M views", "234 views"
  let viewCount = '';
  const viewReLoose = /^([\d,.]+[KMBkm]?)\s+views?$/i;
  for (const el of card.querySelectorAll('*')) {
    if (el.children.length === 0) {
      const t = el.textContent.trim();
      const m = t.match(viewReLoose);
      if (m) {
        viewCount = m[1] + ' views';
        break;
      }
    }
  }

  // 5. Upload age: "X minutes/hours/days/weeks/months/years ago", or "Streamed X ago"
  let uploadAge = '';
  const ageRe = /^(?:Streamed\s+)?(\d+\s+(?:second|minute|hour|day|week|month|year)s?\s+ago)$/i;
  for (const el of card.querySelectorAll('*')) {
    if (el.children.length === 0) {
      const t = el.textContent.trim();
      const m = t.match(ageRe);
      if (m) {
        uploadAge = m[1];
        break;
      }
    }
  }

  // 6. Badges — live, members-only, new
  // Live: look for aria-label="LIVE", text "LIVE", or badge with live styling
  let isLive = false;
  let isMembers = false;
  let isNew = false;

  const allEls = card.querySelectorAll('*');
  for (const el of allEls) {
    const text = el.textContent.trim().toUpperCase();
    const ariaLabel = (el.getAttribute('aria-label') || '').toUpperCase();

    // Live badge: standalone "LIVE" text node or aria-label
    if (el.children.length === 0 && (text === 'LIVE' || ariaLabel === 'LIVE')) {
      isLive = true;
    }
    // Members only: look for "Members only" text or lock/members badge
    if (el.children.length === 0 &&
        (text === 'MEMBERS ONLY' || text === 'MEMBERS' ||
         ariaLabel.includes('MEMBER') || text.includes('MEMBERS ONLY'))) {
      isMembers = true;
    }
    // New badge
    if (el.children.length === 0 && (text === 'NEW' || ariaLabel === 'NEW')) {
      isNew = true;
    }
  }

  // Also check if it's a live stream by duration being absent + "watching" in metadata
  if (!duration) {
    for (const el of allEls) {
      if (el.children.length === 0) {
        const t = el.textContent.trim();
        if (/watching/i.test(t)) { isLive = true; break; }
      }
    }
  }

  return { titleText, titleHref, channelText, channelHref, duration, viewCount, uploadAge, isLive, isMembers, isNew };
}

// ─── Settings ─────────────────────────────────────────────────────────────────

const DEFAULTS = {
  enabled: true,
  showChannel: true,
  showDuration: true,
  showViews: true,
  showAge: true,
  showBadges: true,
};

let settings = { ...DEFAULTS };

function applySettings() {
  if (!settings.enabled) {
    // Remove all injected rows and restore original card content
    document.querySelectorAll('.yt-min-row').forEach(r => r.remove());
    document.querySelectorAll('ytd-rich-item-renderer').forEach(card => {
      delete card._ytMinV4;
      const content = card.querySelector('#content, #dismissible, ytd-rich-grid-media, yt-lockup-view-model');
      if (content) content.style.removeProperty('display');
    });
    const styleEl = document.getElementById('yt-min-v4');
    if (styleEl) styleEl.remove();
  } else {
    injectStyles();
    // Re-process all cards (reset flags first)
    document.querySelectorAll('ytd-rich-item-renderer').forEach(card => {
      delete card._ytMinV4;
    });
    processAll();
  }
}

// ─── Build row respects settings ─────────────────────────────────────────────

function buildRow(data) {
  const row = document.createElement('div');
  row.className = 'yt-min-row';

  // Title + badges row
  const titleRow = document.createElement('div');
  titleRow.style.cssText = 'display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;';

  const title = document.createElement('a');
  title.className = 'yt-min-title';
  title.href = data.titleHref;
  title.textContent = data.titleText;
  titleRow.appendChild(title);

  if (settings.showBadges) {
    if (data.isLive) {
      const b = document.createElement('span');
      b.className = 'yt-min-badge yt-min-badge-live';
      b.textContent = 'live';
      titleRow.appendChild(b);
    }
    if (data.isMembers) {
      const b = document.createElement('span');
      b.className = 'yt-min-badge yt-min-badge-members';
      b.textContent = 'members';
      titleRow.appendChild(b);
    }
    if (data.isNew) {
      const b = document.createElement('span');
      b.className = 'yt-min-badge yt-min-badge-new';
      b.textContent = 'new';
      titleRow.appendChild(b);
    }
  }

  row.appendChild(titleRow);

  // Meta row — only rendered if at least one field is on
  const meta = document.createElement('div');
  meta.className = 'yt-min-meta';

  if (settings.showChannel && data.channelText) {
    const ch = document.createElement('a');
    ch.className = 'yt-min-channel';
    ch.href = data.channelHref;
    ch.textContent = data.channelText;
    meta.appendChild(ch);
  }

  if (settings.showDuration && data.duration) {
    const dur = document.createElement('span');
    dur.className = 'yt-min-dur';
    dur.textContent = data.duration;
    meta.appendChild(dur);
  }

  if (settings.showViews && data.viewCount) {
    const views = document.createElement('span');
    views.className = 'yt-min-views';
    views.textContent = data.viewCount;
    meta.appendChild(views);
  }

  if (settings.showAge && data.uploadAge) {
    const age = document.createElement('span');
    age.className = 'yt-min-age';
    age.textContent = data.uploadAge;
    meta.appendChild(age);
  }

  if (meta.children.length > 0) row.appendChild(meta);
  return row;
}

// ─── Process a single card ────────────────────────────────────────────────────

function processCard(card) {
  if (card._ytMinV4) return;

  requestAnimationFrame(() => {
    const data = extractCardData(card);
    if (!data) {
      setTimeout(() => {
        if (card._ytMinV4) return;
        const d2 = extractCardData(card);
        if (d2) finishCard(card, d2);
      }, 800);
      return;
    }
    finishCard(card, data);
  });
}

function finishCard(card, data) {
  if (card._ytMinV4) return;
  card._ytMinV4 = true;
  const existing = card.querySelector('.yt-min-row');
  if (existing) existing.remove();
  card.insertAdjacentElement('afterbegin', buildRow(data));
}

function processAll() {
  document.querySelectorAll('ytd-rich-item-renderer').forEach(processCard);
}

// ─── Observer ─────────────────────────────────────────────────────────────────

const observer = new MutationObserver((mutations) => {
  for (const m of mutations) {
    if (m.target === document.head) { injectStyles(); continue; }

    for (const node of m.addedNodes) {
      if (node.nodeType !== 1) continue;

      if (node.tagName?.toLowerCase() === 'ytd-rich-item-renderer') {
        processCard(node);
      } else {
        node.querySelectorAll?.('ytd-rich-item-renderer').forEach(processCard);
      }

      if (node.closest) {
        const card = node.closest('ytd-rich-item-renderer');
        if (card && card._ytMinV4) {
          const row = card.querySelector('.yt-min-row');
          if (row) {
            const h3link = card.querySelector('h3 a');
            if (h3link) {
              const newTitle = extractTitleText(h3link);
              const titleEl = row.querySelector('.yt-min-title');
              if (titleEl && newTitle && titleEl.textContent !== newTitle) {
                titleEl.textContent = newTitle;
              }
            }
          }
        }
      }
    }
  }
});

// ─── SPA navigation ───────────────────────────────────────────────────────────

let lastUrl = '';
function checkNav() {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    setTimeout(() => { if (settings.enabled) { injectStyles(); processAll(); } }, 700);
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  // Load settings first, then apply
  chrome.storage.sync.get(DEFAULTS, (saved) => {
    settings = { ...DEFAULTS, ...saved };
    applySettings();
  });

  // Listen for settings changes from the options page (live update)
  chrome.storage.onChanged.addListener((changes) => {
    let changed = false;
    for (const [key, { newValue }] of Object.entries(changes)) {
      if (key in settings) { settings[key] = newValue; changed = true; }
    }
    if (changed) {
      // Re-render all cards with new settings
      document.querySelectorAll('ytd-rich-item-renderer').forEach(card => {
        delete card._ytMinV4;
      });
      applySettings();
    }
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(checkNav, 400);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
