(function () {
  const roots = new Set();
  const onNewRoot = [];

  const attachShadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = attachShadow.call(this, init);
    try {
      roots.add(root);
      for (const fn of onNewRoot) fn(root);
    } catch {}
    return root;
  };

  function collect(root, out) {
    for (const el of root.querySelectorAll("video, audio")) out.add(el);
    for (const el of root.querySelectorAll("*")) {
      if (el.shadowRoot) collect(el.shadowRoot, out);
    }
  }

  window.__vsRoots = {
    media() {
      const out = new Set();
      collect(document, out);
      for (const root of roots) collect(root, out);
      return [...out];
    },
    each: (fn) => roots.forEach(fn),
    onNew: (fn) => onNewRoot.push(fn),
  };

  function lock(prop) {
    const native = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, prop);
    if (!native?.set) return;

    Object.defineProperty(HTMLMediaElement.prototype, prop, {
      configurable: true,
      enumerable: native.enumerable,
      get: native.get,
      set(value) {
        const locked = this.__vsLock;
        if (locked == null || this.__vsWriting) return native.set.call(this, value);
        native.set.call(this, value === 1 && locked !== 1 ? locked : value);
      },
    });
  }

  lock("playbackRate");
  lock("defaultPlaybackRate");
})();
