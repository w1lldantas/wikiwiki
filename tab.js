(function () {
  let off = false;
  let onChangeFn = null;

  function media() {
    return Array.from(document.querySelectorAll("video, audio"));
  }

  window.__vsTab = {
    isOff: () => off,

    onChange(fn) { onChangeFn = fn; },

    status() {
      const list = media();
      const playing = list.find(m => !m.paused && !m.ended);
      return {
        off,
        hasMedia: list.length > 0,
        rate: (playing || list[0])?.playbackRate ?? null
      };
    },

    toggle(value) {
      off = !!value;
      onChangeFn?.();
      return { off };
    }
  };
})();