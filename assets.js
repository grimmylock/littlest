// assets.js — Sprite manifest + lightweight image loader for the tactical canvas renderer.
//
// Every entry below maps a game concept (a tile type, a unit, an anomaly type, ...) to an
// image path and a solid-color fallback. Until real art exists, `src` stays null/unset and
// everything renders exactly as it does today (flat-color rectangles) — nothing breaks.
//
// TO ADD REAL ART LATER: drop the image file under /assets/... and set its `src` path here.
// No other file needs to change — drawSprite() automatically prefers the image once it loads,
// and falls back to the color if the image is missing or fails to load.

const SPRITE_MANIFEST = {
  tiles: {
    Empty: { src: null, fallbackColor: null }, // background shows through, nothing to draw
    Solid: { src: null, fallbackColor: '#444444' },
    ScatterCover: { src: null, fallbackColor: '#7a5f3b' },
  },
  units: {
    player: { src: null, fallbackColor: 'green' },
    enemy: { src: null, fallbackColor: 'red' },
  },
  anomalies: {
    Burner: { src: null, fallbackColor: 'orange' },
    Electro: { src: null, fallbackColor: 'cyan' },
    'Fruit Punch': { src: null, fallbackColor: 'orange' },
    Whirligig: { src: null, fallbackColor: 'orange' },
    Radiation: { src: null, fallbackColor: 'orange' },
    default: { src: null, fallbackColor: 'orange' },
  },
};

const _imageCache = {};

// Looks up a manifest entry by category + key, falling back to a category "default" entry
// if the specific key has none (e.g. an anomaly type without a dedicated sprite yet).
function getSpriteEntry(category, key) {
  const group = SPRITE_MANIFEST[category];
  if (!group) return null;
  return group[key] || group.default || null;
}

// Returns a cached Image for a given src, kicking off the load once on first request.
function _getCachedImage(src) {
  if (!src) return null;
  if (!_imageCache[src]) {
    const img = new Image();
    img._loaded = false;
    img._failed = false;
    img.addEventListener('load', () => {
      img._loaded = true;
      if (typeof render === 'function') render(); // repaint once the art becomes available
    });
    img.addEventListener('error', () => {
      img._failed = true;
      console.warn(`[assets] Failed to load sprite: ${src}. Falling back to placeholder color.`);
    });
    img.src = src;
    _imageCache[src] = img;
  }
  return _imageCache[src];
}

// Draws a sprite for (category, key) into a tile-sized box on the game canvas, falling back
// to a solid-color rect/stroke whenever no image is defined, still loading, or failed to load.
// This is the one place that needs to change later when swapping placeholder colors for art.
//
// options:
//   inset       - shrink the box by this many px on each side (default 0)
//   strokeOnly  - draw an outline instead of a filled rect for the fallback (default false)
//   lineWidth   - stroke width when strokeOnly is true (default 2)
function drawSprite(category, key, pixelX, pixelY, size, options = {}) {
  const entry = getSpriteEntry(category, key);
  const inset = options.inset || 0;
  const drawX = pixelX + inset;
  const drawY = pixelY + inset;
  const drawSize = size - inset * 2;

  const image = entry && entry.src ? _getCachedImage(entry.src) : null;

  if (image && image._loaded && !image._failed) {
    ctx.drawImage(image, drawX, drawY, drawSize, drawSize);
    return;
  }

  const fallbackColor = entry && entry.fallbackColor;
  if (!fallbackColor) return; // nothing to draw, e.g. Empty tiles

  if (options.strokeOnly) {
    ctx.strokeStyle = fallbackColor;
    ctx.lineWidth = options.lineWidth || 2;
    ctx.strokeRect(drawX, drawY, drawSize, drawSize);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(drawX, drawY, drawSize, drawSize);
  }
}
