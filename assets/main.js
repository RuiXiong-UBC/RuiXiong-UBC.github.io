/* 页面渲染脚本：一般不需要修改。网站内容请在根目录的 content.js 中编辑。 */
(function () {
  "use strict";

  // 页面从上到下的顺序：按 HR 最先想看的排
  var ORDER = ["experience", "projects", "education", "honors"];
  var SHOWN = 3; // 每段经历直接显示几条要点，其余收进「详情」
  var LANGS = [
    { code: "zh", label: "中", name: "中文", html: "zh-CN" },
    { code: "en", label: "EN", name: "English", html: "en" }
  ];
  var KINDS = {
    cert: { zh: "证书", en: "Certificate" },
    award: { zh: "奖项", en: "Award" },
    scholarship: { zh: "奖学金", en: "Scholarship" }
  };
  var UI = {
    experience: { zh: "经历", en: "Experience" },
    projects: { zh: "项目", en: "Projects" },
    publications: { zh: "出版物", en: "Publications" },
    education: { zh: "教育", en: "Education" },
    honors: { zh: "荣誉", en: "Honors" },
    about: { zh: "关于", en: "About" },
    contact: { zh: "联系方式", en: "Contact" },
    language: { zh: "语言", en: "Language" },
    details: { zh: "详情", en: "Details" },
    photos: { zh: "照片", en: "Photos" },
    resume: { zh: "简历 PDF", en: "Résumé (PDF)" },
    print: { zh: "打印 / 存为 PDF", en: "Print / save as PDF" },
    updated: { zh: "最后更新", en: "Last updated" },
    todo: { zh: "待填写。这部分只在预览和管理模式显示，访客看不到。", en: "To be filled in. Shown only in preview and admin mode, hidden from visitors." },
    todoName: { zh: "项目名称", en: "Project name" },
    todoText: { zh: "一句话：解决什么问题，你做了什么，结果如何。", en: "One line: the problem, what you did, and the result." }
  };

  var SITE = {}, SECTIONS = {};
  var app = document.getElementById("app");
  var local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  // 本地预览时在网址后加 ?visitor，可以看到访客实际看到的样子
  var preview = local && !/[?&]visitor\b/.test(location.search);
  var lang = initialLang();

  function initialLang() {
    var codes = LANGS.map(function (l) { return l.code; });
    var picks = [];
    try { picks.push(new URLSearchParams(location.search).get("lang")); } catch (e) {}
    try { picks.push(localStorage.getItem("site-lang")); } catch (e) {}
    picks.push((window.SITE || {}).defaultLanguage, "zh");
    return picks.filter(function (c) { return codes.indexOf(c) > -1; })[0];
  }

  /* ---------- 小工具 ---------- */
  // 取当前语言的文字；缺少时依次退回 中文 → 英文
  function t(v) {
    if (v == null) return "";
    if (typeof v !== "object") return String(v);
    return String(v[lang] || v.zh || v.en || "");
  }
  function ui(k) { return t(UI[k]); }
  // 中文版的姓名和栏目标题旁配上英文，让版面有长短和节奏；英文版不加
  function alt(v) {
    return lang === "zh" && v && v.en && v.en !== v.zh ? ' <span class="alt" lang="en">' + v.en + "</span>" : "";
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function plain(html) {
    var d = document.createElement("div");
    d.innerHTML = html;
    return d.textContent || "";
  }
  function list(v) { return Array.isArray(v) ? v : v ? [v] : []; }
  function br(s) { return s.replace(/\r?\n/g, "<br>"); }
  function paras(v) { return list(v).map(function (p) { return "<p>" + br(t(p)) + "</p>"; }).join(""); }
  function isAdmin() { return document.documentElement.classList.contains("is-admin"); }
  function edit(path) { return ' data-edit="' + path + '"'; }
  function linkAttrs(url) {
    return 'href="' + esc(url) + '"' + (/^https?:/i.test(url) ? ' target="_blank" rel="noopener"' : "");
  }
  // 日期写法统一成「2026.05 – 2026.09」
  function when(v) { return t(v).replace(/(\d)\s*[-–—]\s*(?=\d)/g, "$1 – ").replace(/（[^（）]{1,8}）/g, '<em class="nb">$&</em>'); }
  // 「小标题：内容」的要点，把小标题加粗，扫一眼就能抓住重点
  function point(b) {
    var s = br(t(b)), m = /^([^：:<]{2,40})(：|: )(.+)$/.exec(s);
    return "<li>" + (m ? "<b>" + m[1] + "</b>" + m[2] + m[3] : s) + "</li>";
  }

  function groupsOf(k) {
    return list((SECTIONS[k] || {}).groups).map(function (g, gi) {
      var base = "sections." + k + ".groups." + gi;
      return {
        title: t(g.title), path: base,
        entries: list(g.items).map(function (it, j) { return { it: it, path: base + ".items." + j }; })
      };
    });
  }
  function entriesOf(k) { return groupsOf(k).reduce(function (all, g) { return all.concat(g.entries); }, []); }
  function byYear(entries) {
    function key(e) {
      var m = /((?:19|20)\d\d)(?:\s*[.\-\/年]\s*(\d{1,2})(?!\d))?/.exec(plain(t(e.it.time)));
      return m ? +m[1] * 100 + (+m[2] || 0) : -1;
    }
    return entries.map(function (e, i) { return { e: e, i: i, k: key(e) }; })
      .sort(function (a, b) { return b.k - a.k || a.i - b.i; }).map(function (x) { return x.e; });
  }
  // 导航和页面上显示哪些部分：没内容的对访客隐藏
  function filled(id) { return entriesOf(id).length > 0 || (id === "projects" && entriesOf("publications").length > 0); }
  function visible() { return ORDER.filter(function (id) { return filled(id) || preview || isAdmin(); }); }

  /* ---------- 片段 ---------- */
  function shots(imgs) {
    imgs = list(imgs).filter(function (im) { return im.src; });
    if (!imgs.length) return "";
    return '<div class="shots">' + imgs.map(function (im) {
      var cap = t(im.caption);
      return '<figure><a href="' + esc(im.src) + '" target="_blank" rel="noopener"><img src="' + esc(im.src) + '" alt="' +
        esc(plain(cap) || ui("photos")) + '" loading="lazy"></a>' + (cap ? "<figcaption>" + cap + "</figcaption>" : "") + "</figure>";
    }).join("") + "</div>";
  }
  // 每行一门课，「|」后面是成绩；以 # 开头的行是小标题
  function courses(it) {
    var rows = (Array.isArray(it.courses) ? it.courses.map(t) : t(it.courses).split("\n"))
      .map(function (s) { return s.trim(); }).filter(Boolean);
    if (!rows.length) return "";
    var out = "", open = false;
    rows.forEach(function (r) {
      var head = /^[#＃]+\s*(.*)$/.exec(r);
      if (head) { out += (open ? "</ul>" : "") + '<h4 class="course-year">' + head[1] + "</h4>"; open = false; return; }
      if (!open) { out += '<ul class="courses">'; open = true; }
      out += "<li>" + r.replace(/\s*\|\s*/, " · ") + "</li>";
    });
    return out + (open ? "</ul>" : "");
  }
  function links(it) {
    var ls = list(it.links).map(function (l) { return "<a " + linkAttrs(l.url || "#") + ">" + t(l.label) + "</a>"; });
    if (it.github) ls.unshift("<a " + linkAttrs(it.github) + ">GitHub</a>");
    return ls.length ? '<div class="links">' + ls.join("") + "</div>" : "";
  }
  function fold(label, body) {
    return body ? "<details><summary>" + label + '</summary><div class="more">' + body + "</div></details>" : "";
  }
  function folds() {
    var s = [].slice.call(arguments).join("");
    return s ? '<div class="folds">' + s + "</div>" : "";
  }
  function titled(it) {
    return it.url ? "<a " + linkAttrs(it.url) + ">" + t(it.title) + "</a>" : t(it.title);
  }
  function logo(it) {
    return it.logo ? '<img class="logo" src="' + esc(it.logo) + '" alt="" loading="lazy">' : "";
  }

  function entryHTML(e) {
    // 项目：第一段是一句话简介，直接显示；经历：段落都收进「详情」
    var it = e.it, pts = list(it.bullets), text = list(it.text), lead = /\.projects\./.test(e.path) ? text.slice(0, 1) : [];
    var rest = pts.slice(SHOWN);
    var more = paras(text.slice(lead.length)) +
      (rest.length ? '<ul class="points">' + rest.map(point).join("") + "</ul>" : "") +
      shots(it.images);
    var place = t(it.location);
    return '<article class="entry"' + edit(e.path) + '><p class="when"><span>' + when(it.time) + "</span>" +
      (place ? "<span>" + place + "</span>" : "") + "</p><div>" +
      "<h3>" + t(it.title) + "</h3>" +
      '<p class="org">' + (it.url && t(it.org) ? "<a " + linkAttrs(it.url) + ">" + t(it.org) + "</a>" : t(it.org)) + "</p>" +
      (lead.length ? '<div class="lead">' + paras(lead) + "</div>" : "") +
      (pts.length ? '<ul class="points">' + pts.slice(0, SHOWN).map(point).join("") + "</ul>" : "") +
      links(it) +
      folds(fold(ui("details"), (it.courses && it.coursesTitle ? '<h4 class="course-year">' + t(it.coursesTitle) + "</h4>" : "") + courses(it) + more)) +
      "</div>" + logo(it) + "</article>";
  }
  function honorHTML(e) {
    var it = e.it;
    return '<article class="entry"' + edit(e.path) + '><p class="when">' + when(it.time) + "</p><div>" +
      "<h3>" + titled(it) + '</h3><p class="org">' + [t(it.org), t(KINDS[it.kind])].filter(Boolean).join(" · ") + "</p>" +
      links(it) + folds(fold(ui("details"), paras(it.text) + shots(it.images))) + "</div>" + logo(it) + "</article>";
  }
  function paperHTML(e) {
    var it = e.it;
    return '<article class="entry"' + edit(e.path) + '><p class="when">' + when(it.time) + "</p><div>" +
      "<h3>" + titled(it) + "</h3>" + (it.authors ? "<p>" + t(it.authors) + "</p>" : "") +
      '<p class="org">' + t(it.venue) + "</p>" + links(it) + folds(fold(ui("details"), paras(it.text) + shots(it.images))) + "</div></article>";
  }
  function projectHTML(e) {
    var it = e.it, imgs = list(it.images), text = list(it.text), cover = (imgs[0] || {}).src || it.logo;
    return '<article class="card"' + edit(e.path) + ">" +
      (cover ? '<img src="' + esc(cover) + '" alt="" loading="lazy">' : "") +
      "<h3>" + titled(it) + '</h3><p class="org">' + [t(it.org), when(it.time)].filter(Boolean).join(" · ") + "</p>" +
      paras(text.slice(0, 1)) + links(it) +
      folds(fold(ui("details"), paras(text.slice(1)) + (list(it.bullets).length ? '<ul class="points">' + list(it.bullets).map(point).join("") + "</ul>" : "") + shots(imgs.slice(1)))) +
      "</article>";
  }

  function groupsHTML(k, item, cls) {
    var gs = groupsOf(k), many = gs.filter(function (g) { return g.entries.length; }).length > 1 || isAdmin();
    return gs.map(function (g) {
      if (!g.entries.length && !isAdmin()) return "";
      return '<section class="group"' + edit(g.path) + ">" +
        (g.title && many ? '<h3 class="group-title">' + g.title + "</h3>" : "") +
        '<div class="' + cls + '">' + g.entries.map(item).join("") + "</div></section>";
    }).join("");
  }
  // 至少两个项目、并且都有封面图时用卡片，否则和「经历」一样横排
  function asCards() {
    var es = entriesOf("projects");
    return es.length > 1 && es.every(function (e) { return list(e.it.images).length || e.it.logo; });
  }
  function part(k, html) { return '<div class="part" data-part="' + k + '">' + html + "</div>"; }

  function bodyHTML(id) {
    if (id === "honors") return part(id, '<div class="rows">' + byYear(entriesOf(id)).map(honorHTML).join("") + "</div>");
    if (id === "projects") {
      var todo = "<div class='todo'><div class='cards'>" + [1, 2, 3].map(function () {
        return '<div class="card"><div class="blank"></div><h3>' + ui("todoName") + "</h3><p>" + ui("todoText") + "</p></div>";
      }).join("") + "</div><p class='todo-note'>" + ui("todo") + "</p></div>";
      var papers = groupsHTML("publications", paperHTML, "rows");
      return (filled(id) ? "" : todo) + part("projects", asCards() ? groupsHTML("projects", projectHTML, "cards") : groupsHTML("projects", entryHTML, "list")) +
        (papers ? part("publications", '<h3 class="group-title">' + ui("publications") + "</h3>" + papers) : "");
    }
    return part(id, groupsHTML(id, entryHTML, "list"));
  }
  function secHTML(id, title, body, path, cls) {
    return '<section class="sec' + (cls || "") + '" id="' + id + '"><header class="sec-head"' + (path ? edit(path) : "") + "><h2>" + title + alt(UI[id]) + "</h2></header><div>" + body + "</div></section>";
  }
  // 部分标题用简短的固定名称，HR 一眼能认出来
  function sectionHTML(id) {
    return secHTML(id, ui(id), bodyHTML(id), "", filled(id) ? "" : " todo-sec");
  }

  function navHTML() {
    var ids = visible().concat("about", "contact");
    return '<header class="nav"><div class="wrap"><a class="brand" href="#home">' + t(SITE.name) + '</a><nav class="nav-links">' +
      ids.map(function (id) { return '<a href="#' + id + '">' + ui(id) + "</a>"; }).join("") +
      '</nav><div class="lang" role="group" aria-label="' + esc(ui("language")) + '">' + LANGS.map(function (l) {
        return '<button type="button" data-lang="' + l.code + '" aria-pressed="' + (l.code === lang) + '" title="' + l.name + '">' + l.label + "</button>";
      }).join("") + "</div></div></header>";
  }

  function heroHTML() {
    var acts = list(SITE.contacts).filter(function (c) { return c.url; }).map(function (c) {
      return "<a " + linkAttrs(c.url) + ">" + (/^mailto:/i.test(c.url) ? t(c.text) : t(c.label)) + "</a>";
    });
    acts.push(SITE.resume ? '<a class="btn" ' + linkAttrs(SITE.resume) + ' target="_blank">' + ui("resume") + "</a>"
      : '<button type="button" class="btn" data-print>' + ui("print") + "</button>");
    return '<div class="wrap"><section class="hero' + (SITE.background ? "" : " no-photo") + '" id="home">' +
      (SITE.background ? '<img class="hero-photo" src="' + esc(SITE.background) + '" alt="">' : "") +
      '<div class="hero-card"' + edit("site") + "><h1>" + t(SITE.name) + alt(SITE.name) + '</h1><div class="hero-text">' +
      (SITE.tagline ? '<p class="hero-tag">' + t(SITE.tagline) + "</p>" : "") +
      '<div class="actions">' + acts.join("") + '</div></div><p class="print-only">' + list(SITE.contacts).map(function (c) {
        return esc(String(c.url || t(c.text)).replace(/^(mailto:|https?:\/\/)/i, ""));
      }).join(" · ") + "</p></div></section>" + factsHTML() + "</div>";
  }
  // 学校、最近一段经历、所在地、语言：都从已有内容里取，不用另外维护
  function factsHTML() {
    var facts = [], edu = entriesOf("education")[0], job = entriesOf("experience")[0];
    if (edu) facts.push([t(edu.it.org), t(edu.it.title), when(edu.it.time)]);
    if (job) facts.push([t(job.it.title), t(job.it.org), when(job.it.time)]);
    list((SITE.about || {}).info).slice(0, 2).forEach(function (i) { facts.push([t(i.label), t(i.value)]); });
    return '<div class="facts">' + facts.map(function (f) {
      return "<div><strong>" + f[0] + "</strong>" + f.slice(1).filter(Boolean).map(function (x) { return "<span>" + x + "</span>"; }).join("") + "</div>";
    }).join("") + "</div>";
  }

  function aboutHTML() {
    var a = SITE.about || {};
    return '<div class="about"' + edit("about") + ">" +
      (a.photo ? '<img class="about-photo" src="' + esc(a.photo) + '" alt="' + esc(plain(t(SITE.name))) + '" loading="lazy">' : "<span></span>") +
      '<div class="about-text">' + paras(a.text) + folds(fold(ui("photos"), shots(a.images))) + "</div></div>";
  }
  function footerHTML() {
    return '<footer class="site-footer" id="contact"><div class="wrap"' + edit("contacts") + "><h2>" + ui("contact") + alt(UI.contact) + '</h2><ul class="contacts">' +
      list(SITE.contacts).map(function (c) {
        return "<li><span>" + t(c.label) + "</span>" + (c.url ? "<a " + linkAttrs(c.url) + ">" + t(c.text) + "</a>" : "<span>" + t(c.text) + "</span>") + "</li>";
      }).join("") + '</ul><p class="foot-note">© ' + new Date().getFullYear() + " " + t(SITE.name) +
      (SITE.lastUpdated ? "<br>" + ui("updated") + " " + t(SITE.lastUpdated) : "") + "</p></div></footer>";
  }

  /* ---------- 渲染与交互 ---------- */
  function render() {
    // 管理模式下内容可能被修改过，每次渲染都重新读取
    SITE = window.SITE || {};
    SECTIONS = SITE.sections || {};
    document.documentElement.lang = LANGS.filter(function (l) { return l.code === lang; })[0].html;
    app.innerHTML = navHTML() + "<main>" + heroHTML() + '<div class="wrap">' + visible().map(sectionHTML).join("") +
      secHTML("about", ui("about"), aboutHTML()) + "</div></main>" + footerHTML();
    var sub = t((SITE.about || {}).subtitle);
    document.title = plain(t(SITE.name)) + (sub ? " · " + plain(sub) : "");
    if (window.SiteAdminHook) window.SiteAdminHook();
    markCurrent();
  }
  window.SiteApp = { render: render, page: "single", order: ORDER, langs: LANGS };

  // 滚动时标出当前所在的栏目；滚到页面底部时标出「联系方式」
  function markCurrent() {
    var nav = document.querySelector(".nav-links"), current = "";
    if (!nav) return;
    var links = [].slice.call(nav.querySelectorAll("a"));
    links.forEach(function (a) {
      var el = document.getElementById(a.hash.slice(1));
      if (el && el.getBoundingClientRect().top < window.innerHeight * 0.3) current = a.hash;
    });
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      // 已经滚到底：如果刚点的栏目就在屏幕上，保持标出它
      var hit = links.filter(function (a) { return a.hash === location.hash; })[0];
      var top = hit ? document.getElementById(hit.hash.slice(1)).getBoundingClientRect().top : -1;
      current = top >= 0 && top < window.innerHeight ? hit.hash : "#contact";
    }
    links.forEach(function (a) {
      var on = a.hash === current;
      if (on === a.hasAttribute("aria-current")) return;
      if (!on) { a.removeAttribute("aria-current"); return; }
      a.setAttribute("aria-current", "true");
      // 手机上导航放不下时，把当前项带进视野
      if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - 20;
    });
  }
  window.addEventListener("scroll", markCurrent, { passive: true });
  window.addEventListener("resize", markCurrent);
  window.addEventListener("hashchange", markCurrent);

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-lang]");
    if (b) {
      lang = b.getAttribute("data-lang");
      try { localStorage.setItem("site-lang", lang); } catch (err) {}
      var y = window.scrollY;
      render();
      window.scrollTo({ top: y, behavior: "instant" });
      return;
    }
    if (e.target.closest("[data-print]")) window.print();
  });

  if (!app) return;
  render();
  // 内容是脚本生成的，浏览器自带的锚点跳转会落空，这里补一次
  if (location.hash.length > 1) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
})();
