// Starts Quant Prep App in the page. Scores and questions are kept in this browser (IndexedDB), settings in localStorage.
(function () {
  var BUILD = "5f0d7fe9e9", DATA = "/home/web_user/.local/share", STORE = "toilet-trader", UNSAVED = "toilet-trader-unsaved";
  var loading = document.getElementById("loading"), status = document.getElementById("status"), bar = document.getElementById("bar"), note = document.getElementById("note"), retry = document.getElementById("retry");
  retry.addEventListener("click", function () { location.reload(); });
  var app = null, saving = 0, savedAt = 0, again = false, release = null, downloading = false;

  // Without these, Qt uses a plain file input and a plain download, which behave the same in every browser.
  delete window.showOpenFilePicker;
  delete window.showSaveFilePicker;

  function show(text) {
    loading.hidden = false;
    bar.hidden = true;
    retry.hidden = false;
    status.textContent = text;
  }

  // The program has ended: stop saving, so a tab that starts now isn't overwritten.
  function fail(text) {
    show(text);
    app = null;
    if (release) release();
  }

  // The program is stored gzipped, and unpacked here as it downloads. A copy is kept in the browser's cache
  // under its build, so it is downloaded once per build rather than each time the site changes.
  async function program() {
    var url = "ToiletTrader.wasm.gz?v=" + BUILD, stop = new AbortController(), timer = 0;
    var store = await (window.caches ? caches.open(STORE).catch(function () {}) : undefined);
    var res = store && await store.match(url).catch(function () {});
    function waiting() {                                   // give up if nothing arrives for a while
      clearTimeout(timer);
      timer = setTimeout(function () { stop.abort(); }, 30000);
    }
    var kept = store && !res ? [] : null;                  // the download, to store once it is complete
    if (!res) {
      downloading = true;
      waiting();
      res = await fetch(url, { signal: stop.signal });
      if (!res.ok) throw new Error("download failed (" + res.status + ")");
    }
    var total = Number(res.headers.get("Content-Length")) || 0, got = 0;
    var counted = res.body.pipeThrough(new TransformStream({
      transform: function (chunk, out) {
        got += chunk.byteLength;
        if (downloading) waiting();
        if (kept) kept.push(chunk);
        if (total) {
          bar.value = got / total;
          status.textContent = "Loading… " + (got / 1e6).toFixed(1) + " of " + (total / 1e6).toFixed(1) + " MB";
        }
        out.enqueue(chunk);
      },
      flush: function () {
        clearTimeout(timer);
        downloading = false;
        if (kept && (!total || got === total)) keep(store, url, new Blob(kept), got);
      }
    }));
    var bytes = counted.pipeThrough(new DecompressionStream("gzip"));
    return WebAssembly.compileStreaming(new Response(bytes, { headers: { "Content-Type": "application/wasm" } }));
  }

  // Stores this build's program and drops older ones.
  function keep(store, url, blob, size) {
    store.put(url, new Response(blob, { headers: { "Content-Length": String(size) } })).then(function () {
      return store.keys();
    }).then(function (all) {
      all.forEach(function (r) { if (r.url.indexOf("?v=" + BUILD) < 0) store.delete(r); });
    }).catch(function (e) { console.warn("Could not keep a copy:", e); });
  }

  // Copies the app's data folder to IndexedDB; only files that changed are written.
  function save() {
    if (!app) return;
    if (saving && Date.now() - saving < 10000) { again = true; return; }
    var m = app, begun = saving = Date.now();
    m.FS.syncfs(false, function (err) {
      if (saving !== begun) return;
      saving = 0;
      if (err) {
        console.warn("Could not save:", err);
        delete m.IDBFS.dbs[DATA];                          // the connection may have closed: open a new one next time
      } else {
        savedAt = begun;
        try { localStorage.removeItem(UNSAVED); } catch (e) {}
      }
      note.hidden = !err;
      if (again) { again = false; save(); }
    });
  }

  // IndexedDB is too slow for a page that is closing, so files changed since the last save also go to
  // localStorage, which is immediate. The next visit puts them back.
  function saveNow() {
    if (!app) return;
    var FS = app.FS, files = {};
    (function walk(dir) {
      FS.readdir(dir).forEach(function (name) {
        if (name === "." || name === "..") return;
        var path = dir + "/" + name, st = FS.stat(path);
        if (FS.isDir(st.mode)) { if (name !== "backups") walk(path); }
        else if (/\.json$/.test(name) && +st.mtime >= savedAt) files[path] = FS.readFile(path, { encoding: "utf8" });
      });
    })(DATA);
    try { if (Object.keys(files).length) localStorage.setItem(UNSAVED, JSON.stringify(files)); } catch (e) { console.warn(e); }
    save();
  }

  function putBack(m) {
    try {
      var files = JSON.parse(localStorage.getItem(UNSAVED) || "{}");
      Object.keys(files).forEach(function (path) {
        if (path.indexOf(DATA + "/") !== 0) return;
        m.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
        m.FS.writeFile(path, files[path]);
      });
    } catch (e) { console.warn(e); }
  }

  function keepSaving(m) {
    app = m;
    savedAt = Date.now();
    putBack(m);
    setInterval(save, 500);
    document.addEventListener("visibilitychange", function () { if (document.hidden) saveNow(); });
    window.addEventListener("pagehide", saveNow);
    // Ask the browser not to clear the scores when it runs short of space.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  // If the browser takes the graphics away (a driver reset, or a phone short of memory) Qt can't redraw.
  function watchGraphics() {
    var get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      var ctx = get.apply(this, arguments);
      if (ctx && /webgl/.test(type) && !this.watched) {
        this.watched = true;
        this.addEventListener("webglcontextlost", function () {
          saveNow();
          show("The browser reset the graphics. Your scores are saved.");
        });
      }
      return ctx;
    };
  }

  async function start() {
    watchGraphics();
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
        onExit: function (e) { saveNow(); fail(e.crashed ? "Quant Prep App stopped unexpectedly." : "Quant Prep App has closed."); }
      }
    });
  }

  function run() {
    return start().catch(function (e) {
      console.error(e);
      if (downloading) return fail("The download was interrupted. Check your connection and try again.");
      if (window.caches) caches.delete(STORE);             // in case the kept copy is damaged
      fail("Quant Prep App could not start: " + e.message.replace(/\.+$/, "") + ".");
    });
  }

  function hold() {
    run();
    return new Promise(function (done) { release = done; });
  }

  // A page kept for the Back button gives up its place, and starts afresh if it is shown again.
  window.addEventListener("pagehide", function (e) { if (e.persisted && release) release(); });
  window.addEventListener("pageshow", function (e) { if (e.persisted) location.reload(); });

  function canDraw() {
    var c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || document.createElement("canvas").getContext("webgl"));
  }

  if (!window.WebAssembly || !window.DecompressionStream) {
    fail("Quant Prep App needs a newer browser.");
  } else if (!canDraw()) {
    fail("Quant Prep App needs WebGL, which is turned off or missing in this browser.");
  } else if (navigator.locks) {
    // One tab at a time: two would overwrite each other's scores.
    navigator.locks.request("toilet-trader", { ifAvailable: true }, function (lock) {
      if (lock) return hold();
      status.textContent = "Quant Prep App is open in another tab. Close it there and it will start here.";
      navigator.locks.request("toilet-trader", hold);
    });
  } else {
    run();
  }
})();
