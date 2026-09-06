(function () {
  let off = false;
  let onChangeFn = null;

  window.__vsTab = {
    isOff: () => off,

    onChange(fn) {
      onChangeFn = fn;
    },

    status() {
      const seen = window.__vsStatus;
      return {
        off,
        hasMedia: seen ? seen.hasMedia : document.querySelector("video, audio") !== null,
        rate: seen?.hasMedia ? seen.rate : null,
      };
    },

    toggle(value) {
      off = !!value;
      onChangeFn?.();
      return { off };
    },
  };
})();
