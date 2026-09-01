const prefs     = window.__vsPrefs;
const slider    = document.getElementById("slider");
const valueEl   = document.getElementById("value");
const statusEl  = document.getElementById("status");
const enabledEl = document.getElementById("enabled");
const tabBtn    = document.getElementById("tabToggle");

let tabOff = false;
const isEnabled = () => enabledEl.checked;

function render(rate) {
  const v = prefs.clamp(rate);
  valueEl.textContent = v.toFixed(2) + "x";
  slider.value = v;
}

function paintTabButton() {
  tabBtn.textContent = tabOff ? "Enable on this tab" : "Disable on this tab";
  tabBtn.style.background = tabOff ? "#ffe0e0" : "#f5f5f5";
}

function fnStatus() { return window.__vsTab ? window.__vsTab.status() : null; }
function fnToggle(value) { return window.__vsTab ? window.__vsTab.toggle(value) : null; }

function fnForce(rate) {
  const list = document.querySelectorAll("video, audio");
  list.forEach(m => {
    try { m.defaultPlaybackRate = rate; m.playbackRate = rate; } catch (e) {}
  });
  return list.length;
}

async function inAllFrames(func, args = []) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true }, func, args
    });
    return { ok: true, results: res.map(r => r.result) };
  } catch (e) {
    return { ok: false, results: [] };   // chrome://, web store, etc.
  }
}

async function save(rate) {
  render(rate);
  await prefs.write({ speed: rate, enabled: isEnabled() });

  const target = (isEnabled() && !tabOff) ? prefs.clamp(rate) : 1;
  const { ok, results } = await inAllFrames(fnForce, [target]);
  const count = results.reduce((a, b) => a + (b || 0), 0);

  statusEl.textContent =
    !ok           ? "No access to this page" :
    !isEnabled()  ? "Automatic mode is off" :
    tabOff        ? "Disabled on this tab" :
    count === 0   ? "Saved — no media on this tab" :
                    "Applied ✓";
}

slider.addEventListener("input",  () => render(parseFloat(slider.value)));
slider.addEventListener("change", () => save(parseFloat(slider.value)));

document.querySelectorAll(".presets button").forEach(btn =>
  btn.addEventListener("click", () => save(parseFloat(btn.dataset.v)))
);

enabledEl.addEventListener("change", () => save(parseFloat(slider.value)));

tabBtn.addEventListener("click", async () => {
  tabOff = !tabOff;
  paintTabButton();
  const { ok } = await inAllFrames(fnToggle, [tabOff]);
  statusEl.textContent =
    !ok    ? "No access to this page" :
    tabOff ? "Disabled on this tab (resets on reload)" :
             "Enabled on this tab";
});

(async () => {
  const saved = await prefs.read();
  enabledEl.checked = saved.enabled;
  render(saved.speed);

  const { ok, results } = await inAllFrames(fnStatus);
  const frames = results.filter(Boolean);

  if (!frames.length) {
    tabBtn.disabled = true;
    tabBtn.style.opacity = .5;
    paintTabButton();
    statusEl.textContent = ok
      ? "Preference: " + prefs.clamp(saved.speed).toFixed(2) + "x"
      : "No access to this page";
    return;
  }

  tabOff = frames.some(f => f.off);
  paintTabButton();

  const withMedia = frames.find(f => f.hasMedia && f.rate != null);
  if (tabOff) {
    statusEl.textContent = "Disabled on this tab";
  } else if (withMedia) {
    render(withMedia.rate);
    statusEl.textContent = "Playing at " + withMedia.rate.toFixed(2) + "x";
  } else {
    statusEl.textContent = "Preference: " + prefs.clamp(saved.speed).toFixed(2) + "x";
  }
})();