const prefs = window.__vsPrefs;

let settings = { ...prefs.DEFAULTS };
let loaded = false;

const tabOff = () => window.__vsTab.isOff();

function push() {
  if (!loaded) return;
  document.dispatchEvent(
    new CustomEvent("vs:config", {
      detail: JSON.stringify({
        rate: prefs.clamp(settings.speed),
        off: !settings.enabled || tabOff(),
        maxHeight: settings.maxHeight || 0,
      }),
    }),
  );
}

document.addEventListener("vs:status", (e) => {
  let status;
  try {
    status = JSON.parse(e.detail);
  } catch {
    return;
  }

  window.__vsStatus = status;

  try {
    chrome.runtime.sendMessage({ type: "vs:report", ...status });
  } catch {}
});

document.addEventListener("vs:ready", push);
window.__vsTab.onChange(push);

prefs.read().then((data) => {
  settings = data;
  loaded = true;
  push();
});

prefs.onChange((delta) => {
  Object.assign(settings, delta);
  push();
});
