(function () {
  const DEFAULTS = { speed: 1, enabled: true, maxHeight: 0 };
  const MIN = 1;
  const MAX = 5;

  const clamp = (v) => Math.min(MAX, Math.max(MIN, Number(v) || MIN));

  window.__vsPrefs = {
    DEFAULTS,
    MIN,
    MAX,
    clamp,

    read: () => chrome.storage.sync.get(DEFAULTS),

    write: (patch) =>
      chrome.storage.sync.set(
        "speed" in patch ? { ...patch, speed: clamp(patch.speed) } : patch,
      ),

    onChange(fn) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "sync") return;
        const delta = {};
        for (const key in changes) delta[key] = changes[key].newValue;
        fn(delta);
      });
    },
  };
})();
