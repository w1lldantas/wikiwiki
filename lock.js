(function () {
  const roots = new Set();
  const onNewRoot = [];

  const attachShadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = attachShadow.call(this, init);
    try {
      roots.add(root);
      onNewRoot.forEach(fn => fn(root));
    } catch (e) {}
    return root;
  };

  function collect(root, out) {
    root.querySelectorAll("video, audio").forEach(el => out.add(el));
    root.querySelectorAll("*").forEach(el => {
      if (el.shadowRoot) collect(el.shadowRoot, out);
    });
  }

  window.__vsRoots = {
    media() {
      const out = new Set();
      collect(document, out);
      roots.forEach(root => collect(root, out));
      return [...out];
    },
    each: (fn) => roots.forEach(fn),
    onNew: (fn) => onNewRoot.push(fn)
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
      }
    });
  }

  lock("playbackRate");
  lock("defaultPlaybackRate");
})();
