// Starts Toilet Trader in the page. Scores and questions are kept in this browser (IndexedDB), settings in localStorage.
(function () {
  var BUILD = "76fa46dfa0", DATA = "/home/web_user/.local/share";
  var loading = document.getElementById("loading"), status = document.getElementById("status"), bar = document.getElementById("bar"), note = document.getElementById("note");
  var app = null, saving = false, again = false, release = null;

  // Without these, Qt uses a plain file input and a plain download, which behave the same in every browser.
  delete window.showOpenFilePicker;
  delete window.showSaveFilePicker;

  function fail(text) {
    loading.hidden = false;
    bar.hidden = true;
    status.textContent = text;
    if (release) release();                                // let another tab start
  }

  // The program is stored gzipped, and unpacked here as it downloads.
  async function program() {
    var res = await fetch("ToiletTrader.wasm.gz?v=" + BUILD);
    if (!res.ok) throw new Error("download failed (" + res.status + ")");
    var total = Number(res.headers.get("Content-Length")) || 0, got = 0;
    var counted = res.body.pipeThrough(new TransformStream({
      transform: function (chunk, out) {
        got += chunk.byteLength;
        if (total) {
          bar.value = got / total;
          status.textContent = "Loading… " + (got / 1e6).toFixed(1) + " of " + (total / 1e6).toFixed(1) + " MB";
        }
        out.enqueue(chunk);
      }
    }));
    var bytes = counted.pipeThrough(new DecompressionStream("gzip"));
    return WebAssembly.compileStreaming(new Response(bytes, { headers: { "Content-Type": "application/wasm" } }));
  }

  // Copies the app's data folder to IndexedDB; only files that changed are written.
  function save() {
    if (!app) return;
    if (saving) { again = true; return; }
    saving = true;
    app.FS.syncfs(false, function (err) {
      saving = false;
      if (err) console.warn("Could not save:", err);
      note.hidden = !err;
      if (again) { again = false; save(); }
    });
  }

  function keepSaving(m) {
    app = m;
    setInterval(save, 500);
    document.addEventListener("visibilitychange", function () { if (document.hidden) save(); });
    window.addEventListener("pagehide", save);
    // Ask the browser not to clear the scores when it runs short of space.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  async function start() {
    var phone = matchMedia("(pointer: coarse)").matches;
    await qtLoad({
      preRun: [function (m) {
        m.FS.mkdirTree(DATA);
        m.FS.mount(m.IDBFS, {}, DATA);
        m.addRunDependency("saved-data");
        m.FS.syncfs(true, function (err) {
          if (err) { console.warn("Saved data is unavailable:", err); note.hidden = false; }
          else keepSaving(m);
          m.removeRunDependency("saved-data");
        });
      }],
      qt: {
        module: program(),
        environment: phone ? { QUANTPREP_FORM_FACTOR: "mobile" } : {},
        entryFunction: window.QuantPrep_entry,
        containerElements: [document.getElementById("screen")],
        onLoaded: function () { loading.hidden = true; },
        onExit: function (e) { save(); fail(e.crashed ? "Toilet Trader stopped unexpectedly. Reload the page to start it again." : "Toilet Trader has closed. Reload the page to start it again."); }
      }
    });
  }

  function run() {
    return start().catch(function (e) {
      console.error(e);
      fail("Toilet Trader could not start: " + e.message + ". Try reloading the page.");
    });
  }

  function hold() {
    run();
    return new Promise(function (done) { release = done; });
  }

  // A page kept for the Back button gives up its place, and starts afresh if it is shown again.
  window.addEventListener("pagehide", function (e) { if (e.persisted && release) release(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });

  if (!window.WebAssembly || !window.DecompressionStream) {
    fail("Toilet Trader needs a newer browser.");
  } else if (navigator.locks) {
    // One tab at a time: two would overwrite each other's scores.
    navigator.locks.request("toilet-trader", { ifAvailable: true }, function (lock) {
      if (lock) return hold();
      status.textContent = "Toilet Trader is open in another tab. Close it there and it will start here.";
      navigator.locks.request("toilet-trader", hold);
    });
  } else {
    run();
  }
})();
