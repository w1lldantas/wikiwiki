(function () {
  const EVENTS = [
    "loadstart",
    "emptied",
    "durationchange",
    "loadedmetadata",
    "loadeddata",
    "canplay",
    "canplaythrough",
    "play",
    "playing",
    "ratechange",
    "seeked",
    "waiting",
  ];

  const roots = window.__vsRoots;
  const observers = [];

  function notify(el, type) {
    for (const fn of observers) fn(el, type);
  }

  function handle(e) {
    if (e.target instanceof HTMLMediaElement) notify(e.target, e.type);
  }

  function listenOn(target) {
    for (const ev of EVENTS) target.addEventListener(ev, handle, true);
  }

  listenOn(document);
  roots.each(listenOn);
  roots.onNew(listenOn);

  const all = () => roots.media();

  function sweep() {
    all().forEach((el) => {
      if (!el.__vsBound) {
        el.__vsBound = true;
        listenOn(el);
      }
      notify(el, "sweep");
    });
  }

  function burst(times = 10, interval = 300) {
    let n = 0;
    const timer = setInterval(() => {
      sweep();
      if (++n >= times) clearInterval(timer);
    }, interval);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      sweep();
      burst();
    }
  });
  window.addEventListener("pageshow", () => {
    sweep();
    burst();
  });
  window.addEventListener("focus", sweep);

  window.__vsMedia = { observe: (fn) => observers.push(fn), all, sweep, burst };
})();
