window.MS = window.MS || {};

MS.utils = (() => {
  function uid(prefix = 'sc') {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36).slice(-4)}`;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Smooth easing functions
  function easeOutCubic(t) {
    const x = clamp(t, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeInOutCubic(t) {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function easeOutBack(t) {
    const x = clamp(t, 0, 1);
    const c1 = 1.45;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  function easeOutExpo(t) {
    const x = clamp(t, 0, 1);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  }

  function formatTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    const tenths = Math.floor((s % 1) * 10);
    if (mins > 0) {
      return `${mins}:${String(rem).padStart(2, '0')}`;
    }
    return `0:${String(rem).padStart(2, '0')}.${tenths}`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return `${bytes || 0} بايت`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Word-wrap Arabic/mixed text on Canvas2D cleanly
  function wrapText(ctx, text, maxWidth, maxLines = 4) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const words = clean.split(' ');
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth || !current) {
        current = test;
      } else {
        lines.push(current);
        current = word;
        if (lines.length === maxLines - 1) {
          // Put remaining words on the last line and truncate nicely if needed
          const rest = words.slice(i).join(' ');
          current = truncateToWidth(ctx, rest, maxWidth);
          break;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function truncateToWidth(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
      out = out.slice(0, -1);
    }
    return out.trim() + '…';
  }

  // Rounded rectangle helper compatible with older mobile Safari
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function safeGetStorage(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeSetStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // Deterministic pseudo-random helper for consistent scene visuals
  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  return {
    uid,
    clamp,
    lerp,
    easeOutCubic,
    easeInOutCubic,
    easeOutBack,
    easeOutExpo,
    formatTime,
    formatClock,
    formatBytes,
    escapeHtml,
    wrapText,
    roundRect,
    safeGetStorage,
    safeSetStorage,
    seededRandom
  };
})();
