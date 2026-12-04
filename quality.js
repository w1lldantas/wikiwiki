// quality.js — caps adaptive streaming resolution (page world).
// No generic web API exists for this: one adapter per player library.
//
// Load in the MAIN world content_script block, alongside lock.js.

(function () {
  let maxHeight = 0; // 0 = no cap
  const hlsInstances = new Set();
  const shakaPlayers = new Set();

  // ---------- YouTube ----------
  const YT_LABELS = [
    [2160, "hd2160"],
    [1440, "hd1440"],
    [1080, "hd1080"],
    [720, "hd720"],
    [480, "large"],
    [360, "medium"],
  ];

  function applyYouTube() {
    const p = document.getElementById("movie_player");
    if (!p || !p.setPlaybackQualityRange) return;
    const label = maxHeight
      ? (YT_LABELS.find(([h]) => h <= maxHeight) ||
          YT_LABELS[YT_LABELS.length - 1])[1]
      : "highres";
    try {
      p.setPlaybackQualityRange(label, label);
    } catch (e) {}
  }

  // ---------- hls.js ----------
  function applyHls() {
    hlsInstances.forEach((hls) => {
      try {
        if (!maxHeight) {
          hls.autoLevelCapping = -1;
          return;
        }
        let best = -1;
        (hls.levels || []).forEach((lvl, i) => {
          if (lvl.height && lvl.height <= maxHeight) {
            if (best < 0 || lvl.height > hls.levels[best].height) best = i;
          }
        });
        hls.autoLevelCapping = best; // -1 means no cap
      } catch (e) {}
    });
  }

  function patchHls(Hls) {
    if (!Hls || Hls.__vsPatched || !Hls.prototype) return Hls;
    Hls.__vsPatched = true;
    const nativeLoad = Hls.prototype.loadSource;
    Hls.prototype.loadSource = function (...args) {
      hlsInstances.add(this);
      try {
        this.on(Hls.Events.MANIFEST_PARSED, applyHls);
        this.on(Hls.Events.LEVEL_LOADED, applyHls);
      } catch (e) {}
      return nativeLoad.apply(this, args);
    };
    return Hls;
  }

  // ---------- Shaka ----------
  function applyShaka() {
    shakaPlayers.forEach((p) => {
      try {
        p.configure({
          abr: { restrictions: { maxHeight: maxHeight || Infinity } },
        });
      } catch (e) {}
    });
  }

  function patchShaka(shaka) {
    if (!shaka || shaka.__vsPatched || !shaka.Player) return shaka;
    shaka.__vsPatched = true;
    const nativeLoad = shaka.Player.prototype.load;
    shaka.Player.prototype.load = function (...args) {
      shakaPlayers.add(this);
      setTimeout(applyShaka, 0);
      return nativeLoad.apply(this, args);
    };
    return shaka;
  }

  // libraries load after us, so intercept the global assignment
  function hookGlobal(name, patch) {
    let value = window[name];
    if (value) {
      patch(value);
      return;
    }
    Object.defineProperty(window, name, {
      configurable: true,
      get: () => value,
      set(v) {
        value = patch(v) || v;
      },
    });
  }

  hookGlobal("Hls", patchHls);
  hookGlobal("shaka", patchShaka);

  function applyAll() {
    applyYouTube();
    applyHls();
    applyShaka();
  }

  // the isolated world sends maxHeight inside the same vs:config that engine.js reads
  document.addEventListener("vs:config", (e) => {
    let config;
    try {
      config = JSON.parse(e.detail);
    } catch {
      return;
    }
    maxHeight = Number(config.maxHeight) || 0;
    applyAll();
  });

  // players initialize late; retry for a while after load
  let tries = 0;
  const timer = setInterval(() => {
    applyAll();
    if (++tries > 20) clearInterval(timer);
  }, 1000);
})();
