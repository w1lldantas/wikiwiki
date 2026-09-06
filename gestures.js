(function () {
  const WINDOW_MS = 800;
  const PLAYER_LEVELS = 6;

  let last = { at: 0, target: null, type: null };

  function record(e) {
    if (!e.isTrusted) return;
    const path = e.composedPath ? e.composedPath() : [];
    last = { at: Date.now(), target: path[0] || e.target, type: e.type };
  }

  for (const ev of ["pointerdown", "keydown", "wheel"]) {
    document.addEventListener(ev, record, true);
  }

  function ancestors(media) {
    const out = [];
    let node = media;
    for (let i = 0; i < PLAYER_LEVELS && node; i++) {
      out.push(node);
      node = node.parentElement || node.getRootNode?.().host || null;
    }
    return out;
  }

  function inside(media, target) {
    if (!(target instanceof Node)) return false;
    return ancestors(media).some((node) => node.contains(target));
  }

  window.__vsGestures = {
    wasUser(media) {
      if (Date.now() - last.at >= WINDOW_MS) return false;
      return (
        inside(media, last.target) ||
        (last.type === "keydown" && inside(media, document.activeElement))
      );
    },
  };
})();
