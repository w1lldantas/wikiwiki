(function () {
  const MAX_FIXES = 12;
  const REPORT_DELAY = 200;

  let target = 1;
  let off = false;
  let ready = false;

  const rateNow = () => (off ? 1 : target);

  function skip(el) {
    const ignore = !!el.srcObject || el.duration === Infinity || el.__vsManual;
    if (ignore) el.__vsLock = null;
    return ignore;
  }

  function release(el) {
    el.__vsManual = true;
    el.__vsLock = null;
  }

  function apply(el) {
    if (!ready || skip(el)) return;

    const rate = rateNow();
    if (el.playbackRate === rate && el.defaultPlaybackRate === rate) return;

    el.__vsFixes = (el.__vsFixes || 0) + 1;
    if (el.__vsFixes > MAX_FIXES) return release(el);

    el.__vsLock = rate;
    el.__vsWriting = true;
    try {
      el.defaultPlaybackRate = rate;
      el.playbackRate = rate;
    } catch {}
    el.__vsWriting = false;
  }

  function reapplyAll() {
    window.__vsMedia.all().forEach((el) => {
      el.__vsManual = false;
      el.__vsFixes = 0;
      apply(el);
    });
    report();
  }

  let reportTimer = null;

  function report() {
    clearTimeout(reportTimer);
    reportTimer = setTimeout(() => {
      const list = window.__vsMedia.all();
      const el = list.find((m) => !m.paused && !m.ended) || list[0] || null;

      document.dispatchEvent(
        new CustomEvent("vs:status", {
          detail: JSON.stringify({
            hasMedia: !!el,
            rate: el ? el.playbackRate : 1,
            target: rateNow(),
            off,
          }),
        }),
      );
    }, REPORT_DELAY);
  }

  document.addEventListener("vs:config", (e) => {
    let config;
    try {
      config = JSON.parse(e.detail);
    } catch {
      return;
    }

    target = Number(config.rate) || 1;
    off = !!config.off;
    ready = true;

    reapplyAll();
    window.__vsMedia.sweep();
    window.__vsMedia.burst();
  });

  window.__vsMedia.observe((el, type) => {
    if (type === "loadstart" || type === "emptied") {
      el.__vsManual = false;
      el.__vsFixes = 0;
    }

    if (type === "ratechange" && ready && !el.__vsManual) {
      if (el.playbackRate !== rateNow() && window.__vsGestures.wasUser(el)) {
        release(el);
        return report();
      }
    }

    apply(el);

    if (type === "play" || type === "playing" || type === "loadedmetadata") {
      setTimeout(() => {
        apply(el);
        report();
      }, 0);
      setTimeout(() => {
        apply(el);
        report();
      }, 150);
    }

    report();
  });

  document.dispatchEvent(new Event("vs:ready"));
})();
