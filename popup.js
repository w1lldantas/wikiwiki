const prefs = window.__vsPrefs;
const slider = document.getElementById("slider");
const valueEl = document.getElementById("value");
const statusEl = document.getElementById("status");
const enabledEl = document.getElementById("enabled");
const tabBtn = document.getElementById("tabToggle");
const qualityEl = document.getElementById("maxHeight");

let tabOff = false;

const isEnabled = () => enabledEl.checked;

function render(rate) {
  const v = prefs.clamp(rate);
  valueEl.textContent = `${v.toFixed(2)}x`;
  slider.value = v;
  slider.style.setProperty("--range-progress", (v - prefs.MIN) / (prefs.MAX - prefs.MIN));
}

function paintTabButton() {
  tabBtn.textContent = tabOff ? "Enable on this tab" : "Disable on this tab";
  tabBtn.classList.toggle("off", tabOff);
}

function fnStatus() {
  return window.__vsTab ? window.__vsTab.status() : null;
}
function fnToggle(value) {
  return window.__vsTab ? window.__vsTab.toggle(value) : null;
}

async function inAllFrames(func, args = []) {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func,
      args,
    });
    return { ok: true, results: res.map((r) => r.result) };
  } catch {
    return { ok: false, results: [] };
  }
}

async function save(rate) {
  render(rate);
  await prefs.write({ speed: rate, enabled: isEnabled() });

  const { ok, results } = await inAllFrames(fnStatus);
  const hasMedia = results.filter(Boolean).some((f) => f.hasMedia);

  statusEl.textContent = !ok
    ? "No access to this page"
    : !isEnabled()
      ? "Automatic mode is off"
      : tabOff
        ? "Disabled on this tab"
        : !hasMedia
          ? "Saved — no media on this tab"
          : "Applied ✓";
}

slider.addEventListener("input", () => render(parseFloat(slider.value)));
slider.addEventListener("change", () => save(parseFloat(slider.value)));

for (const btn of document.querySelectorAll(".presets button")) {
  btn.addEventListener("click", () => save(parseFloat(btn.dataset.v)));
}

enabledEl.addEventListener("change", () => save(parseFloat(slider.value)));

qualityEl.addEventListener("change", () =>
  prefs.write({ maxHeight: Number(qualityEl.value) }),
);

tabBtn.addEventListener("click", async () => {
  tabOff = !tabOff;
  paintTabButton();
  const { ok } = await inAllFrames(fnToggle, [tabOff]);
  statusEl.textContent = !ok
    ? "No access to this page"
    : tabOff
      ? "Disabled on this tab (resets on reload)"
      : "Enabled on this tab";
});

(async () => {
  const saved = await prefs.read();
  enabledEl.checked = saved.enabled;
  render(saved.speed);
  qualityEl.value = String(saved.maxHeight || 0);

  const { ok, results } = await inAllFrames(fnStatus);
  const frames = results.filter(Boolean);

  if (!frames.length) {
    tabBtn.disabled = true;
    tabBtn.style.opacity = 0.5;
    paintTabButton();
    statusEl.textContent = ok
      ? `Preference: ${prefs.clamp(saved.speed).toFixed(2)}x`
      : "No access to this page";
    return;
  }

  tabOff = frames.some((f) => f.off);
  paintTabButton();

  const withMedia = frames.find((f) => f.hasMedia && f.rate != null);
  if (tabOff) {
    statusEl.textContent = "Disabled on this tab";
  } else if (withMedia) {
    render(withMedia.rate);
    statusEl.textContent = `Playing at ${withMedia.rate.toFixed(2)}x`;
  } else {
    statusEl.textContent = `Preference: ${prefs.clamp(saved.speed).toFixed(2)}x`;
  }
})();
