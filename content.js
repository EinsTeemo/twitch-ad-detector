// ---------- Ad detection ----------
const AD_SELECTORS = [
  '[data-a-target="video-ad-label"]',
  '[data-a-target="video-ad-countdown"]'
];

let lastState = null;

const badge = document.createElement('div');
badge.style.cssText =
  'position:fixed;top:60px;right:12px;z-index:999999;padding:6px 10px;' +
  'border-radius:6px;font:600 13px sans-serif;color:#fff;pointer-events:none;';
document.documentElement.appendChild(badge);

function getState() {
  if (AD_SELECTORS.some(s => document.querySelector(s))) return 'AD';
  const video = document.querySelector('.video-player__container video');
  if (video && !video.paused && video.readyState > 2) return 'STREAM';
  return 'IDLE';
}

let overlayMode = null; // 'preview' | 'embed' (set by the swap code below)
let renderedKey = null;

function renderBadge() {
  const key = lastState + '|' + overlayMode;
  if (key === renderedKey) return;
  renderedKey = key;

  const colors = { AD: '#d32f2f', STREAM: '#2e7d32', IDLE: '#616161' };
  let text;
  if (lastState === 'AD') {
    text = overlayMode === 'preview' ? 'Ad hidden - method: preview feed'
         : overlayMode === 'embed'   ? 'Ad hidden - method: embed backup'
         : 'Ad playing - no swap active';
  } else {
    text = lastState === 'STREAM' ? 'Stream playing' : 'No playback';
  }
  badge.textContent = text;
  badge.style.background = overlayMode === 'embed' && lastState === 'AD'
    ? '#ef6c00' : colors[lastState];

  chrome.runtime.sendMessage({ state: lastState, mode: overlayMode });
  console.log('[Twitch Ad Detector]', text);
}

function update() {
  const state = getState();
  if (state === lastState) return;
  lastState = state;
  renderBadge();
}

new MutationObserver(update).observe(document.body, {
  childList: true, subtree: true, attributes: true,
  attributeFilter: ['data-a-target']
});
setInterval(update, 1000);
update();

// ---------- Swap via overlay: stream big, ad hidden ----------
const SHOW_AD_PIP = false;          // true: show the ad in a small box bottom right
const CONTROLS_HEIGHT = 70;         // px at the bottom left free for Twitch controls
const USE_EMBED_FALLBACK = true;    // backup feed if the preview is missing
const FALLBACK_DELAY_MS = 2000;     // wait this long for the preview before using the embed

let overlay = null;
let shield = null;
let bigVideo = null;
let adVideoRef = null;
let volumeHandler = null;
let usedFallbackMute = false;
let adWasMuted = false;
let wasHidden = false;
let noPreviewSince = null;

let audioCtx = null;
const sourceMap = new Map(); // adVideo element -> MediaElementSource

function findAd() {
  const container = document.querySelector('.video-player__container');
  const adVideo = container && container.querySelector('video');
  if (!container || !adVideo) return null;
  return { container, adVideo };
}

function findPreview() {
  return document.querySelector('.pbyp-player-instance video');
}

function getChannel() {
  const name = location.pathname.split('/')[1] || '';
  const reserved = ['directory', 'videos', 'settings', 'downloads', 'turbo', 'p'];
  return /^[A-Za-z0-9_]{3,25}$/.test(name) && !reserved.includes(name.toLowerCase())
    ? name : null;
}

function makeVideo(srcVideo, css, muted) {
  const v = document.createElement('video');
  v.style.cssText = css;
  v.autoplay = true;
  v.playsInline = true;
  v.muted = muted;
  v.srcObject = srcVideo.captureStream();
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  return v;
}

function silenceAd(adVideo) {
  try {
    audioCtx = audioCtx || new AudioContext({ latencyHint: 'playback' });
    if (!sourceMap.has(adVideo)) {
      sourceMap.set(adVideo, audioCtx.createMediaElementSource(adVideo));
    }
    sourceMap.get(adVideo).disconnect();
    audioCtx.resume();
    usedFallbackMute = false;
  } catch (e) {
    console.warn('[Twitch Ad Detector] audio routing failed, using mute fallback', e);
    adWasMuted = adVideo.muted;
    adVideo.muted = true;
    usedFallbackMute = true;
  }
}

function restoreAd(adVideo) {
  if (usedFallbackMute) {
    adVideo.muted = adWasMuted;
    usedFallbackMute = false;
    return;
  }
  const src = sourceMap.get(adVideo);
  if (src && audioCtx) {
    try { src.connect(audioCtx.destination); } catch (e) {}
    audioCtx.resume();
  }
}

function startSwap(mode) {
  if (overlay) return;
  const a = findAd();
  if (!a) return;

  const previewVideo = findPreview();
  if (mode === 'preview' && (!previewVideo || !previewVideo.captureStream || !a.adVideo.captureStream)) return;

  let channel = null;
  if (mode === 'embed') {
    channel = getChannel();
    if (!channel) return;
  }

  overlay = document.createElement('div');
  overlayMode = mode;
  overlay.style.cssText =
    'position:absolute;inset:0;z-index:5;background:#000;pointer-events:none;overflow:hidden;';

  if (mode === 'preview') {
    bigVideo = makeVideo(
      previewVideo,
      'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;',
      false
    );
    bigVideo.volume = a.adVideo.volume;
    overlay.appendChild(bigVideo);
  } else {
    const frame = document.createElement('iframe');
    frame.src = 'https://player.twitch.tv/?channel=' + encodeURIComponent(channel) +
      '&parent=' + location.hostname + '&muted=false&autoplay=true';
    frame.allow = 'autoplay; fullscreen';
    frame.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;border:0;background:#000;';
    overlay.appendChild(frame);
  }

  if (SHOW_AD_PIP && a.adVideo.captureStream) {
    const smallBox = document.createElement('div');
    smallBox.style.cssText =
      'position:absolute;right:12px;bottom:' + (CONTROLS_HEIGHT + 4) + 'px;width:18%;' +
      'min-width:180px;aspect-ratio:16/9;background:#000;overflow:hidden;border-radius:4px;';
    smallBox.appendChild(makeVideo(
      a.adVideo,
      'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;',
      true
    ));
    overlay.appendChild(smallBox);
  }

  shield = document.createElement('div');
  shield.style.cssText =
    'position:absolute;left:0;right:0;top:0;bottom:' + CONTROLS_HEIGHT + 'px;' +
    'z-index:6;background:transparent;pointer-events:auto;';
  ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup',
   'touchstart', 'touchend', 'contextmenu'].forEach(evt =>
    shield.addEventListener(evt, e => { e.stopPropagation(); e.preventDefault(); })
  );

  a.container.appendChild(overlay);
  a.container.appendChild(shield);

  adVideoRef = a.adVideo;
  if (mode === 'preview') {
    volumeHandler = () => {
      if (!bigVideo || !adVideoRef) return;
      bigVideo.volume = adVideoRef.volume;
      bigVideo.muted = usedFallbackMute ? bigVideo.muted : adVideoRef.muted;
    };
    adVideoRef.addEventListener('volumechange', volumeHandler);
  }

  silenceAd(a.adVideo);
  console.log('[Twitch Ad Detector] swap started, mode:', mode);
}

function stopSwap() {
  if (!overlay) return;
  overlay.querySelectorAll('video').forEach(v => { v.srcObject = null; });
  overlay.querySelectorAll('iframe').forEach(f => { f.src = 'about:blank'; });
  overlay.remove();
  overlay = null;
  overlayMode = null;
  bigVideo = null;
  if (shield) { shield.remove(); shield = null; }
  if (adVideoRef) {
    if (volumeHandler) adVideoRef.removeEventListener('volumechange', volumeHandler);
    restoreAd(adVideoRef);
    adVideoRef = null;
  }
  volumeHandler = null;
}

setInterval(() => {
  const hidden = document.hidden; // native value in this isolated world

  if (wasHidden && !hidden) {
    if (audioCtx) audioCtx.resume();
    if (overlay && overlayMode === 'preview') {
      stopSwap();
      setTimeout(() => { if (getState() === 'AD') startSwap('preview'); }, 150);
    }
  }
  wasHidden = hidden;

  if (getState() !== 'AD') {
    noPreviewSince = null;
    stopSwap();
    renderBadge();
    return;
  }

  const hasPreview = !!findPreview();
  if (hasPreview) noPreviewSince = null;
  else if (!noPreviewSince) noPreviewSince = Date.now();
  const previewMissingLong = !hasPreview && Date.now() - noPreviewSince >= FALLBACK_DELAY_MS;

  if (overlay && overlayMode === 'embed' && hasPreview) stopSwap();
  if (overlay && overlayMode === 'preview' && previewMissingLong) stopSwap();

  if (!overlay) {
    if (hasPreview) startSwap('preview');
    else if (USE_EMBED_FALLBACK && previewMissingLong) startSwap('embed');
  }

  if (bigVideo) {
    if (bigVideo.playbackRate !== 1) bigVideo.playbackRate = 1;
    if (bigVideo.paused) bigVideo.play().catch(() => {});
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  renderBadge();
}, 500);
