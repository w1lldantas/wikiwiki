const prefs = window.__vsPrefs;
let settings = { ...prefs.DEFAULTS };
let ready = false;

const tabOff = () => window.__vsTab?.isOff() ?? false;
const userChanged = (el) => window.__vsGestures?.wasUser(el) ?? false;

const targetRate = () => (settings.enabled && !tabOff()) ? settings.speed : 1;

function skip(el) {
  if (el.srcObject) return true;              // WebRTC: Meet, Zoom, WhatsApp
  if (el.duration === Infinity) return true;  // live stream
  if (el.__vsManual) return true;             // user changed it in the player
  return false;
}

function apply(el) {
  if (!ready || skip(el)) return;
  const rate = targetRate();
  try {
    if (el.defaultPlaybackRate !== rate) el.defaultPlaybackRate = rate;
    if (el.playbackRate !== rate) el.playbackRate = rate;
  } catch (e) {}
}

function reapplyAll() {
  window.__vsMedia.all().forEach(el => {
    el.__vsManual = false;
    apply(el);
  });
}

window.__vsTab?.onChange(reapplyAll);

window.__vsMedia.observe((el, type) => {
  if (type === "loadstart" || type === "emptied") el.__vsManual = false;

  if (type === "ratechange" && ready && !el.__vsManual) {
    if (el.playbackRate !== targetRate() && userChanged(el)) {
      el.__vsManual = true;
      return;
    }
  }
  apply(el);
});

prefs.read().then(data => {
  settings = data;
  ready = true;
  window.__vsMedia.sweep();
  window.__vsMedia.burst();
});

prefs.onChange(delta => {
  Object.assign(settings, delta);
  ready = true;
  reapplyAll();   // a fresh choice overrides any manual flag
});