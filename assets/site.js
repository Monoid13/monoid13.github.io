/* Renders the site from window.SITE (defined in content.js).
   You normally don't need to touch this file — edit content.js / use editor.html instead. */
(function () {
  "use strict";

  var ICONS = {
    github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
    twitter: '<path d="M4 4l16 16M20 4L4 20"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
    scholar: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',
    cv: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
  };
  var DEFAULT_ORDER = ["about", "news", "tripos", "theorems", "experience", "projects", "custom", "education", "publications", "skills", "puzzles", "flashcards", "contact"];
  var THEME_KEY = "site-theme";
  var root = document.documentElement;
  var app = document.getElementById("app");
  var isPreview = /[?&]preview=1\b/.test(location.search) && window.parent !== window;
  var reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  var lastSite = null;

  /* ---------- helpers ---------- */
  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  function unesc(s) { return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"); }
  function safeUrl(u, isImage) {
    u = String(u == null ? "" : u).trim();
    if (!u) return "";
    var scheme = u.replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
    if (/^(javascript|vbscript):/.test(scheme)) return "";
    if (/^data:/.test(scheme) && !(isImage && /^data:image\//.test(scheme))) return "";
    return u;
  }
  function ext(url) { return /^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : ""; }
  function a(text, url, cls) {
    var u = safeUrl(url);
    if (!u) return text;
    return '<a href="' + esc(u) + '"' + (cls ? ' class="' + cls + '"' : "") + ext(u) + ">" + text + "</a>";
  }
  function icon(name) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.link) + "</svg>"; }
  function guessIcon(url) {
    url = String(url || "").toLowerCase();
    if (url.indexOf("mailto:") === 0) return "mail";
    if (url.indexOf("github.com") > -1) return "github";
    if (url.indexOf("linkedin.com") > -1) return "linkedin";
    if (/\/\/(www\.)?(twitter|x)\.com/.test(url)) return "twitter";
    if (url.indexOf("scholar.google") > -1 || url.indexOf("orcid.org") > -1 || url.indexOf("researchgate") > -1) return "scholar";
    if (/\.pdf($|[?#])/.test(url)) return "cv";
    return "link";
  }
  function slug(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page"; }
  function list(str) { return String(str || "").split(",").map(function (t) { return t.trim(); }).filter(Boolean); }
  function items(arr) { return (arr || []).filter(function (x) { return x && typeof x === "object"; }); }
  function fmt(v) { try { return Number(v).toLocaleString("en-GB"); } catch (e) { return String(v); } }

  /* Tiny markdown: **bold**, *italic*, `code`, [text](url), "- " lists, blank line = paragraph */
  function inline(s) {
    var h = esc(s);
    h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, url) { return a(text, unesc(url)); });
    h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
         .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>")
         .replace(/`([^`]+)`/g, "<code>$1</code>");
    return h;
  }
  function md(s) {
    return String(s || "").split(/\n\s*\n/).map(function (b) { return b.trim(); }).filter(Boolean).map(function (b) {
      var lines = b.split("\n");
      if (lines.every(function (l) { return /^\s*[-*]\s+/.test(l); })) {
        return "<ul>" + lines.map(function (l) { return "<li>" + inline(l.replace(/^\s*[-*]\s+/, "")) + "</li>"; }).join("") + "</ul>";
      }
      return "<p>" + lines.map(inline).join("<br>") + "</p>";
    }).join("");
  }

  /* ---------- section renderers ---------- */
  function when(e) { return [e.start, e.end].filter(Boolean).map(esc).join(" – "); }
  function entries(arr, titleKey, orgKey) {
    var l = items(arr);
    if (!l.length) return "";
    return l.map(function (e) {
      var org = e[orgKey] ? a(esc(e[orgKey]), e.url) : "", title = esc(e[titleKey]);
      var meta = [when(e), esc(e.location)].filter(Boolean).join(" · ");
      return '<div class="entry"><div class="entry-head">' + (org ? "<strong>" + org + "</strong>" : "") + (org && title ? " — " : "") + title + "</div>" +
        (meta ? '<div class="entry-meta">' + meta + "</div>" : "") +
        (e.description ? '<div class="prose">' + md(e.description) + "</div>" : "") + "</div>";
    }).join("");
  }
  function chart(str, label) {
    var rows = String(str || "").split(",").map(function (x) {
      var i = x.lastIndexOf(":");
      if (i < 0) return null;
      var v = parseFloat(x.slice(i + 1).replace(/[^0-9.\-]/g, ""));
      return isNaN(v) ? null : [x.slice(0, i).trim(), v];
    }).filter(Boolean);
    if (!rows.length) return "";
    var max = Math.max.apply(null, rows.map(function (r) { return Math.abs(r[1]); })) || 1;
    return '<figure class="chart">' + (label ? "<figcaption>" + esc(label) + "</figcaption>" : "") + rows.map(function (r) {
      return '<div class="bar-row"><span class="bar-l">' + esc(r[0]) + '</span><span class="bar-track"><span class="bar" style="width:' +
        (100 * Math.abs(r[1]) / max).toFixed(1) + '%"></span></span><span class="bar-v">' + esc(fmt(r[1])) + "</span></div>";
    }).join("") + "</figure>";
  }

  function triposCards(site) {                               // flashcards and questions sit in the Tripos section, under the mindmaps
    var fc = (site || {}).flashcards, q = (site || {}).questions, h = "";
    if (fc && fc.show !== false) {
      var inner = RENDER.flashcards(fc);
      if (inner) h += '<h3 class="part">' + esc(fc.title || "Flashcards") + "</h3>" + inner;
    }
    if (q && q.show !== false) h += '<h3 class="part">' + esc(q.title || "Questions") + "</h3>" + RENDER.questions(q);
    return h;
  }
  var WIP_LOGO = '<svg class="wip-logo" viewBox="0 0 200 200" role="img" aria-label="Work in progress">  <defs>    <pattern id="wip-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">      <rect width="6" height="12" fill="var(--accent)"/>    </pattern>    <path id="wip-top" d="M34,100 A66,66 0 0 1 166,100"/>    <path id="wip-bottom" d="M18,100 A82,82 0 0 0 182,100"/>  </defs>  <circle cx="100" cy="100" r="95" fill="var(--soft)" stroke="var(--accent)" stroke-width="3"/>  <circle cx="100" cy="100" r="86" fill="none" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="2 5" stroke-linecap="round" opacity=".8"/>  <text class="wip-arc"><textPath href="#wip-top" startOffset="50%" text-anchor="middle">WORK IN PROGRESS</textPath></text>  <text class="wip-arc wip-small"><textPath href="#wip-bottom" startOffset="50%" text-anchor="middle">CHECK BACK SOON</textPath></text>  <circle cx="24" cy="100" r="3" fill="var(--accent)"/><circle cx="176" cy="100" r="3" fill="var(--accent)"/>  <text class="wip-q" x="100" y="122" text-anchor="middle">?</text>  <rect x="64" y="130" width="72" height="14" rx="3" fill="url(#wip-stripes)" stroke="var(--accent)" stroke-width="1.5"/></svg>';

  /* 屯 (Zhun), hexagram 3, drawn top line first; lines 1 and 5 from the bottom are solid and red */
  var ZHUN = (function () {
    var lines = [0, 1, 0, 0, 0, 1], h = "";
    lines.forEach(function (solid, i) {
      var y = i * 48;
      h += solid ? '<rect class="hx-red" x="0" y="' + y + '" width="272" height="30" rx="4"/>'
        : '<rect x="0" y="' + y + '" width="121" height="30" rx="4"/><rect x="151" y="' + y + '" width="121" height="30" rx="4"/>';
    });
    return '<svg class="hexagram" viewBox="0 0 272 270" role="img" aria-label="屯 (Zhun), hexagram 3">' + h + "</svg>";
  })();

  /* 乾 (Qian), hexagram 1: six solid lines */
  var QIAN = (function () {
    var h = "";
    for (var i = 0; i < 6; i++) h += '<rect x="0" y="' + i * 48 + '" width="272" height="24" rx="4"/>';
    return '<svg class="hexagram hx-qian" viewBox="0 0 272 270" role="img" aria-label="乾 (Qian), hexagram 1">' + h + "</svg>";
  })();
  /* a hexagram from its lines, bottom line first ("1" solid, "0" broken) */
  function hexSvg(lines, label) {
    var h = "", l = String(lines || "").split("").reverse();
    l.forEach(function (c, i) {
      var y = i * 48;
      h += c === "1" ? '<rect x="0" y="' + y + '" width="272" height="24" rx="4"/>'
        : '<rect x="0" y="' + y + '" width="118" height="24" rx="4"/><rect x="154" y="' + y + '" width="118" height="24" rx="4"/>';
    });
    return '<svg class="hexagram hx-mini" viewBox="0 0 272 264" role="img" aria-label="' + esc(label) + '">' + h + "</svg>";
  }
  function motto(m) {
    if (!m || !(m.quote || m.text)) return "";
    return '<section class="motto">' +
      (m.quote ? '<figure class="motto-quote">' + QIAN + "<div><blockquote>“" + inline(m.quote) + "”</blockquote>" +
        (m.source ? "<figcaption>— " + esc(m.source) + "</figcaption>" : "") + "</div></figure>" : "") +
      (m.text ? '<div class="prose motto-text">' + md(m.text) + "</div>" : "") +
      (items(m.hexagrams).length ? '<ul class="hx-list" lang="zh-Hans">' + items(m.hexagrams).map(function (x) {
        return "<li>" + hexSvg(x.lines, x.symbol + " " + x.name) + '<span class="hx-name">' + esc(x.name) + '</span><span class="hx-sep">·</span><span class="hx-text">' + esc(x.text) + "</span>" + (x.en ? '<span class="hx-en" lang="en">' + esc(x.en) + "</span>" : "") + (x.tag ? '<span class="hx-tag">(' + esc(x.tag) + ")</span>" : "") + "</li>";
      }).join("") + "</ul>" : "") +
      (m.zh ? '<div class="prose motto-zh" lang="zh-Hans">' + md(m.zh) + "</div>" : "") +
      (m.verse ? '<p class="motto-verse" lang="zh-Hans">' + inline(m.verse) +
        (m.verseSource ? '<span class="motto-verse-src">——' + esc(m.verseSource) + "</span>" : "") + "</p>" : "") + "</section>";
  }

  var RENDER = {
    highlights: function (sec) {
      var l = items(sec.items).filter(function (h) { return h.value || h.label; });
      if (!l.length) return "";
      return "<ul>" + l.map(function (h) { return "<li><strong>" + esc(h.value) + "</strong> — " + inline(h.label) + "</li>"; }).join("") + "</ul>";
    },
    about: function (sec) { return sec.text ? '<div class="prose">' + md(sec.text) + "</div>" + (sec.more ? '<div class="prose">' + md(sec.more) + "</div>" : "") : ""; },
    news: function (sec) {
      var l = items(sec.items);
      if (!l.length) return "";
      return '<table class="news"><tbody>' + l.map(function (n) {
        var img = safeUrl(n.image, true);
        return '<tr><th scope="row">' + esc(n.date) + "</th><td>" + inline(n.text) +
          (img ? '<a class="news-img" href="' + esc(img) + '" target="_blank" rel="noopener"><img src="' + esc(img) + '" alt="' + esc(n.imageAlt || "") + '" loading="lazy"></a>' : "") +
          "</td></tr>";
      }).join("") + "</tbody></table>";
    },
    tripos: function (sec, site) {
      if (sec.underConstruction) {                          // the whole section is hidden behind a badge
        return '<div class="wip">' + WIP_LOGO + '<div class="wip-text"><div class="prose">' + md(sec.underConstruction) + "</div></div></div>";
      }
      var notes = items(sec.notes);
      var parts = items(sec.parts).filter(function (p) { return p.name || p.courses; });
      if (!parts.length) return "";
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") + parts.map(function (p) {
        if (String(p.key || "").trim().toLowerCase() === "mindmaps") {
          return (p.name ? "<h3 class=\"part\">" + esc(p.name) + "</h3>" : "") + '<div class="courses mindmap-links">' + list(p.courses).map(function (c) {
            return notes.filter(function (n) {
              return String(n.course || "").trim().toLowerCase() === c.toLowerCase() &&
                String(n.part || "").trim().toLowerCase() === "mindmaps";
            }).map(function (n) {
              var f = safeUrl(n.file);
              return f ? '<p class="note-standalone"><a href="' + esc(f) + '" target="_blank" rel="noopener">' + esc(n.title || (c + " Mindmap")) + ' <span aria-hidden="true">↗</span></a></p>' : "";
            }).join("");
          }).join("") + "</div>" + triposCards(site);
        }
        return (p.name ? "<h3 class=\"part\">" + esc(p.name) + "</h3>" : "") + '<div class="courses">' + list(p.courses).map(function (c) {
          var mine = notes.filter(function (n) {
            return String(n.course || "").trim().toLowerCase() === c.toLowerCase() &&
              String(n.part || "").trim().toLowerCase() === String(p.key || "").trim().toLowerCase();   // a note's "part" picks the list it appears in
          });
          var body = mine.length ? mine.map(function (n) {
            var f = safeUrl(n.file);
            if (n.standalone && f) {
              return '<p class="note-standalone"><a href="' + esc(f) + '" target="_blank" rel="noopener">' + esc(n.title || "Open resource") + ' <span aria-hidden="true">↗</span></a></p>';
            }
            if (n.inline && f) {                              // shown as soon as the course opens (e.g. a definitions list)
              return '<div class="note-slot inline-slot" data-src="' + esc(f) + '"><p class="muted">Loading…</p></div>';
            }
            return '<details class="note-fold"><summary><span class="note-title">' + esc(n.title || "Notes") + "</span></summary>" +
              '<div class="note-slot"' + (f ? ' data-src="' + esc(f) + '"' : "") + ">" +
              (f ? '<p class="muted">Loading…</p>' : '<div class="note"><div class="prose">' + md(n.text) + "</div></div>") + "</div>" +
              '<div class="note-close-row"><button type="button" class="note-close">Close this note</button></div></details>';
          }).join("") : '<p class="muted">Nothing here yet.</p>';
          return '<details class="course"><summary>' + esc(c) +
            (mine.length ? '<span class="count">' + esc(mine.length === 1 && mine[0].countLabel ? mine[0].countLabel
              : mine.length + (mine.length === 1 ? " note" : " notes")) + "</span>" : "") +
            '</summary><div class="course-body">' + body + "</div></details>";
        }).join("") + "</div>";
      }).join("");
    },
    iching: function (sec) {                                // the 64 hexagrams, loaded from a JSON file; click one for its six lines
      var f = safeUrl(sec.file);
      if (!f) return "";
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
        '<div class="ic" data-ic data-src="' + esc(f) + '"><div class="ic-grid" lang="zh-Hans"><p class="muted">Loading…</p></div>' +
        '<dialog class="ic-dlg" lang="zh-Hans" aria-label="Hexagram" tabindex="-1"></dialog></div>';
    },
    bazi: function (sec) {                                  // the Four Pillars calculator (lunar-javascript, loaded on demand)
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
        '<div class="bz" data-bz lang="zh-Hans">' + baziForm() + '<div class="bz-out"><p class="muted">加载中…</p></div></div>';
    },
    ziwei: function (sec) {                                 // the Purple Star (紫微斗数) chart
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
        '<div class="bz zw" data-zw lang="zh-Hans">' + baziForm() + '<div class="zw-out"><p class="muted">加载中…</p></div></div>';
    },
    xingjie: function (sec) { return xingjie(sec); },      // what the stars and palaces mean
    ganzhi: function (sec) { return ganzhiRef(sec); },     // stems, branches and the sixty-day cycle
    theorems: function (sec) {                              // a spreadsheet of results, loaded from a JSON file
      var f = safeUrl(sec.file);
      if (!f) return "";
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
        '<div class="xl" data-xl data-src="' + esc(f) + '">' +
        '<div class="xl-tools"><input class="xl-search" type="search" placeholder="Search this sheet" aria-label="Search this sheet">' +
        '<select class="xl-kind" aria-label="Show"><option value="">All rows</option></select>' +
        '<select class="xl-readf" aria-label="Read status"><option value="">Read and not read</option><option value="1">Read</option><option value="0">Not read</option></select>' +
        '<span class="xl-count" aria-live="polite"></span>' +
        '<button type="button" class="xl-btn xl-read-all">Mark all read</button>' +
        '<button type="button" class="xl-btn xl-open-all">Open all proofs</button>' +
        '<button type="button" class="xl-btn xl-view" aria-pressed="false">Vertical view</button>' +
        '<button type="button" class="xl-btn xl-full" aria-pressed="false">Full screen</button></div>' +
        '<div class="xl-fbar"><span class="xl-fx">fx</span><span class="xl-sel"></span><span class="xl-hx">' + ZHUN + "</span></div>" +
        '<div class="xl-grid" tabindex="0"><table class="xl-table"><colgroup><col class="xl-c0"><col class="xl-c1"><col class="xl-c2"><col class="xl-c3"></colgroup>' +
        '<thead><tr class="xl-letters"><th class="xl-corner"></th><th>A</th><th>B</th><th>C</th></tr>' +
        '<tr class="xl-head"><th class="xl-rn"></th><th>Theorem / Definition</th><th>Statement</th><th>Proof</th></tr></thead>' +
        '<tbody><tr><td class="xl-rn"></td><td colspan="3" class="xl-empty">Loading…</td></tr></tbody></table></div>' +
        '<div class="xl-tabs" role="tablist" aria-label="Sheets"></div></div>';
    },
    experience: function (sec) { return entries(sec.items, "role", "organization"); },
    education: function (sec) { return entries(sec.items, "degree", "institution"); },
    projects: function (sec) {
      var l = items(sec.items);
      if (!l.length) return "";
      return '<ol class="numbered">' + l.map(function (p) {
        var links = [];
        if (safeUrl(p.url)) links.push(a("Website", p.url));
        if (safeUrl(p.repo)) links.push(a("Code", p.repo));
        var meta = list(p.tags).map(esc).join(" · ");
        return '<li><div class="item-title">' + a(esc(p.name), p.url || p.repo) + "</div>" +
          (p.description ? "<p>" + inline(p.description) + "</p>" : "") +
          (meta || links.length ? '<div class="entry-meta">' + [meta].concat(links).filter(Boolean).join(" · ") + "</div>" : "") +
          chart(p.chart, p.chartLabel) + "</li>";
      }).join("") + "</ol>";
    },
    publications: function (sec, site) {
      var l = items(sec.items), me = esc((site.profile || {}).name || "");
      if (!l.length) return "";
      return '<ol class="numbered">' + l.map(function (p) {
        var authors = esc(p.authors);
        if (me) authors = authors.split(me).join("<strong>" + me + "</strong>");
        var venue = [esc(p.venue), esc(p.year)].filter(Boolean).join(", ");
        var links = [["PDF", p.pdf], ["Code", p.code]].filter(function (x) { return safeUrl(x[1]); }).map(function (x) { return a(x[0], x[1]); });
        return '<li><div class="item-title">' + a(esc(p.title), p.url || p.pdf) + "</div>" +
          (authors ? "<div>" + authors + "</div>" : "") + (venue ? '<div class="entry-meta"><em>' + venue + "</em></div>" : "") +
          (links.length ? '<div class="entry-meta">' + links.join(" · ") + "</div>" : "") + "</li>";
      }).join("") + "</ol>";
    },
    skills: function (sec) {
      var l = items(sec.groups);
      if (!l.length) return "";
      return "<ul>" + l.map(function (g) { return "<li><strong>" + esc(g.name) + ":</strong> " + list(g.list).map(esc).join(", ") + "</li>"; }).join("") + "</ul>";
    },
    puzzles: function (sec) {
      var l = items(sec.items).filter(function (p) { return p.question; });
      if (!l.length) return "";
      return (sec.intro ? "<p>" + inline(sec.intro) + "</p>" : "") + l.map(function (p) {
        return '<div class="puzzle"><div class="prose">' + md(p.question) + "</div>" +
          (p.answer ? '<button class="reveal-btn" type="button" aria-expanded="false">Show answer</button>' +
            '<div class="puzzle-a prose" hidden>' + md(p.answer) + "</div>" : "") + "</div>";
      }).join("");
    },
    flashcards: function (sec) {
      var l = items(sec.items).filter(function (c) { return c.front && c.back; });
      if (!l.length) return "";
      var decks = [];
      l.forEach(function (c) { if (c.course && decks.indexOf(c.course) < 0) decks.push(c.course); });
      function rich(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"); }
      return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") + '<div class="fc" data-fc>' +
        '<div class="fc-decks" role="group" aria-label="Choose a deck">' + ["All"].concat(decks).map(function (d, i) {
          var n = d === "All" ? l.length : l.filter(function (c) { return c.course === d; }).length;
          return '<button type="button" class="fc-deck' + (i ? "" : " on") + '" data-deck="' + esc(d) + '" aria-pressed="' + !i + '">' + esc(d) + ' <span class="fc-n">' + n + "</span></button>";
        }).join("") + "</div>" +
        '<div class="fc-stage">' + l.map(function (c, i) {
          return '<div class="fc-card" data-course="' + esc(c.course || "") + '" tabindex="0" role="button" aria-expanded="false"' + (i ? " hidden" : "") + ">" +
            '<div class="fc-course">' + esc(c.course || "") + "</div>" +
            '<div class="fc-front">' + rich(c.front) + "</div>" +
            '<div class="fc-back" hidden>' + rich(c.back) +
            (c.kind === "definition" ? '<div class="fc-tag">Definition</div>' : "") +
            (c.proof ? '<div class="fc-proof"><div class="fc-proof-h">Proof</div>' + String(c.proof).split(/\n+/).map(function (para) {
              return "<p>" + rich(para) + "</p>";
            }).join("") + "</div>" : "") + "</div>" +
            '<div class="fc-hint">Tap to reveal</div></div>';
        }).join("") + "</div>" +
        '<div class="fc-nav"><button type="button" class="fc-btn" data-go="-1" aria-label="Previous card">← Prev</button>' +
        '<span class="fc-pos" aria-live="polite"></span>' +
        '<button type="button" class="fc-btn" data-go="1" aria-label="Next card">Next →</button>' +
        '<button type="button" class="fc-btn" data-shuffle>Shuffle</button></div></div>';
    },
    questions: function (sec) {                            // a "work in progress" badge until questions are written
      return '<div class="wip">' + WIP_LOGO + '<div class="wip-text">' +
        (sec.text ? '<div class="prose">' + md(sec.text) + "</div>" : "") + "</div></div>";
    },
    contact: function (sec, site) {
      var email = (site.profile || {}).email;
      var h = sec.text ? '<div class="prose">' + md(sec.text) + "</div>" : "";
      if (email) h += '<p>Email: <a href="mailto:' + esc(email) + '">' + esc(email) + "</a></p>";
      return h;
    }
  };

  /* ---------- pages ---------- */
  function pagesOf(site) {
    var ps = items(site.pages).filter(function (p) { return p.title; });
    if (!ps.length) ps = [{ title: "About", sections: (Array.isArray(site.sectionOrder) ? site.sectionOrder : DEFAULT_ORDER).join(",") }];
    var seen = {};
    return ps.map(function (p, i) {
      var s = i === 0 ? "" : slug(p.slug || p.title);   // an optional "slug" keeps links readable for non-Latin titles
      while (seen[s]) s += "-2";
      seen[s] = true;
      return { title: p.title, intro: p.intro, slug: s, keys: list(p.sections), group: p.group || "", url: safeUrl(p.url) };   // a "url" makes it a plain menu link
    });
  }
  function currentSlug() { var m = location.hash.match(/^#\/([\w-]*)/); return m ? m[1] : ""; }

  function sectionsFor(page, site, isHome) {
    var out = [];
    page.keys.forEach(function (key) {
      if (key === "custom") {
        items(site.customSections).forEach(function (cs, i) {
          if (cs.show === false || !cs.text && !cs.title) return;
          out.push('<section id="x-' + slug(cs.title || "custom-" + i) + '" data-custom><h2>' + esc(cs.title) + '</h2><div class="prose">' + md(cs.text) + "</div></section>");
        });
        return;
      }
      if (isHome && key === "about") return;                // the home page draws About itself
      var sec = site[key], fn = RENDER[key];
      if (!sec || !fn || sec.show === false) return;
      var inner = fn(sec, site);
      if (!inner) return;
      var h = "<h2>" + esc(sec.title || key) + "</h2>";
      if (sec.collapse) {                                   // folded by default: a click opens it
        out.push('<section id="' + key + '"><details class="fold"><summary>' + h +
          '<span class="fold-hint">' + esc(sec.collapse) + "</span></summary>" + inner + "</details></section>");
      } else {
        out.push('<section id="' + key + '">' + h + inner + "</section>");
      }
    });
    return out.join("");
  }

  document.addEventListener("click", function (e) {
    Array.prototype.forEach.call(document.querySelectorAll(".nav-group[open]"), function (g) { if (!g.contains(e.target)) g.open = false; });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") Array.prototype.forEach.call(document.querySelectorAll(".nav-group[open]"), function (g) {
      if (g.contains(document.activeElement)) g.querySelector("summary").focus();
      g.open = false;
    });
  });

  /* top menu: pages with a "group" sit in a drop-down named after it */
  function navLinks(pages, page) {
    function link(x) { return x.url ? a(esc(x.title), x.url) : '<a href="#/' + x.slug + '"' + (x === page ? ' class="active" aria-current="page"' : "") + ">" + esc(x.title) + "</a>"; }
    var out = [], groups = {};
    pages.forEach(function (x) {
      if (!x.group) return out.push(link(x));
      if (!groups[x.group]) { groups[x.group] = []; out.push({ g: x.group }); }
      groups[x.group].push(x);
    });
    return out.map(function (o) {
      if (typeof o === "string") return o;
      var l = groups[o.g], on = l.indexOf(page) > -1;
      return '<details class="nav-group"><summary' + (on ? ' class="active"' : "") + ">" + esc(o.g) + '<span class="nav-caret" aria-hidden="true"></span></summary>' +
        '<div class="nav-menu">' + l.map(link).join("") + "</div></details>";
    }).join("");
  }

  function home(page, site) {
    var p = site.profile || {}, ab = site.about || {};
    var av = safeUrl(p.avatar, true), banner = safeUrl(p.banner, true);
    var showAbout = page.keys.indexOf("about") > -1 && ab.show !== false;
    var social = items(site.links).filter(function (l) { return safeUrl(l.url); }).map(function (l) {
      var ic = !l.icon || l.icon === "auto" ? guessIcon(l.url) : l.icon;
      return a(icon(ic), l.url, "social").replace("<a ", '<a title="' + esc(l.label || "") + '" aria-label="' + esc(l.label || l.url) + '" ');
    });
    if (safeUrl(p.cvUrl)) social.unshift(a('<span class="cv-glyph" aria-hidden="true">CV</span>', p.cvUrl, "social").replace("<a ", '<a title="CV" aria-label="CV" '));
    return '<h1 class="page-title">' + esc(p.name) + "</h1>" +
      (p.headline ? '<p class="desc">' + inline(p.headline) + "</p>" : "") +
      '<div class="banner">' + (banner ? '<img src="' + esc(banner) + '" alt="">' : '<canvas aria-hidden="true"></canvas>') + "</div>" +
      motto(p.motto) +
      '<div class="intro clearfix" id="about">' +
        (av ? '<img class="profile-pic" src="' + esc(av) + '" alt="' + esc(p.name) + '">' : "") +
        (showAbout && ab.text ? '<div class="prose">' + md(ab.text) + "</div>" : "") +
        (showAbout && safeUrl(p.cvUrl) ? "<p>My " + a("CV", p.cvUrl) + ".</p>" : "") +
        (showAbout && p.email ? '<p>Email: <a href="mailto:' + esc(p.email) + '">' + esc(p.email) + "</a></p>" : "") +
        (showAbout && ab.more ? '<div class="prose">' + md(ab.more) + "</div>" : "") +
      "</div>" +
      sectionsFor(page, site, true) +
      (social.length ? '<div class="social-row">' + social.join("") + "</div>" : "") +
      homeProjects(site.homeProjects);
  }
  function homeProjects(hp) {                               // projects on the home page: a panel on the right, or a list under the links on narrow windows
    var list = hp && hp.show !== false ? items(hp.items).filter(function (x) { return x.name; }) : [];
    if (!list.length) return "";
    return '<section class="hp" aria-label="' + esc(hp.title || "Projects") + '"><h2 class="hp-title">' + esc(hp.title || "Projects") + '</h2><ul class="hp-list">' +
      list.map(function (x) {
        var u = safeUrl(x.url), end = x.blueEnd || "", split = end && x.name.slice(-end.length) === end;   // blueEnd: the last letters of the name, in light blue
        var name = split ? esc(x.name.slice(0, -end.length)) + '<span class="hp-blue">' + esc(end) + "</span>" : esc(x.name);
        return '<li><span class="hp-name">' + (u ? a(name, u) : name) + (safeUrl(x.download) ? a("Download", x.download, "hp-get") : "") + "</span>" + (x.sanskrit ? '<span class="hp-sub hp-sa" lang="sa">' + esc(x.sanskrit) + "</span>" : "") + (x.text ? '<span class="hp-sub">' + inline(x.text) + "</span>" : "") + "</li>";
      }).join("") + "</ul></section>";
  }

  /* ---------- theme ---------- */
  function storedTheme() { if (isPreview) return null; try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; } }
  function applyTheme(pref) {
    var t = storedTheme() || pref || "auto";
    if (t === "light" || t === "dark") root.setAttribute("data-theme", t); else root.removeAttribute("data-theme");
  }
  function effectiveTheme() {
    return root.getAttribute("data-theme") || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }
  function themeIcon() { return icon(effectiveTheme() === "dark" ? "sun" : "moon"); }

  /* ---------- banner: gold random-walk price paths over moving water ---------- */
  var stopBanner = null;
  /* home page fits the window without scrolling: shrink the banner, then tighten the text */
  var fitBound = false;
  function fitHome() {
    var banner = document.querySelector(".banner");
    if (!banner || !root.classList.contains("home")) return;
    banner.style.height = "";
    root.classList.remove("home-tight", "home-tighter", "home-no-banner", "home-clock-min", "home-hp-compact", "home-hx-compact");
    var base = banner.offsetHeight, min = Math.min(base, 72);
    var main = document.querySelector("main");
    main.style.flex = "none";                              // measure the content, not the panel stretched to the window
    var foot = document.querySelector(".footer");
    function over() { return Math.ceil(foot.getBoundingClientRect().bottom + window.scrollY - window.innerHeight); }
    var o = over();
    if (o > 0 && base - o < min) { root.classList.add("home-tight"); o = over(); }
    if (o > 0 && base - o < min) { root.classList.add("home-tighter"); o = over(); min = Math.min(base, 24); }
    if (o > 0) { banner.style.height = Math.max(min, base - o) + "px"; o = over(); }
    if (o > 0) { root.classList.add("home-hp-compact"); o = over(); }  // projects by name only
    if (o > 0) { banner.style.height = Math.max(min, banner.offsetHeight - o) + "px"; o = over(); }
    if (o > 0) { root.classList.add("home-no-banner"); o = over(); }   // the smallest phones drop the banner
    if (o > 0) { root.classList.add("home-clock-min"); o = over(); }   // fold the clock into one line in place of the footer text
    if (o > 0) root.classList.add("home-hx-compact");     // and drop the English lines under the hexagrams
    else if ((o = over()) < 0) banner.style.height = Math.min(base * 1.5, banner.offsetHeight - o) + "px";   // a compact layout can leave room: give it to the banner
    main.style.flex = "";
    var hp = main.querySelector(".hp"), clk = document.querySelector(".clk");
    root.classList.remove("hp-side-tight", "hp-side-short");
    if (hp && getComputedStyle(hp).position === "absolute") {   // the side panel: tighten it, then show names only, if it would reach the clock
      var limit = clk && clk.offsetHeight ? clk.getBoundingClientRect().top : window.innerHeight;
      ["hp-side-tight", "hp-side-short"].forEach(function (c) {
        if (hp.getBoundingClientRect().bottom + window.scrollY > limit - 8) root.classList.add(c);
      });
    }
    if (!fitBound) {
      fitBound = true;
      window.addEventListener("resize", fitHome);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitHome(); window.dispatchEvent(new Event("resize")); });
    }
  }

  function startBanner(canvas) {
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, paths = [], raf = null, visible = true, io = null;
    function gauss() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
    function makePath(i) {
      var n = 150, pts = [], y = H * (0.35 + Math.random() * 0.45), vol = H * 0.022;
      for (var k = 0; k < n; k++) { pts.push(y); y += gauss() * vol; y = Math.max(H * 0.1, Math.min(H * 0.95, y)); }
      return { pts: pts, t: 0, speed: 0.3 + Math.random() * 0.4, alpha: 0.25 + 0.12 * (i % 3), fade: 1 };
    }
    function size() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paths = [];
      for (var k = 0; k < 6; k++) { var p = makePath(k); p.t = reduced || isPreview ? p.pts.length - 1 : Math.random() * p.pts.length * 0.8; paths.push(p); }
    }
    var t0 = Date.now();
    function draw(step) {
      var time = (Date.now() - t0) / 1000;
      var g = ctx.createLinearGradient(0, 0, 0, H);           // deep water
      g.addColorStop(0, "#0a2236"); g.addColorStop(0.5, "#0d3d52"); g.addColorStop(1, "#11606b");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      var sun = ctx.createRadialGradient(W * 0.78, H * 0.18, 0, W * 0.78, H * 0.18, H * 0.9);   // gold light from above
      sun.addColorStop(0, "rgba(241,210,122,0.35)"); sun.addColorStop(1, "rgba(241,210,122,0)");
      ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
      for (var w = 0; w < 4; w++) {                         // layered swells
        var base = H * (0.42 + w * 0.15), amp = 4 + w * 2.5, len = 160 + w * 70, sp = 0.35 + w * 0.18;
        ctx.beginPath(); ctx.moveTo(0, H);
        for (var x = 0; x <= W; x += 8) {
          ctx.lineTo(x, base + Math.sin(x / len * 6.2832 + time * sp + w) * amp + Math.sin(x / (len * 0.37) - time * sp * 1.6) * amp * 0.35);
        }
        ctx.lineTo(W, H); ctx.closePath();
        ctx.fillStyle = "rgba(95,179,192," + (0.07 + w * 0.035) + ")"; ctx.fill();
      }
      for (var s = 0; s < 46; s++) {                        // glints on the surface
        var sx = (s * 97.3 + time * (6 + s % 4)) % W, sy = H * 0.35 + ((s * 53.1) % (H * 0.6));
        var tw = 0.5 + 0.5 * Math.sin(time * 2.2 + s * 1.7);
        ctx.fillStyle = "rgba(241,210,122," + (0.08 + 0.32 * tw) + ")"; ctx.fillRect(sx, sy, 2 + (s % 3), 1);
      }
      for (var k = 0; k < paths.length; k++) {
        var p = paths[k], n = p.pts.length, upto = Math.min(n - 1, Math.floor(p.t)), dx = W / (n - 1);
        ctx.globalAlpha = (p.alpha + 0.2) * p.fade; ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 1.6;
        ctx.shadowColor = "rgba(241,210,122,0.6)"; ctx.shadowBlur = 6; ctx.beginPath();
        for (var i = 0; i <= upto; i++) { if (i) ctx.lineTo(i * dx, p.pts[i]); else ctx.moveTo(0, p.pts[0]); }
        ctx.stroke(); ctx.shadowBlur = 0;
        if (upto < n - 1) { ctx.globalAlpha = 0.95; ctx.fillStyle = "#fff4cf"; ctx.beginPath(); ctx.arc(upto * dx, p.pts[upto], 2.6, 0, 6.2832); ctx.fill(); }
        ctx.globalAlpha = 1;
        if (step) {
          if (p.t < n - 1) p.t += p.speed;
          else { p.fade -= 0.008; if (p.fade <= 0) paths[k] = makePath(k); }
        }
      }
    }
    size();
    if (reduced || isPreview) draw(false);
    else {
      var loop = function () { if (visible && !document.hidden) draw(true); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      if ("IntersectionObserver" in window) { io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }); io.observe(canvas); }
    }
    var onResize = function () { size(); if (reduced || isPreview) draw(false); };
    window.addEventListener("resize", onResize);
    stopBanner = function () { if (raf) cancelAnimationFrame(raf); if (io) io.disconnect(); window.removeEventListener("resize", onResize); };
  }

  /* ---------- Tripos notes: fetched when a course is opened, maths typeset with KaTeX ---------- */
  var KATEX = "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/";
  var katexReady = null;
  function loadScript(src) {
    return new Promise(function (ok, fail) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  }
  function katex() {
    if (!katexReady) {
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = KATEX + "katex.min.css"; document.head.appendChild(css);
      katexReady = loadScript(KATEX + "katex.min.js").then(function () { return loadScript(KATEX + "contrib/auto-render.min.js"); });
    }
    return katexReady;
  }
  function typeset(el) {
    return katex().then(function () {
      window.renderMathInElement(el, { throwOnError: false, delimiters: [
        { left: "$$", right: "$$", display: true }, { left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }],
        macros: { "\\R": "\\mathbb{R}", "\\Z": "\\mathbb{Z}", "\\N": "\\mathbb{N}", "\\Q": "\\mathbb{Q}", "\\C": "\\mathbb{C}" } });
    });
  }
  function loadNotes(d) {
    var slots = d.classList.contains("note-slot") ? [d] : d.querySelectorAll(".note-slot");
    Array.prototype.forEach.call(slots, function (slot) {
      if (slot.getAttribute("data-done")) return;
      slot.setAttribute("data-done", "1");
      var src = slot.getAttribute("data-src");
      var done = src ? fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (html) { slot.innerHTML = html; }, function () {
          slot.innerHTML = '<p class="muted">Could not load these notes. <a href="' + esc(src) + '">Open them directly</a>.</p>';
          throw new Error("notes");
        }) : Promise.resolve();
      done.then(function () { return typeset(slot); }).catch(function () {});   // without KaTeX the notes still show, as plain TeX
    });
  }

  /* ---------- theorems spreadsheet: one tab per course, proofs open in column C ---------- */
  function sheet(box) {
    var grid = box.querySelector(".xl-grid"), table = box.querySelector(".xl-table"), tabs = box.querySelector(".xl-tabs");
    var search = box.querySelector(".xl-search"), kindSel = box.querySelector(".xl-kind"), count = box.querySelector(".xl-count");
    var selView = box.querySelector(".xl-sel"), fullBtn = box.querySelector(".xl-full");
    var allBtn = box.querySelector(".xl-open-all"), viewBtn = box.querySelector(".xl-view");
    var narrow = window.matchMedia ? matchMedia("(max-width: 640px)") : null;   // phones always get the vertical view
    function viewPref() { try { return localStorage.getItem("xl-view"); } catch (e) { return null; } }
    function applyView() {
      var v = !!(narrow && narrow.matches) || viewPref() === "vertical";
      box.classList.toggle("vertical", v);
      viewBtn.setAttribute("aria-pressed", String(v));
      viewBtn.textContent = v ? "Table view" : "Vertical view";
    }
    applyView();
    if (narrow) { if (narrow.addEventListener) narrow.addEventListener("change", applyView); else if (narrow.addListener) narrow.addListener(applyView); }
    var data = null, cur = 0, bodies = [], texts = [];
    var readAllBtn = box.querySelector(".xl-read-all");
    var readSel = box.querySelector(".xl-readf"), READ_KEY = "xl-read", read = {};   // rows marked as read, kept in this browser
    try { read = JSON.parse(localStorage.getItem(READ_KEY) || "{}") || {}; } catch (e) { read = {}; }
    function rkey(i, r) { return data.sheets[i].name + "|" + r.kind + " " + r.num + "|" + r.name; }
    function isRead(i, k) { return !!read[rkey(i, data.sheets[i].rows[k])]; }
    function readBtn(on) { return '<button type="button" class="xl-rd' + (on ? " on" : "") + '" aria-pressed="' + on + '">' + (on ? "Read" : "Not read") + "</button>"; }
    function saveRead() { try { localStorage.setItem(READ_KEY, JSON.stringify(read)); } catch (e) {} }
    function setRead(tr, on, batch) {
      var k = Number(tr.getAttribute("data-k")), key = rkey(cur, data.sheets[cur].rows[k]);
      if (on) read[key] = 1; else delete read[key];
      if (!batch) saveRead();
      tr.classList.toggle("is-read", on);
      tr.querySelector(".xl-rd").outerHTML = readBtn(on);
    }
    function plain(h) { return unesc(String(h || "").replace(/<figure[\s\S]*?<\/figure>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\\[a-zA-Z]+/g, " ").replace(/[\\{}$^_]/g, " ").toLowerCase(); }
    function label(r) {
      return '<span class="xl-k xl-k-' + esc(r.kind.toLowerCase()) + '">' + esc(r.kind + " " + r.num) + "</span>" +
        (r.name ? '<span class="xl-nm">' + esc(r.name) + "</span>" : "");
    }
    function build(i) {
      if (bodies[i]) return bodies[i];
      var tb = document.createElement("tbody");
      tb.innerHTML = data.sheets[i].rows.map(function (r, k) {
        var on = isRead(i, k);
        return '<tr data-k="' + k + '"' + (on ? ' class="is-read"' : "") + '><th class="xl-rn" scope="row">' + (k + 1) + "</th>" +
          '<td class="xl-a">' + label(r) + readBtn(on) + "</td>" +
          '<td class="xl-b">' + r.s + "</td>" +
          '<td class="xl-c">' + (r.p ? '<button type="button" class="xl-pf" aria-expanded="false">Show proof</button><div class="xl-proof" hidden></div>'
            : '<span class="xl-none">—</span>') + "</td></tr>";
      }).join("") + '<tr class="xl-nomatch" hidden><th class="xl-rn"></th><td colspan="3" class="xl-empty">No rows match.</td></tr>';
      texts[i] = data.sheets[i].rows.map(function (r) { return plain(r.kind + " " + r.num + " " + r.name + " " + r.s + " " + r.p); });
      bodies[i] = tb;
      typeset(tb).catch(function () {});
      return tb;
    }
    function q() { return search.value.trim().toLowerCase().split(/\s+/).filter(Boolean); }
    function hits(i) {
      var words = q(), kind = kindSel.value, rs = readSel.value, rows = data.sheets[i].rows;
      return rows.map(function (r, k) {
        if (kind && r.kind !== kind) return false;
        if (rs && String(+isRead(i, k)) !== rs) return false;
        if (!texts[i]) texts[i] = rows.map(function (r) { return plain(r.kind + " " + r.num + " " + r.name + " " + r.s + " " + r.p); });
        return words.every(function (w) { return texts[i][k].indexOf(w) > -1; });
      });
    }
    function filter() {
      var tb = bodies[cur], h = hits(cur), n = 0;
      Array.prototype.forEach.call(tb.querySelectorAll("tr[data-k]"), function (tr) {
        var ok = h[Number(tr.getAttribute("data-k"))];
        tr.hidden = !ok; if (ok) n++;
      });
      tb.querySelector(".xl-nomatch").hidden = n > 0;
      var total = data.sheets[cur].rows.length, nr = 0;
      for (var k = 0; k < total; k++) if (isRead(cur, k)) nr++;
      count.textContent = (n === total ? total + " rows" : n + " of " + total + " rows") + " · " + nr + " read";
      var vis = 0, visRead = 0;                              // the button acts on the rows on screen
      Array.prototype.forEach.call(tb.querySelectorAll("tr[data-k]"), function (tr) { if (!tr.hidden) { vis++; if (tr.classList.contains("is-read")) visRead++; } });
      readAllBtn.disabled = !vis;
      readAllBtn.textContent = vis && visRead === vis ? "Mark all unread" : "Mark all read";
      var filtering = q().length || kindSel.value || readSel.value;
      Array.prototype.forEach.call(tabs.children, function (t, i) {
        var m = filtering ? hits(i).filter(Boolean).length : data.sheets[i].rows.length;
        t.querySelector(".xl-tn").textContent = m;
      });
    }
    function show(i) {
      cur = i;
      var old = table.querySelector("tbody"), tb = build(i);
      if (old !== tb) table.replaceChild(tb, old);
      Array.prototype.forEach.call(tabs.children, function (t, j) { t.classList.toggle("on", j === i); t.setAttribute("aria-selected", String(j === i)); });
      grid.scrollTop = 0; grid.scrollLeft = 0;
      select(null);
      filter();
      syncAll();
    }
    function select(tr) {
      Array.prototype.forEach.call(table.querySelectorAll("tr.sel"), function (x) { x.classList.remove("sel"); });
      if (!tr) { selView.textContent = "Theorem / Definition"; return; }
      tr.classList.add("sel");
      var r = data.sheets[cur].rows[Number(tr.getAttribute("data-k"))];
      selView.innerHTML = label(r);
      typeset(selView).catch(function () {});
    }
    function proof(tr, open) {
      var btn = tr.querySelector(".xl-pf");
      if (!btn) return;
      var div = btn.nextElementSibling;
      if (open && !div.getAttribute("data-done")) {
        div.setAttribute("data-done", "1");
        div.innerHTML = data.sheets[cur].rows[Number(tr.getAttribute("data-k"))].p;
        typeset(div).catch(function () {});
      }
      div.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Hide proof" : "Show proof";
      tr.classList.toggle("open", open);
    }
    function syncAll() {
      var btns = bodies[cur].querySelectorAll(".xl-pf"), openN = bodies[cur].querySelectorAll('.xl-pf[aria-expanded="true"]').length;
      allBtn.textContent = btns.length && openN === btns.length ? "Close all proofs" : "Open all proofs";
      allBtn.disabled = !btns.length;
    }
    function full(on) {
      box.classList.toggle("full", on);
      document.documentElement.classList.toggle("xl-lock", on);
      fullBtn.setAttribute("aria-pressed", String(on));
      fullBtn.textContent = on ? "Exit full screen" : "Full screen";
    }
    box.addEventListener("click", function (e) {
      var t = e.target;
      var tab = t.closest(".xl-tab");
      if (tab) {
        show(Number(tab.getAttribute("data-i")));
        var top = grid.getBoundingClientRect().top - tabs.getBoundingClientRect().bottom;   // on phones the page scrolls: go back to the first row
        if (top < 0) window.scrollBy(0, top);
        return;
      }
      if (!data) return;
      var rd = t.closest(".xl-rd");
      if (rd) { var rtr = rd.closest("tr"); setRead(rtr, rd.getAttribute("aria-pressed") !== "true"); return filter(); }
      if (t === readAllBtn) {
        var mark = readAllBtn.textContent === "Mark all read";
        Array.prototype.forEach.call(bodies[cur].querySelectorAll("tr[data-k]"), function (tr) { if (!tr.hidden) setRead(tr, mark, true); });
        saveRead();
        return filter();
      }
      var pf = t.closest(".xl-pf");
      if (pf) { var tr = pf.closest("tr"); proof(tr, pf.getAttribute("aria-expanded") !== "true"); select(tr); return syncAll(); }
      if (t === allBtn) {
        var open = allBtn.textContent.indexOf("Open") === 0;
        Array.prototype.forEach.call(bodies[cur].querySelectorAll("tr[data-k]"), function (tr) { if (!tr.hidden || !open) proof(tr, open); });
        return syncAll();
      }
      if (t === fullBtn) return full(!box.classList.contains("full"));
      if (t === viewBtn) {
        try { localStorage.setItem("xl-view", box.classList.contains("vertical") ? "table" : "vertical"); } catch (e) {}
        return applyView();
      }
      var row = t.closest("tbody tr[data-k]");
      if (row && !t.closest("a")) select(row);
    });
    box.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && box.classList.contains("full")) full(false);
    });
    search.addEventListener("input", function () { if (data) filter(); });
    kindSel.addEventListener("change", function () { if (data) filter(); });
    readSel.addEventListener("change", function () { if (data) filter(); });
    fetch(box.getAttribute("data-src")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      data = d;
      var kinds = [];
      d.sheets.forEach(function (s) { s.rows.forEach(function (r) { if (kinds.indexOf(r.kind) < 0) kinds.push(r.kind); }); });
      var order = ["Definition", "Axiom", "Theorem", "Proposition", "Lemma", "Corollary"];
      kinds.sort(function (x, y) { return (order.indexOf(x) + 99) % 99 - (order.indexOf(y) + 99) % 99; });
      kindSel.innerHTML = '<option value="">All rows</option>' + kinds.map(function (k) {
        return '<option value="' + esc(k) + '">' + esc(k === "Theorem" ? "Theorems" : k + "s") + "</option>";
      }).join("");
      tabs.innerHTML = d.sheets.map(function (s, i) {
        return '<button type="button" role="tab" class="xl-tab" data-i="' + i + '">' + esc(s.name) + ' <span class="xl-tn">' + s.rows.length + "</span></button>";
      }).join("");
      show(0);
    }).catch(function () {
      table.querySelector(".xl-empty").innerHTML = 'Could not load the sheet. <a href="' + esc(box.getAttribute("data-src")) + '">Open the data directly</a>.';
    });
  }

  /* ---------- I Ching: 64 hexagrams in King Wen order; a dialog shows the judgement and six lines ---------- */
  var TRIGRAM = { "乾": ["☰", "天"], "兑": ["☱", "泽"], "离": ["☲", "火"], "震": ["☳", "雷"], "巽": ["☴", "风"], "坎": ["☵", "水"], "艮": ["☶", "山"], "坤": ["☷", "地"] };
  function iching(box) {
    var grid = box.querySelector(".ic-grid"), dlg = box.querySelector(".ic-dlg"), data = null, cur = 0;
    function tri(n) { var t = TRIGRAM[n] || ["", ""]; return '<span class="ic-trigram"><span class="ic-tri">' + t[0] + "</span>" + esc(n) + "（" + esc(t[1]) + "）</span>"; }
    function line(bit) {                                   // one line of a hexagram
      return '<svg class="ic-line" viewBox="0 0 272 24" aria-hidden="true">' + (bit === "1" ? '<rect width="272" height="24" rx="4"/>'
        : '<rect width="118" height="24" rx="4"/><rect x="154" width="118" height="24" rx="4"/>') + "</svg>";
    }
    function open(i) {
      cur = (i + data.length) % data.length;
      var h = data[cur];
      var rows = h.yao.map(function (y, k) {
        return '<li class="ic-yao' + (h.lines[k] === "1" ? " yang" : " yin") + '">' + line(h.lines[k]) +
          '<span class="ic-lab">' + esc(y.label) + '</span><span class="ic-txt">' + esc(y.text) + "</span></li>";
      }).reverse().join("");                               // the top line is read last but drawn first
      dlg.innerHTML = '<div class="ic-dhead"><div class="ic-big">' + hexSvg(h.lines, h.name) + "</div>" +
        '<div><div class="ic-no">第 ' + h.n + ' 卦</div><h3 class="ic-name">' + esc(h.name) + "</h3>" +
        '<div class="ic-tris"><span class="ic-trigram">上卦 ' + tri(h.upper) + '</span> <span class="ic-trigram">下卦 ' + tri(h.lower) + "</span></div></div>" +
        '<button type="button" class="ic-x" aria-label="Close">×</button></div>' +
        '<p class="ic-judg"><span class="ic-lab">卦辞</span>' + esc(h.judgement) + "</p>" +
        '<h4 class="ic-h">六爻</h4><ol class="ic-yaos">' + rows + "</ol>" +
        (h.extra ? '<p class="ic-extra"><span class="ic-lab">' + esc(h.extra.label) + "</span>" + esc(h.extra.text) + "</p>" : "") +
        '<div class="ic-nav"><button type="button" class="xl-btn ic-prev">‹ ' + esc(data[(cur + 63) % 64].name) + "</button>" +
        '<button type="button" class="xl-btn ic-next">' + esc(data[(cur + 1) % 64].name) + " ›</button></div>";
      if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
      dlg.scrollTop = 0;
      dlg.focus({ preventScroll: true });
    }
    function close() { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); }
    grid.addEventListener("click", function (e) {
      var c = e.target.closest(".ic-card");
      if (c) open(Number(c.getAttribute("data-i")));
    });
    dlg.addEventListener("click", function (e) {
      var t = e.target;
      if (t === dlg || t.closest(".ic-x")) return close();   // a click on the backdrop lands on the dialog itself
      if (t.closest(".ic-prev")) return open(cur - 1);
      if (t.closest(".ic-next")) return open(cur + 1);
    });
    document.addEventListener("keydown", function (e) {     // the buttons are redrawn, so focus can leave the dialog
      if (!dlg.open || !document.body.contains(dlg)) return;
      if (e.key === "ArrowLeft") open(cur - 1);
      else if (e.key === "ArrowRight") open(cur + 1);
    });
    fetch(box.getAttribute("data-src")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      data = d;
      grid.innerHTML = d.map(function (h, i) {
        return '<button type="button" class="ic-card" data-i="' + i + '" aria-label="第' + h.n + "卦 " + esc(h.name) + '">' +
          hexSvg(h.lines, h.name) + '<span class="ic-cn">' + h.n + '</span><span class="ic-cname">' + esc(h.name) + "</span></button>";
      }).join("");
    }).catch(function () {
      grid.innerHTML = '<p class="muted">Could not load the hexagrams. <a href="' + esc(box.getAttribute("data-src")) + '">Open the data directly</a>.</p>';
    });
  }

  /* ---------- Chinese calendar: lunar-javascript (MIT, loaded on demand) and the 干支 tables ---------- */
  var LUNAR_SRC = "assets/vendor/lunar.min.js?v=1", lunarWait = null;
  function lunarReady(cb) {
    if (window.Solar && window.Lunar) { cb(); return; }
    if (!lunarWait) {
      lunarWait = [];
      var sc = document.createElement("script");
      sc.src = LUNAR_SRC; sc.async = true;
      sc.onload = function () {
        var q = lunarWait || []; lunarWait = null;
        q.forEach(function (f) { try { f(); } catch (e) { if (window.console) console.error(e); } });
      };
      sc.onerror = function () { lunarWait = null; };
      document.head.appendChild(sc);
    }
    lunarWait.push(cb);
  }

  var GAN = "甲乙丙丁戊己庚辛壬癸", ZHI = "子丑寅卯辰巳午未申酉戌亥", ANIMAL = "鼠牛虎兔龙蛇马羊猴鸡狗猪";
  var WX = "木火土金水", WX_CSS = ["wood", "fire", "earth", "metal", "water"];
  var ZHI_WX = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  var HIDE = ["癸", "己癸辛", "甲丙戊", "乙", "戊乙癸", "丙庚戊", "丁己", "己丁乙", "庚壬戊", "辛", "戊辛丁", "壬甲"];
  var NAYIN = "海中金炉中火大林木路旁土剑锋金山头火涧下水城头土白蜡金杨柳木泉中水屋上土霹雳火松柏木长流水沙中金山下火平地木壁上土金箔金覆灯火天河水大驿土钗钏金桑柘木大溪水沙中土天上火石榴木大海水";
  var STAGES = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];
  var STAGE0 = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];          // the branch where each stem is 长生
  var MZ = "寅卯辰巳午未申酉戌亥子丑";                    // branches in month order
  function wxOf(c) { var i = GAN.indexOf(c); return i >= 0 ? i >> 1 : (i = ZHI.indexOf(c)) >= 0 ? ZHI_WX[i] : c ? WX.indexOf(c) : -1; }
  function wxSpan(c) { var w = wxOf(c); return w < 0 ? esc(c) : '<span class="wx-' + WX_CSS[w] + '">' + c + "</span>"; }
  function gzSpan(gz) { return gz ? wxSpan(gz.charAt(0)) + wxSpan(gz.charAt(1)) : "—"; }
  function tenGod(day, g) {
    var a = GAN.indexOf(day), b = GAN.indexOf(g), d = ((b >> 1) - (a >> 1) + 5) % 5;
    return [["比肩", "劫财"], ["食神", "伤官"], ["偏财", "正财"], ["七杀", "正官"], ["偏印", "正印"]][d][a % 2 === b % 2 ? 0 : 1];
  }
  function jiazi(gz) {
    var g = GAN.indexOf(gz.charAt(0)), z = ZHI.indexOf(gz.charAt(1));
    for (var k = 0; k < 6; k++) if ((g + 10 * k) % 12 === z) return g + 10 * k;
    return -1;
  }
  function gzAt(n) { return GAN.charAt(n % 10) + ZHI.charAt(n % 12); }
  function nayin(gz) { var n = jiazi(gz); return n < 0 ? "" : NAYIN.substr((n >> 1) * 3, 3); }
  function stage(g, z) {
    var a = GAN.indexOf(g), i = ZHI.indexOf(z), s = a % 2 ? STAGE0[a] - i : i - STAGE0[a];
    return STAGES[(s % 12 + 12) % 12];
  }
  function kongWang(gz) { var n = jiazi(gz), s = (n - n % 10) % 12; return ZHI.charAt((s + 10) % 12) + ZHI.charAt((s + 11) % 12); }
  function gongGan(yGan, o) { var g = (GAN.indexOf(yGan) + 1) * 2 + o; while (g > 10) g -= 10; return GAN.charAt(g - 1); }
  function mingGong(y, m, t) { var o = MZ.indexOf(m.charAt(1)) + MZ.indexOf(t.charAt(1)) + 2; o = (o >= 14 ? 26 : 14) - o; return gongGan(y.charAt(0), o) + MZ.charAt(o - 1); }
  function shenGong(y, m, t) { var o = MZ.indexOf(m.charAt(1)) + 1 + ZHI.indexOf(t.charAt(1)) + 1; if (o > 12) o -= 12; return gongGan(y.charAt(0), o) + MZ.charAt(o - 1); }
  function taiYuan(m) { return GAN.charAt((GAN.indexOf(m.charAt(0)) + 1) % 10) + ZHI.charAt((ZHI.indexOf(m.charAt(1)) + 3) % 12); }
  function taiXi(d) { return "己庚辛壬癸甲乙丙丁戊".charAt(GAN.indexOf(d.charAt(0))) + "丑子亥戌酉申未午巳辰卯寅".charAt(ZHI.indexOf(d.charAt(1))); }

  /* Branch and stem relations among the pillars: 合, 冲, 刑, 害, 破, 三合, 三会 */
  var HE6_WX = { "子丑": "土", "寅亥": "木", "卯戌": "火", "辰酉": "金", "巳申": "水", "午未": "土" };
  var PO = ["子酉", "卯午", "丑辰", "未戌", "寅亥", "巳申"];
  function relations(ps) {                                  // ps: [{name, gz}]
    var out = [], i, j;
    function pair(a, b) { var x = ZHI.indexOf(a), y = ZHI.indexOf(b); return x < y ? a + b : b + a; }
    for (i = 0; i < ps.length; i++) for (j = i + 1; j < ps.length; j++) {
      var who = ps[i].name + ps[j].name, g1 = ps[i].gz.charAt(0), g2 = ps[j].gz.charAt(0), z1 = ps[i].gz.charAt(1), z2 = ps[j].gz.charAt(1);
      var a = GAN.indexOf(g1), b = GAN.indexOf(g2);
      if (Math.abs(a - b) === 5) out.push(who + " " + g1 + g2 + "合" + "土金水木火".charAt(Math.min(a, b)));
      if (Math.abs(a - b) === 6 && (a >> 1) !== 2 && (b >> 1) !== 2) out.push(who + " " + g1 + g2 + "冲");
      var x = ZHI.indexOf(z1), y = ZHI.indexOf(z2), p = pair(z1, z2);
      if ((x + y) % 12 === 1) out.push(who + " " + p + "六合" + (HE6_WX[p] || ""));
      if (Math.abs(x - y) === 6) out.push(who + " " + p + "冲");
      if ((x + y) % 12 === 7) out.push(who + " " + p + "害");
      if (PO.indexOf(p) >= 0) out.push(who + " " + p + "破");
      if (p === "子卯") out.push(who + " " + p + "相刑");
      if (x === y && "辰午酉亥".indexOf(z1) >= 0) out.push(who + " " + z1 + z2 + "自刑");
      if (x !== y && "寅巳申".indexOf(z1) >= 0 && "寅巳申".indexOf(z2) >= 0) out.push(who + " " + p + "相刑");
      if (x !== y && "丑戌未".indexOf(z1) >= 0 && "丑戌未".indexOf(z2) >= 0) out.push(who + " " + p + "相刑");
    }
    var zs = ps.map(function (q) { return q.gz.charAt(1); }).join("");
    [["申子辰", "水"], ["亥卯未", "木"], ["寅午戌", "火"], ["巳酉丑", "金"]].forEach(function (t) {
      var n = t[0].split("").filter(function (c) { return zs.indexOf(c) >= 0; }).length;
      if (n === 3) out.push(t[0] + "三合" + t[1] + "局");
      else if (n === 2 && zs.indexOf(t[0].charAt(1)) >= 0) out.push(t[0].split("").filter(function (c) { return zs.indexOf(c) >= 0; }).join("") + "半合" + t[1]);
    });
    [["亥子丑", "水"], ["寅卯辰", "木"], ["巳午未", "火"], ["申酉戌", "金"]].forEach(function (t) {
      if (t[0].split("").every(function (c) { return zs.indexOf(c) >= 0; })) out.push(t[0] + "三会" + t[1] + "方");
    });
    return out;
  }

  /* Instants and wall-clock times. The library reads its input as Beijing time, so the year and month
     pillars (fixed by the solar terms, which are instants) come from the Beijing time of the instant,
     and the day and hour pillars from the local (or true solar) clock time. */
  function wall(ms) { var d = new Date(ms); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() }; }
  function solarOf(w) { return Solar.fromYmdHms(w.y, w.m, w.d, w.h, w.mi, w.s || 0); }
  function bjMs(sol) { return Date.UTC(sol.getYear(), sol.getMonth() - 1, sol.getDay(), sol.getHour(), sol.getMinute(), sol.getSecond()) - 8 * 36e5; }
  function eqTime(ms) {                                     // equation of time, minutes (true solar minus mean solar)
    var d = new Date(ms), n = (ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1, b = 2 * Math.PI * (n - 81) / 364;
    return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  }
  function pillarsAt(ms, local, sect) {
    var eb = solarOf(wall(ms + 8 * 36e5)).getLunar().getEightChar();
    var ll = solarOf(local).getLunar(), el = ll.getEightChar();
    el.setSect(sect || 1);
    return { y: eb.getYear(), m: eb.getMonth(), d: el.getDay(), t: el.getTime(), eb: eb, lunar: ll, bjLunar: eb.getLunar() };
  }
  function lunarDate(l) { return l.getYearInGanZhi() + "年" + l.getMonthInChinese() + "月" + l.getDayInChinese(); }
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], WDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function termsAround(lunar) {                             // the solar term in force and the next one, as instants
    var p = lunar.getPrevJieQi(false), n = lunar.getNextJieQi(false);
    return { prev: p.getName(), prevMs: bjMs(p.getSolar()), next: n.getName(), nextMs: bjMs(n.getSolar()) };
  }

  /* ---------- clock: every page, bottom right (in the footer on narrow screens), with the solar term in force ---------- */
  var clockTimer = null, clkMinute = "", clkCn = null;
  var lunarFmt = null;
  try { lunarFmt = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", { dateStyle: "full" }); if (!lunarFmt.formatToParts) lunarFmt = null; } catch (e) { lunarFmt = null; }
  function intlLunar(d) {                                   // used until the calendar library has loaded
    if (!lunarFmt) return "";
    var p = {};
    lunarFmt.formatToParts(d).forEach(function (x) { p[x.type] = (p[x.type] || "") + x.value; });
    var yn = p.yearName || "";
    if (!yn || !p.month || !p.day) return "";
    return esc(yn) + "年（" + ANIMAL.charAt(ZHI.indexOf(yn.charAt(1))) + "） " + esc(p.month) + esc(p.day) + " · " + ZHI.charAt(Math.floor(((d.getHours() + 1) % 24) / 2)) + "时";
  }
  function clockCn(d) {                                     // recomputed once a minute
    var key = d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate() + " " + d.getHours() + ":" + d.getMinutes();
    if (key === clkMinute && clkCn) return clkCn;
    var ms = Math.floor(d.getTime() / 6e4) * 6e4, P = pillarsAt(ms, wall(ms - d.getTimezoneOffset() * 6e4), 1), l = P.lunar, t = termsAround(P.bjLunar);
    clkMinute = key;
    clkCn = {
      lunar: esc(l.getYearInGanZhi()) + "年（" + esc(l.getYearShengXiao()) + "） " + esc(l.getMonthInChinese()) + "月" + esc(l.getDayInChinese()) + " · " + esc(l.getTimeZhi()) + "时" +
        ' · <span class="clk-jq">' + esc(t.prev) + "</span>"
    };
    return clkCn;
  }
  function clockHtml(d) {
    var h = '<span class="clk-time">' + two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds()) + "</span>" +
      '<span class="clk-date">' + WDAY[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + " " + d.getFullYear() + "</span>";
    var cn = null;
    if (window.Solar) { try { cn = clockCn(d); } catch (e) { cn = null; } }
    var lun = cn ? cn.lunar : intlLunar(d);
    if (lun) h += '<span class="clk-lunar" lang="zh-Hans">' + lun + "</span>";
    return h;
  }
  function startClock(el) {
    function tick() { if (document.body.contains(el)) el.innerHTML = clockHtml(new Date()); }
    tick();
    if (root.classList.contains("home")) fitHome();
    clockTimer = setInterval(tick, 1000);
    lunarReady(function () { tick(); if (root.classList.contains("home")) fitHome(); });
  }

  /* ---------- 天干地支: reference tables and the sixty-day cycle ---------- */
  var GAN_PY = ["jiǎ", "yǐ", "bǐng", "dīng", "wù", "jǐ", "gēng", "xīn", "rén", "guǐ"];
  var ZHI_PY = ["zǐ", "chǒu", "yín", "mǎo", "chén", "sì", "wǔ", "wèi", "shēn", "yǒu", "xū", "hài"];
  var GAN_DIR = ["东", "东", "南", "南", "中", "中", "西", "西", "北", "北"];
  var ZHI_JIE = ["大雪", "小寒", "立春", "惊蛰", "清明", "立夏", "芒种", "小暑", "立秋", "白露", "寒露", "立冬"];
  var ZHI_MONTH = ["十一", "十二", "正", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  function ganzhiRef(sec) {
    var g = GAN.split("").map(function (c, i) {
      return "<tr><td class=\"gz-c\">" + wxSpan(c) + "</td><td>" + GAN_PY[i] + "</td><td>" + (i % 2 ? "阴" : "阳") + "</td><td>" + wxSpan(WX.charAt(i >> 1)) + 
        "</td><td>" + GAN_DIR[i] + "</td><td>" + c + GAN.charAt((i + 5) % 10) + "合" + "土金水木火".charAt(i % 5) + "</td></tr>";
    }).join("");
    var z = ZHI.split("").map(function (c, i) {
      var h0 = (i * 2 + 23) % 24;
      return "<tr><td class=\"gz-c\">" + wxSpan(c) + "</td><td>" + ZHI_PY[i] + "</td><td>" + ANIMAL.charAt(i) + "</td><td>" + wxSpan(WX.charAt(ZHI_WX[i])) +
        "</td><td>" + two(h0) + "–" + two((h0 + 2) % 24) + "</td><td>" + ZHI_MONTH[i] + "月 · " + ZHI_JIE[i] + "</td><td>" + HIDE[i].split("").map(wxSpan).join(" ") +
        "</td><td>" + c + ZHI.charAt((13 - i) % 12) + "</td><td>" + c + ZHI.charAt((i + 6) % 12) + "</td></tr>";
    }).join("");
    var cyc = "";
    for (var r = 0; r < 6; r++) {
      var start = r * 10;
      cyc += '<div class="gz-xun"><span class="gz-xl">' + gzAt(start) + "旬<small>空" + kongWang(gzAt(start)) + "</small></span>";
      for (var k = start; k < start + 10; k++) {
        var gz = gzAt(k);
        cyc += '<span class="gz-cell" data-gz="' + gz + '" title="' + (k + 1) + " · " + nayin(gz) + '"><b>' + gzSpan(gz) + "</b><small>" + nayin(gz) + "</small></span>";
      }
      cyc += "</div>";
    }
    return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
      '<div class="gz" data-gz lang="zh-Hans">' +
      '<p class="gz-wx"><span>相生 ' + "木火土金水木".split("").map(wxSpan).join(" → ") + "</span><span>相克 " + "木土水火金木".split("").map(wxSpan).join(" → ") + "</span></p>" +
      '<h4 class="hl-h">十天干</h4><div class="gz-scroll"><table class="gz-tab"><thead><tr><th>干</th><th>拼音</th><th>阴阳</th><th>五行</th><th>方位</th><th>五合</th></tr></thead><tbody>' + g + "</tbody></table></div>" +
      '<h4 class="hl-h">十二地支</h4><div class="gz-scroll"><table class="gz-tab"><thead><tr><th>支</th><th>拼音</th><th>生肖</th><th>五行</th><th>时辰</th><th>月 · 节</th><th>藏干</th><th>六合</th><th>六冲</th></tr></thead><tbody>' + z + "</tbody></table></div>" +
      '<h4 class="hl-h">六十甲子 · 纳音</h4><p class="muted gz-now"></p><div class="gz-cycle">' + cyc + "</div></div>";
  }
  function ganzhiNow(box) {                                 // mark the current year, month, day and hour pillars
    lunarReady(function () {
      if (!document.body.contains(box)) return;
      var d = new Date(), ms = d.getTime(), P = pillarsAt(ms, wall(ms - d.getTimezoneOffset() * 6e4), 1);
      var lab = { y: "年", m: "月", d: "日", t: "时" };
      Object.keys(lab).forEach(function (k) {
        var c = box.querySelector('.gz-cell[data-gz="' + P[k] + '"]');
        if (c) { c.classList.add("on"); c.insertAdjacentHTML("beforeend", '<i class="gz-mark">' + lab[k] + "</i>"); }
      });
      box.querySelector(".gz-now").innerHTML = "当前：" + gzSpan(P.y) + "年 " + gzSpan(P.m) + "月 " + gzSpan(P.d) + "日 " + gzSpan(P.t) + "时（已在下表标出）";
    });
  }

  /* ---------- 八字排盘: the Four Pillars of a moment, with 大运 ---------- */
  function baziForm() {
    var offs = [], o;
    for (o = -12 * 60; o <= 14 * 60; o += 30) offs.push(o);
    offs.push(345, 525, 765, -570); offs.sort(function (a, b) { return a - b; });
    function lab(m) { var a = Math.abs(m); return "UTC" + (m < 0 ? "−" : "+") + Math.floor(a / 60) + (a % 60 ? ":" + two(a % 60) : ""); }
    return '<form class="bz-form" autocomplete="off">' +
      '<label>日期<input type="date" name="date" min="1900-01-01" max="2100-12-31" required></label>' +
      '<label>时间<input type="time" name="time" required></label>' +
      '<label class="bz-chk"><input type="checkbox" name="nohour"> 时辰不详</label>' +
      '<label>时区<select name="tz"><option value="auto">本机时区</option>' + offs.map(function (m) { return '<option value="' + m + '">' + lab(m) + (m === 480 ? "（北京时间）" : m === 0 ? "（英国冬令时）" : m === 60 ? "（英国夏令时）" : "") + "</option>"; }).join("") + "</select></label>" +
      '<label>性别<select name="sex"><option value="1">男</option><option value="0">女</option></select></label>' +
      '<label>子时（23–24点）<select name="sect"><option value="1">子时换日</option><option value="2">早晚子时</option></select></label>' +
      '<label>经度（东经为正）<input type="number" name="lon" step="0.01" min="-180" max="180" placeholder="可选，用于真太阳时"></label>' +
      '<div class="bz-btns"><button type="submit" class="bz-go">排盘</button><button type="button" class="bz-now">此刻</button></div></form>';
  }
  function setNowForm(form) {
    var d = new Date();
    form.date.value = d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
    form.time.value = two(d.getHours()) + ":" + two(d.getMinutes());
    form.tz.value = "auto"; form.nohour.checked = false; form.time.disabled = false;
  }
  function readMoment(form) {                               // the form's moment: instant, local (or true solar) clock time and options
    var dm = /^(\d{4})-(\d\d)-(\d\d)$/.exec(form.date.value), tm = /^(\d\d):(\d\d)/.exec(form.time.value || "12:00") || [0, "12", "00"];
    if (!dm || +dm[1] < 1900 || +dm[1] > 2100) return { err: "请输入1900至2100年之间的日期。" };
    var y = +dm[1], mo = +dm[2], da = +dm[3], noHour = form.nohour.checked, h = noHour ? 12 : +tm[1], mi = noHour ? 0 : +tm[2];
    var off = form.tz.value === "auto" ? -new Date(y, mo - 1, da, h, mi).getTimezoneOffset() : Number(form.tz.value);
    var ms = Date.UTC(y, mo - 1, da, h, mi) - off * 6e4, lon = parseFloat(form.lon.value);
    var useSun = !noHour && isFinite(lon) && Math.abs(lon) <= 180, corr = useSun ? lon * 4 - off + eqTime(ms) : 0;
    var local = useSun ? wall(ms + off * 6e4 + corr * 6e4) : { y: y, m: mo, d: da, h: h, mi: mi };
    var a = Math.abs(off), label = y + "-" + two(mo) + "-" + two(da) + (noHour ? "" : " " + two(h) + ":" + two(mi)) + " (UTC" + (off < 0 ? "−" : "+") + Math.floor(a / 60) + (a % 60 ? ":" + two(a % 60) : "") + ")" +
      (useSun ? " · 真太阳时 " + local.y + "-" + two(local.m) + "-" + two(local.d) + " " + two(local.h) + ":" + two(local.mi) + "（" + (corr < 0 ? "−" : "+") + Math.round(Math.abs(corr)) + " min）" : "");
    return { y: y, mo: mo, da: da, h: h, mi: mi, noHour: noHour, off: off, ms: ms, local: local, useSun: useSun, corr: corr, sect: Number(form.sect.value), sex: Number(form.sex.value), label: label };
  }
  function bazi(box) {
    var form = box.querySelector(".bz-form"), out = box.querySelector(".bz-out");
    function calc() {
      var M = readMoment(form);
      if (M.err) { out.innerHTML = '<p class="muted">' + M.err + "</p>"; return; }
      var noHour = M.noHour, ms = M.ms, sect = M.sect, sex = M.sex, local = M.local;
      var P = pillarsAt(ms, local, sect), l = P.lunar, dg = P.d.charAt(0);
      var cols = [{ k: "年柱", gz: P.y }, { k: "月柱", gz: P.m }, { k: "日柱", gz: P.d }].concat(noHour ? [] : [{ k: "时柱", gz: P.t }]);
      function cells(f) { return cols.map(function (c, i) { return "<td>" + f(c, i) + "</td>"; }).join(""); }
      var head = "<tr><th></th>" + cols.map(function (c) { return "<th>" + c.k + "</th>"; }).join("") + "</tr>";
      var table = '<table class="bz-tab">' + "<thead>" + head + "</thead><tbody>" +
        "<tr><th>十神</th>" + cells(function (c, i) { return i === 2 ? (sex ? "元男" : "元女") : tenGod(dg, c.gz.charAt(0)); }) + "</tr>" +
        '<tr class="bz-big"><th>天干</th>' + cells(function (c) { return wxSpan(c.gz.charAt(0)); }) + "</tr>" +
        '<tr class="bz-big"><th>地支</th>' + cells(function (c) { return wxSpan(c.gz.charAt(1)); }) + "</tr>" +
        "<tr><th>藏干</th>" + cells(function (c) {
          return HIDE[ZHI.indexOf(c.gz.charAt(1))].split("").map(function (x) { return '<span class="bz-hide">' + wxSpan(x) + "<small>" + tenGod(dg, x) + "</small></span>"; }).join("");
        }) + "</tr>" +
        "<tr><th>纳音</th>" + cells(function (c) { return nayin(c.gz); }) + "</tr>" +
        "<tr><th>星运</th>" + cells(function (c) { return stage(dg, c.gz.charAt(1)); }) + "</tr>" +
        "<tr><th>自坐</th>" + cells(function (c) { return stage(c.gz.charAt(0), c.gz.charAt(1)); }) + "</tr>" +
        "<tr><th>空亡</th>" + cells(function (c) { return kongWang(c.gz); }) + "</tr>" +
        "</tbody></table>";
      var count = [0, 0, 0, 0, 0];
      cols.forEach(function (c) { count[wxOf(c.gz.charAt(0))]++; count[wxOf(c.gz.charAt(1))]++; });
      var total = cols.length * 2;
      var bars = count.map(function (n, i) {
        return '<div class="bz-bar"><span class="wx-' + WX_CSS[i] + '">' + WX.charAt(i) + '</span><span class="bz-track"><span class="bz-fill bg-' + WX_CSS[i] + '" style="width:' + Math.round(100 * n / total) + '%"></span></span><span>' + n + "</span></div>";
      }).join("");
      var lack = count.map(function (n, i) { return n ? "" : WX.charAt(i); }).join("");
      var ty = taiYuan(P.m), tx = taiXi(P.d);
      var info = '<dl class="bz-info">' +
        "<dt>日主</dt><dd>" + wxSpan(dg) + " " + (GAN.indexOf(dg) % 2 ? "阴" : "阳") + WX.charAt(wxOf(dg)) + "</dd>" +
        "<dt>生肖</dt><dd>" + ANIMAL.charAt(ZHI.indexOf(P.y.charAt(1))) + "（以立春为界）</dd>" +
        "<dt>农历</dt><dd>" + esc(lunarDate(l)) + (noHour ? "" : " " + esc(P.t.charAt(1)) + "时") + "</dd>" +
        "<dt>五行</dt><dd>" + (lack ? "缺" + lack.split("").map(wxSpan).join("") : "五行俱全") + "</dd>" +
        "<dt>胎元</dt><dd>" + gzSpan(ty) + " " + nayin(ty) + "</dd>" +
        "<dt>胎息</dt><dd>" + gzSpan(tx) + " " + nayin(tx) + "</dd>" +
        (noHour ? "" : "<dt>命宫</dt><dd>" + gzSpan(mingGong(P.y, P.m, P.t)) + " " + nayin(mingGong(P.y, P.m, P.t)) + "</dd>" +
          "<dt>身宫</dt><dd>" + gzSpan(shenGong(P.y, P.m, P.t)) + " " + nayin(shenGong(P.y, P.m, P.t)) + "</dd>") +
        "</dl>";
      var t = termsAround(P.bjLunar), days = function (a) { return Math.round(Math.abs(a) / 864e5 * 10) / 10; };
      var rel = relations(cols.map(function (c) { return { name: c.k.charAt(0), gz: c.gz }; }));
      var yun = P.eb.getYun(sex), dy = yun.getDaYun(10), thisYear = new Date().getFullYear(), pick = 0;
      dy.forEach(function (x, i) { if (x.getStartYear() <= thisYear && thisYear <= x.getEndYear()) pick = i; });
      var forward = (GAN.indexOf(P.y.charAt(0)) % 2 === 0) === (sex === 1);
      var ss = yun.getStartSolar();
      var yunHtml = '<p class="bz-note">' + (forward ? "顺排" : "逆排") + " · 出生后" + yun.getStartYear() + "年" + yun.getStartMonth() + "个月" + yun.getStartDay() + "天起运（约" + ss.getYear() + "年" + ss.getMonth() + "月" + ss.getDay() + "日）</p>" +
        '<div class="bz-yun" role="tablist">' + dy.map(function (x, i) {
          var gz = x.getGanZhi();
          return '<button type="button" role="tab" class="bz-dy' + (i === pick ? " on" : "") + '" data-dy="' + i + '" aria-selected="' + (i === pick) + '">' +
            "<small>" + x.getStartAge() + "岁</small><b>" + (gz ? gzSpan(gz) : "童限") + "</b><small>" + (gz ? tenGod(dg, gz.charAt(0)) : "&nbsp;") + "</small><small>" + x.getStartYear() + "</small></button>";
        }).join("") + '</div><div class="bz-ln"></div>';
      out.innerHTML =
        '<p class="bz-note">' + M.label +
          " · " + esc(t.prev) + "后" + days(ms - t.prevMs) + "天，" + esc(t.next) + "前" + days(t.nextMs - ms) + "天</p>" +
        '<div class="bz-pillars">' + cols.map(function (c) { return '<span class="bz-p">' + gzSpan(c.gz) + "</span>"; }).join("") + "</div>" +
        '<div class="gz-scroll">' + table + "</div>" +
        '<div class="bz-grid"><div><h4 class="hl-h">五行</h4>' + bars + "</div><div>" + info + "</div></div>" +
        (rel.length ? '<h4 class="hl-h">合冲刑害</h4><p class="bz-rel">' + rel.map(function (r) { return '<span class="hl-chip">' + esc(r) + "</span>"; }).join("") + "</p>" : "") +
        '<h4 class="hl-h">大运 · 流年</h4>' + yunHtml;
      function liunian(i) {
        var ln = dy[i].getLiuNian();
        out.querySelector(".bz-ln").innerHTML = ln.map(function (x) {
          var gz = x.getGanZhi();
          return '<span class="bz-year' + (x.getYear() === thisYear ? " on" : "") + '"><small>' + x.getYear() + "</small><b>" + gzSpan(gz) + "</b><small>" + tenGod(dg, gz.charAt(0)) + " · " + x.getAge() + "岁</small></span>";
        }).join("");
      }
      out.querySelector(".bz-yun").addEventListener("click", function (e) {
        var b = e.target.closest(".bz-dy");
        if (!b) return;
        Array.prototype.forEach.call(out.querySelectorAll(".bz-dy"), function (x) { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", String(x === b)); });
        liunian(Number(b.getAttribute("data-dy")));
      });
      liunian(pick);
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); if (window.Solar) calc(); });
    box.querySelector(".bz-now").addEventListener("click", function () { setNowForm(form); if (window.Solar) calc(); });
    form.nohour.addEventListener("change", function () { form.time.disabled = form.nohour.checked; });
    setNowForm(form);
    lunarReady(function () { if (document.body.contains(box)) calc(); });
  }

  /* ---------- 紫微斗数: the Purple Star chart ---------- */
  var ZW_PAL = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
  var ZW_MAIN = ["紫微", "天机", "太阳", "武曲", "天同", "廉贞", "天府", "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军"];
  var ZW_BRIGHT = {                                         // 庙旺得利平不陷, by branch from 寅
    "紫微": "旺旺得旺庙庙旺旺得旺平庙", "天机": "得旺利平庙陷得旺利平庙陷", "太阳": "旺庙旺旺旺得得平不陷陷不", "武曲": "得利庙平旺庙得利庙平旺庙",
    "天同": "利平平庙陷不旺平平庙旺不", "廉贞": "庙平利陷平利庙平利陷平利", "天府": "庙得庙得旺庙得旺庙得庙庙", "太阴": "旺陷陷陷不不利旺旺庙庙庙",
    "贪狼": "平利庙陷旺庙平利庙陷旺庙", "巨门": "庙庙陷旺旺不庙庙陷旺旺不", "天相": "庙陷得得庙得庙陷得得庙庙", "天梁": "庙庙庙陷庙旺陷得庙陷庙旺",
    "七杀": "庙旺庙平旺庙庙旺庙平旺庙", "破军": "得陷旺平庙旺得陷旺平庙旺", "文昌": "陷利得庙陷利得庙陷利得庙", "文曲": "平旺得庙陷旺得庙陷旺得庙",
    "火星": "庙利陷得庙利陷得庙利陷得", "铃星": "庙利陷得庙利陷得庙利陷得", "擎羊": "·陷庙·陷庙·陷庙·陷庙", "陀罗": "陷·庙陷·庙陷·庙陷·庙"
  };
  var ZW_HUA = ["廉贞破军武曲太阳", "天机天梁紫微太阴", "天同天机文昌廉贞", "太阴天同天机巨门", "贪狼太阴右弼天机",
    "武曲贪狼天梁文曲", "太阳武曲太阴天同", "巨门太阳文曲文昌", "天梁紫微左辅武曲", "破军巨门太阴贪狼"];
  var ZW_MING_ZHU = "贪狼巨门禄存文曲廉贞武曲破军武曲廉贞文曲禄存巨门", ZW_SHEN_ZHU = "火星天相天梁天同文昌天机火星天相天梁天同文昌天机";
  var ZW_JU = { "水": 2, "木": 3, "金": 4, "土": 5, "火": 6 }, ZW_JU_NAME = ["", "", "水二局", "木三局", "金四局", "土五局", "火六局"];
  function zwChart(yg, yz, m, d, h, male) {                // indices: stem 0–9, branch 0–11 (子 = 0), lunar month 1–12, day 1–30, hour branch
    function at(x) { return ((x % 12) + 12) % 12; }
    var ming = at(2 + m - 1 - h), shen = at(2 + m - 1 + h), s0 = [2, 4, 6, 8, 0][yg % 5];
    var stem = function (b) { return (s0 + at(b - 2)) % 10; };
    var mingGz = GAN.charAt(stem(ming)) + ZHI.charAt(ming), ju = ZW_JU[nayin(mingGz).charAt(2)];
    var x = 0; while ((d + x) % ju) x++;
    var z = at((d + x) / ju - 1 + (x % 2 ? -x : x) + 2), f = at(4 - z);
    var pos = {};
    function put(name, b, kind) { pos[name] = { b: at(b), kind: kind }; }
    [["紫微", 0], ["天机", -1], ["太阳", -3], ["武曲", -4], ["天同", -5], ["廉贞", -8]].forEach(function (s) { put(s[0], z + s[1], "main"); });
    [["天府", 0], ["太阴", 1], ["贪狼", 2], ["巨门", 3], ["天相", 4], ["天梁", 5], ["七杀", 6], ["破军", 10]].forEach(function (s) { put(s[0], f + s[1], "main"); });
    var lu = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0][yg], g4 = yz % 4, kui = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [6, 2], [3, 5], [3, 5]][yg];
    var fire = [2, 3, 1, 9][g4], bell = [10, 10, 3, 10][g4];
    put("左辅", 4 + m - 1, "good"); put("右弼", 10 - (m - 1), "good"); put("文昌", 10 - h, "good"); put("文曲", 4 + h, "good");
    put("天魁", kui[0], "good"); put("天钺", kui[1], "good");
    put("禄存", lu, "lu"); put("天马", [2, 11, 8, 5][g4], "lu");
    put("擎羊", lu + 1, "bad"); put("陀罗", lu - 1, "bad"); put("火星", fire + h, "bad"); put("铃星", bell + h, "bad"); put("地空", 11 - h, "bad"); put("地劫", 11 + h, "bad");
    var g3 = Math.floor(at(yz + 1) / 3);
    put("红鸾", 3 - yz, "adj"); put("天喜", 9 - yz, "adj"); put("天刑", 9 + m - 1, "adj"); put("天姚", 1 + m - 1, "adj");
    put("天哭", 6 - yz, "adj"); put("天虚", 6 + yz, "adj"); put("孤辰", 2 + 3 * g3, "adj"); put("寡宿", 10 + 3 * g3, "adj");
    put("华盖", [4, 1, 10, 7][g4], "adj"); put("咸池", [9, 6, 3, 0][g4], "adj"); put("龙池", 4 + yz, "adj"); put("凤阁", 10 - yz, "adj");
    put("三台", pos["左辅"].b + d - 1, "adj"); put("八座", pos["右弼"].b - (d - 1), "adj"); put("恩光", pos["文昌"].b + d - 2, "adj"); put("天贵", pos["文曲"].b + d - 2, "adj");
    var hua = {}, hs = ZW_HUA[yg];
    for (var k = 0; k < 4; k++) hua[hs.substr(k * 2, 2)] = "禄权科忌".charAt(k);
    var dir = (yg % 2 === 0) === male ? 1 : -1, pal = [];
    for (var b = 0; b < 12; b++) {
      var sp = at((b - ming) * dir) * 10 + ju;
      pal[b] = { b: b, name: ZW_PAL[at(ming - b)], stem: GAN.charAt(stem(b)), stars: [], from: sp, to: sp + 9 };
    }
    Object.keys(pos).forEach(function (n) {
      var p = pos[n], br = ZW_BRIGHT[n];
      pal[p.b].stars.push({ name: n, kind: p.kind, bright: br ? br.charAt(at(p.b - 2)).replace("·", "") : "", hua: hua[n] || "" });
    });
    return { ming: ming, shen: shen, ju: ju, juName: ZW_JU_NAME[ju], pal: pal, hua: hs, mingZhu: ZW_MING_ZHU.substr(ming * 2, 2), shenZhu: ZW_SHEN_ZHU.substr(yz * 2, 2), forward: dir > 0 };
  }

  var ZW_INFO = {
    "紫微": "帝星，北斗主星，属土。主尊贵、领导力与自尊，喜百官朝拱（左右、昌曲、魁钺同会）。",
    "天机": "智慧星，南斗，属木。主聪明机变、善于谋划，好动多思。",
    "太阳": "中天主星，属火。主贵、光明、博爱与付出；日生、庙旺尤佳。",
    "武曲": "财星，北斗，属金。主刚毅果决、理财与执行力。",
    "天同": "福星，南斗，属水。主温和、知足、享受与人缘，先难后易。",
    "廉贞": "囚星、次桃花，北斗，属火。主个性强烈、是非分明，长于公关与政治。",
    "天府": "南斗主星、财库，属土。主稳重保守、包容、善于守成。",
    "太阴": "中天，属水。主富、田宅、母亲与女性，温柔细腻；夜生、庙旺尤佳。",
    "贪狼": "桃花星，北斗，属木（水）。主欲望、多才多艺、交际，亦好神秘之学。",
    "巨门": "暗星，北斗，属水。主口才、是非、疑虑与钻研。",
    "天相": "印星，南斗，属水。主辅佐、公正、服务与衣食。",
    "天梁": "荫星、寿星，南斗，属土。主庇荫、长者风范、逢凶化吉。",
    "七杀": "将星，南斗，属金（火）。主威猛独立、开创冲劲，起伏较大。",
    "破军": "耗星，北斗，属水。主破旧立新、变动冒险，先破后成。",
    "左辅": "助星，属土。主助力与宽厚，平辈、上司相助。",
    "右弼": "助星，属水。主助力与机谋，多暗中贵人。",
    "文昌": "科甲星，属金。主正途功名、学业考试与文书。",
    "文曲": "才艺星，属水。主口才、才艺与异途功名。",
    "天魁": "阳贵人，属火。主明处的贵人与机遇，多为男性、长辈。",
    "天钺": "阴贵人，属火。主暗中的贵人，多为女性。",
    "禄存": "财禄之星，属土。主稳定之财、积蓄与保守。",
    "天马": "驿马星，属火。主奔波迁动、远行；与禄同宫为禄马交驰。",
    "擎羊": "刑星（羊刃），属金。主刚强冲动、竞争与外伤。",
    "陀罗": "忌星，属金。主拖延纠缠、暗中阻碍与固执。",
    "火星": "杀星，属火。主急躁、爆发力与突发之事。",
    "铃星": "杀星，属火。主阴沉隐忍、持久的困扰。",
    "地空": "空亡之星，属火。主空想、理想化、破财与出世之思。",
    "地劫": "劫煞之星，属火。主波折、破耗，行事不循常规。",
    "红鸾": "喜庆之星，主恋爱、婚姻与人缘。",
    "天喜": "喜庆之星，主喜事、添丁与开朗。",
    "天刑": "刑法之星，主自律、法律、医药与孤克。",
    "天姚": "桃花之星，主风流、艺术与人缘。",
    "天哭": "主忧伤悲观。",
    "天虚": "主空虚虚耗、名不副实。",
    "孤辰": "主孤独、不合群（旧说男命忌）。",
    "寡宿": "主孤寡清冷（旧说女命忌）。",
    "华盖": "主孤高，近宗教、艺术与玄学。",
    "咸池": "桃花煞，主情欲与酒色。",
    "龙池": "主才艺、科名与工艺。",
    "凤阁": "主文采、仪表与名声。",
    "三台": "主地位排场、步步高升。",
    "八座": "主地位威仪、受人尊重。",
    "恩光": "主受恩宠、荣誉与提拔。",
    "天贵": "主尊贵，得贵人相助。",
    "化禄": "四化之一。主财禄、顺利、缘分与享受。",
    "化权": "四化之一。主权力、掌控、能力与主动。",
    "化科": "四化之一。主名声、贵人、学问与斯文。",
    "化忌": "四化之一。主执着、阻碍、亏欠与是非。",
    "命宫": "本人的性格、才能与一生的格局。",
    "兄弟": "兄弟姊妹、平辈与合伙人。",
    "夫妻": "配偶、婚姻与感情。",
    "子女": "子女、晚辈与学生。",
    "财帛": "财运，赚钱与理财的方式。",
    "疾厄": "身体与健康。",
    "迁移": "外出、在外的际遇与社会形象。",
    "交友": "朋友、下属与人际关系（又称仆役）。",
    "官禄": "事业、学业与工作表现。",
    "田宅": "家庭、居所与不动产。",
    "福德": "精神生活、心态与福气。",
    "父母": "父母、长辈、上司与文书。",
    "身宫": "后天努力的方向，中年以后的重心；必与命、夫妻、财帛、迁移、官禄、福德之一同宫。"
  };
  var ZW_GROUPS = [
    ["十四主星", ZW_MAIN],
    ["六吉星", ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"]],
    ["禄存与天马", ["禄存", "天马"]],
    ["六煞星", ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]],
    ["杂曜", ["红鸾", "天喜", "天刑", "天姚", "天哭", "天虚", "孤辰", "寡宿", "华盖", "咸池", "龙池", "凤阁", "三台", "八座", "恩光", "天贵"]],
    ["四化", ["化禄", "化权", "化科", "化忌"]],
    ["十二宫", ZW_PAL.concat(["身宫"])]
  ];
  function zwInfo(n) { return esc(ZW_INFO[n] || ""); }
  function xingjie(sec) {                                   // the glossary of stars and palaces
    return (sec.intro ? '<p class="desc">' + inline(sec.intro) + "</p>" : "") +
      ZW_GROUPS.map(function (g) {
        return '<h4 class="hl-h" lang="zh-Hans">' + esc(g[0]) + '</h4><div class="defs zw-defs">' + g[1].map(function (n) {
          return '<details class="def"><summary lang="zh-Hans">' + esc(n) + "</summary><div class=\"def-body\"><p>" + zwInfo(n) + "</p></div></details>";
        }).join("") + "</div>";
      }).join("") +
      '<h4 class="hl-h" lang="zh-Hans">亮度</h4><p class="desc" lang="zh-Hans">庙 · 旺 · 得 · 利 · 平 · 不 · 陷（由强到弱）：星曜在所坐宫位发挥本性的程度。</p>';
  }

  var ZW_CELL = { 5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4], 9: [2, 4], 10: [3, 4], 11: [4, 4], 0: [4, 3], 1: [4, 2], 2: [4, 1], 3: [3, 1], 4: [2, 1] };
  function ziwei(box) {
    var form = box.querySelector(".bz-form"), out = box.querySelector(".zw-out");
    function calc() {
      var M = readMoment(form);
      if (M.err) { out.innerHTML = '<p class="muted">' + M.err + "</p>"; return; }
      if (M.noHour) { out.innerHTML = '<p class="muted">紫微斗数需要出生时辰。</p>'; return; }
      var L = M.local, sol = Solar.fromYmd(L.y, L.m, L.d), lateZi = L.h >= 23 && M.sect === 1;
      if (lateZi) sol = sol.next(1);
      var l = sol.getLunar(), yg = GAN.indexOf(l.getYearGan()), yz = ZHI.indexOf(l.getYearZhi());
      var mo = l.getMonth(), day = l.getDay(), h = Math.floor(((L.h + 1) % 24) / 2), leap = mo < 0;
      if (leap) { mo = -mo; if (day > 15) mo = mo % 12 + 1; }
      var C = zwChart(yg, yz, mo, day, h, M.sex === 1), P = pillarsAt(M.ms, L, M.sect);
      var now = new Date(), age = now.getFullYear() - l.getYear() + 1, curYz = ZHI.indexOf(Solar.fromDate(now).getLunar().getYearZhi());
      var cells = C.pal.map(function (p) {
        var rc = ZW_CELL[p.b], cur = age >= p.from && age <= p.to;
        var mains = p.stars.filter(function (s) { return s.kind === "main"; }), others = p.stars.filter(function (s) { return s.kind !== "main" && s.kind !== "adj"; }), adj = p.stars.filter(function (s) { return s.kind === "adj"; });
        function star(s) {
          return '<span class="zw-s zw-' + s.kind + '">' + esc(s.name) + (s.bright ? "<sub>" + s.bright + "</sub>" : "") + (s.hua ? '<i class="zw-hua zw-h' + "禄权科忌".indexOf(s.hua) + '">' + s.hua + "</i>" : "") + "</span>";
        }
        return '<button type="button" class="zw-p' + (p.b === C.ming ? " zw-ming" : "") + (cur ? " zw-cur" : "") + '" data-b="' + p.b + '" style="grid-row:' + rc[0] + ";grid-column:" + rc[1] + '">' +
          '<span class="zw-mains">' + mains.map(star).join("") + "</span>" +
          '<span class="zw-others">' + others.map(star).join("") + "</span>" +
          '<span class="zw-adjs">' + adj.map(function (s) { return esc(s.name); }).join(" ") + "</span>" +
          '<span class="zw-foot"><span class="zw-name">' + p.name + (p.b === C.shen ? '<i class="zw-tag">身</i>' : "") + (p.b === curYz ? '<i class="zw-tag zw-ln">流年</i>' : "") + "</span>" +
          '<span class="zw-gz">' + p.from + "–" + p.to + " " + wxSpan(p.stem) + wxSpan(ZHI.charAt(p.b)) + "</span></span></button>";
      }).join("");
      var hua = [0, 1, 2, 3].map(function (k) { return C.hua.substr(k * 2, 2) + "化" + "禄权科忌".charAt(k); }).join(" · ");
      var centre = '<div class="zw-centre">' +
        '<p class="zw-title">' + (yg % 2 ? "阴" : "阳") + (M.sex === 1 ? "男" : "女") + " · " + C.juName + "</p>" +
        "<p>" + M.label + "</p>" +
        "<p>农历 " + esc(l.getYearInGanZhi()) + "年" + (leap ? "闰" : "") + esc(l.getMonthInChinese().replace("闰", "")) + "月" + esc(l.getDayInChinese()) + " " + ZHI.charAt(h) + "时" + (lateZi ? "（晚子，作次日）" : "") + "</p>" +
        '<p class="zw-bz">' + gzSpan(P.y) + " " + gzSpan(P.m) + " " + gzSpan(P.d) + " " + gzSpan(P.t) + "</p>" +
        "<p>命主 " + C.mingZhu + " · 身主 " + C.shenZhu + "</p>" +
        "<p>身宫在" + C.pal[C.shen].name + " · 大限" + (C.forward ? "顺行" : "逆行") + "</p>" +
        '<p class="zw-hualine">' + hua + "</p></div>";
      out.innerHTML = '<div class="gz-scroll"><div class="zw-chart">' + cells + centre + '</div></div><div class="zw-detail" aria-live="polite"></div>';
      function detail(b) {
        var p = C.pal[b];
        Array.prototype.forEach.call(out.querySelectorAll(".zw-p"), function (x) { x.classList.toggle("on", Number(x.getAttribute("data-b")) === b); });
        out.querySelector(".zw-detail").innerHTML = '<h4 class="hl-h">' + p.name + "（" + p.stem + ZHI.charAt(p.b) + "宫）· 大限 " + p.from + "–" + p.to + " 岁" + (b === C.shen ? " · 身宫" : "") + "</h4>" +
          '<dl class="zw-dl"><dt>' + p.name + "</dt><dd>" + zwInfo(p.name) + "</dd>" + (b === C.shen ? "<dt>身宫</dt><dd>" + zwInfo("身宫") + "</dd>" : "") +
          (p.stars.filter(function (s) { return s.kind === "main"; }).length ? "" : "<dt>空宫</dt><dd>无主星，借对宫（" + C.pal[(b + 6) % 12].name + "）主星来看。</dd>") +
          p.stars.map(function (s) {
            return "<dt>" + esc(s.name) + (s.bright ? "（" + s.bright + "）" : "") + "</dt><dd>" + zwInfo(s.name) + (s.hua ? "<br><b>化" + s.hua + "</b> " + zwInfo("化" + s.hua) : "") + "</dd>";
          }).join("") + "</dl>";
      }
      out.querySelector(".zw-chart").addEventListener("click", function (e) { var b = e.target.closest(".zw-p"); if (b) detail(Number(b.getAttribute("data-b"))); });
      detail(C.ming);
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); if (window.Solar) calc(); });
    box.querySelector(".bz-now").addEventListener("click", function () { setNowForm(form); if (window.Solar) calc(); });
    form.nohour.addEventListener("change", function () { form.time.disabled = form.nohour.checked; });
    setNowForm(form);
    lunarReady(function () { if (document.body.contains(box)) calc(); });
  }

  /* ---------- flashcards: one card at a time, click to flip ---------- */
  function flashcards(box) {
    var all = Array.prototype.slice.call(box.querySelectorAll(".fc-card"));
    var order = all.slice(), i = 0, pos = box.querySelector(".fc-pos");
    function flip(c, open) {
      c.querySelector(".fc-back").hidden = !open;
      c.querySelector(".fc-hint").hidden = open;
      c.classList.toggle("open", open);
      c.setAttribute("aria-expanded", String(open));
    }
    function show() {
      all.forEach(function (c) { c.hidden = true; flip(c, false); });
      if (!order.length) { pos.textContent = "0 / 0"; return; }
      order[i].hidden = false;
      pos.textContent = (i + 1) + " / " + order.length;
    }
    function deck(name) {
      order = all.filter(function (c) { return name === "All" || c.getAttribute("data-course") === name; });
      i = 0; show();
    }
    box.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("a")) return;
      var d = t.closest(".fc-deck");
      if (d) {
        Array.prototype.forEach.call(box.querySelectorAll(".fc-deck"), function (b) { b.classList.toggle("on", b === d); b.setAttribute("aria-pressed", String(b === d)); });
        return deck(d.getAttribute("data-deck"));
      }
      var g = t.closest("[data-go]");
      if (g) { i = (i + Number(g.getAttribute("data-go")) + order.length) % order.length; return show(); }
      if (t.closest("[data-shuffle]")) {
        for (var k = order.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)), x = order[k]; order[k] = order[j]; order[j] = x; }
        i = 0; return show();
      }
      var c = t.closest(".fc-card");
      if (c) flip(c, !c.classList.contains("open"));
    });
    box.addEventListener("keydown", function (e) {
      if (e.target.closest(".fc-card") && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.target.click(); }
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        i = (i + (e.key === "ArrowRight" ? 1 : -1) + order.length) % order.length; show();
        order[i].focus();
      }
    });
    show();
    typeset(box).catch(function () {});
  }

  /* ---------- page ---------- */
  function setMeta(name, value) {
    var m = document.querySelector('meta[name="' + name + '"]');
    if (!m) { m = document.createElement("meta"); m.setAttribute("name", name); document.head.appendChild(m); }
    m.setAttribute("content", value || "");
  }

  function render(site) {
    if (stopBanner) { stopBanner(); stopBanner = null; }
    if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    lastSite = site;
    if (!site || typeof site !== "object") {
      app.innerHTML = '<div class="wrap empty">Could not load <code>content.js</code>. Check it for typos (it must be valid JSON after <code>window.SITE =</code>).</div>';
      return;
    }
    var s = site.settings || {}, p = site.profile || {};
    var pages = pagesOf(site), cur = currentSlug();
    var page = pages.filter(function (x) { return x.slug === cur && !x.url; })[0] || pages[0];
    var isHome = page === pages[0];
    document.title = isHome ? (s.siteTitle || p.name || "Home") : page.title + " | " + (s.siteTitle || p.name || "");
    setMeta("description", s.description);
    if (s.accentColor) root.style.setProperty("--accent", s.accentColor); else root.style.removeProperty("--accent");
    applyTheme(s.theme);

    app.innerHTML =
      '<header class="topbar"><div class="wrap">' +
        "<span></span>" +                                  // the name only appears on the home page itself
        '<nav class="nav" aria-label="Pages">' + navLinks(pages, page) +
        '<button class="theme-btn" type="button" aria-label="Toggle dark mode" title="Toggle dark mode">' + themeIcon() + "</button></nav>" +
      "</div></header>" +
      '<main class="wrap' + (isHome && homeProjects(site.homeProjects) ? " has-hp" : "") + '">' +
        (page.title === "IA" ? '<div class="hx-panel">' + ZHUN + "</div>" : "") +
        (isHome ? home(page, site)
                : '<h1 class="page-title">' + esc(page.title) + "</h1>" + (page.intro ? '<p class="desc">' + inline(page.intro) + "</p>" : "") + sectionsFor(page, site, false)) +
      "</main>" +
      '<footer class="footer"><div class="wrap">' + inline(s.footerText || "") + "</div>" +
        (s.clock !== false ? '<div class="clk" role="timer" aria-label="Date and time, with the solar term"></div>' : "") +
      "</footer>";
    root.classList.toggle("has-clock", s.clock !== false);

    root.classList.toggle("home", !!isHome);
    if (!isHome) root.classList.remove("home-tight", "home-tighter", "home-no-banner", "home-clock-min", "home-hp-compact", "home-hx-compact", "hp-side-tight", "hp-side-short");
    if (isHome) fitHome();
    var canvas = app.querySelector(".banner canvas");
    if (canvas) startBanner(canvas);
    Array.prototype.forEach.call(app.querySelectorAll(".nav-group"), function (g) {
      g.addEventListener("click", function (e) { if (e.target.closest(".nav-menu a")) g.open = false; });
    });
    var btn = app.querySelector(".theme-btn");
    btn.addEventListener("click", function () {
      var next = effectiveTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      if (!isPreview) { try { localStorage.setItem(THEME_KEY, next); } catch (e) {} }
      btn.innerHTML = themeIcon();
    });
    Array.prototype.forEach.call(app.querySelectorAll("details.note-fold"), function (d) {
      d.addEventListener("toggle", function () { if (d.open) loadNotes(d); });
    });
    Array.prototype.forEach.call(app.querySelectorAll("details.course"), function (d) {
      if (!d.querySelector(".inline-slot")) return;
      d.addEventListener("toggle", function () {
        if (d.open) Array.prototype.forEach.call(d.querySelectorAll(".inline-slot"), loadNotes);
      });
    });
    Array.prototype.forEach.call(app.querySelectorAll(".note-close"), function (b) {
      b.addEventListener("click", function () {
        var d = b.closest("details.note-fold"), sum = d.querySelector("summary");
        d.open = false;
        var top = sum.getBoundingClientRect().top;               // bring the closed note's title back into view
        if (top < 70) window.scrollBy({ top: top - 80, behavior: reduced ? "auto" : "smooth" });
        sum.focus({ preventScroll: true });
      });
    });
    Array.prototype.forEach.call(app.querySelectorAll("[data-fc]"), flashcards);
    document.documentElement.classList.remove("xl-lock");
    Array.prototype.forEach.call(app.querySelectorAll("[data-xl]"), sheet);
    Array.prototype.forEach.call(app.querySelectorAll("[data-ic]"), iching);
    var clk = app.querySelector(".clk");
    if (clk) startClock(clk);
    Array.prototype.forEach.call(app.querySelectorAll("[data-bz]"), bazi);
    Array.prototype.forEach.call(app.querySelectorAll("[data-zw]"), ziwei);
    Array.prototype.forEach.call(app.querySelectorAll("[data-gz]"), function (b) { if (b.classList.contains("gz")) ganzhiNow(b); });
    Array.prototype.forEach.call(app.querySelectorAll(".reveal-btn"), function (b) {
      b.addEventListener("click", function () {
        var ans = b.nextElementSibling, open = ans.hidden;
        ans.hidden = !open;
        b.setAttribute("aria-expanded", String(open));
        b.textContent = open ? "Hide answer" : "Show answer";
      });
    });
  }

  window.addEventListener("hashchange", function () { render(lastSite); window.scrollTo(0, 0); });
  render(window.SITE);

  /* Live preview support for editor.html */
  if (isPreview) {
    window.addEventListener("message", function (e) {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.type === "site-preview") render(e.data.site);
      if (e.data.type === "site-scroll") {
        var id = e.data.id, site = lastSite || {};
        var key = id === "custom" ? "custom" : id;
        var pg = pagesOf(site).filter(function (x) { return x.keys.indexOf(key) > -1; })[0];
        if (pg && pg.slug !== currentSlug()) { history.replaceState(null, "", "#/" + pg.slug); render(site); }
        var target = id === "custom" ? document.querySelector("[data-custom]") : document.getElementById(id);
        if (id === "top" || !target) window.scrollTo({ top: 0, behavior: "smooth" });
        else target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    window.parent.postMessage({ type: "site-ready" }, "*");
  }
})();
