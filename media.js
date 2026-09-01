(function () {
  const EVENTS = [
    "loadstart", "emptied", "durationchange", "loadedmetadata", "loadeddata",
    "canplay", "canplaythrough", "play", "playing", "ratechange", "seeked", "waiting"
  ];

  const observers = [];

  function notify(el, type) {
    for (const fn of observers) {
      try { fn(el, type); } catch (e) {}
    }
  }

  function handle(e) {
    if (e.target instanceof HTMLMediaElement) notify(e.target, e.type);
  }

  function listenOn(root) {
    EVENTS.forEach(ev => root.addEventListener(ev, handle, true));
  }

  listenOn(document);

  const nativeAttachShadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = nativeAttachShadow.call(this, init);
    try { if (init && init.mode === "open") listenOn(root); } catch (e) {}
    return root;
  };

  const all = () => Array.from(document.querySelectorAll("video, audio"));
  const sweep = () => all().forEach(el => notify(el, "sweep"));

  function alive() {
    try { return !!chrome.runtime?.id; } catch (e) { return false; }
  }

  function burst(times = 10, interval = 300) {
    let n = 0;
    const timer = setInterval(() => {
      if (!alive()) return clearInterval(timer);
      sweep();
      if (++n >= times) clearInterval(timer);
    }, interval);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { sweep(); burst(); }
  });
  window.addEventListener("pageshow", () => { sweep(); burst(); });
  window.addEventListener("focus", sweep);

  window.__vsMedia = {
    observe: (fn) => observers.push(fn),
    all, sweep, burst
  };
})();