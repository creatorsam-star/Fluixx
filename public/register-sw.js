(function () {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", function () {
    var scriptUrl = document.currentScript && document.currentScript.src;
    var base = scriptUrl ? new URL("./", scriptUrl) : new URL("./", window.location.href);
    var worker = new URL("sw.js", base);
    navigator.serviceWorker.register(worker.href, { scope: base.pathname }).catch(function () {
      // Service worker support is optional; the web app remains usable without it.
    });
  });
})();
