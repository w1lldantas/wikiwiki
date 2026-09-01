(function () {
  const WINDOW_MS = 800;  // how long a gesture stays "fresh"
  const LEVELS = 6;       // ancestors of <video> that still count as "the player"

  let last = { at: 0, target: null, type: null };

  function record(e) {
    if (!e.isTrusted) return;
    const path = e.composedPath ? e.composedPath() : [];
    last = { at: Date.now(), target: path[0] || e.target, type: e.type };
  }

  ["pointerdown", "keydown", "wheel"].forEach(ev =>
    document.addEventListener(ev, record, true)
  );

  // walk up, crossing shadow boundaries through the host element
  function ancestors(media) {
    const out = [];
    let node = media;
    for (let i = 0; i < LEVELS && node; i++) {
      out.push(node);
      node = node.parentElement || node.getRootNode?.()?.host || null;
    }
    return out;
  }

  function contains(media, target) {
    if (!target || !(target instanceof Node)) return false;
    return ancestors(media).some(node => {
      try { return node.contains(target); } catch (e) { return false; }
    });
  }

  function insidePlayer(media) {
    if (contains(media, last.target)) return true;
    // the player's own keyboard shortcuts (e.g. shift+. on YouTube)
    if (last.type === "keydown") return contains(media, document.activeElement);
    return false;
  }

  window.__vsGestures = {
    wasUser: (media) => (Date.now() - last.at) < WINDOW_MS && insidePlayer(media),
    last: () => ({ ...last })
  };
})();