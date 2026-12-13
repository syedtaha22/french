const main = document.getElementById("main");
const LEVELS = ["A1", "A2", "B1"];

const PROMPTS = {
  A1: ["Présente-toi.", "Décris ta chambre.", "Que fais-tu le matin ?", "Qu'est-ce que tu aimes manger ?",
       "Décris ta famille.", "Qu'est-ce qu'il y a sur ton bureau ?"],
  A2: ["Qu'as-tu fait hier ?", "Décris une journée à l'université.", "Qu'est-ce que tu vas faire ce week-end ?",
       "Décris ton ordinateur.", "Raconte un voyage.", "Quand tu étais petit, qu'est-ce que tu aimais faire ?"],
  B1: ["Explique ce qu'est un algorithme.", "Quel projet informatique aimerais-tu créer, et pourquoi ?",
       "Est-ce qu'Internet a changé ta façon d'apprendre ?", "Raconte un bug difficile que tu as corrigé.",
       "Si tu pouvais vivre dans un autre pays, où irais-tu ?", "Que penses-tu de l'intelligence artificielle ?"],
};

/* ------------------------------------------------------------ helpers */

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}
const fr = (tag, text, props = {}) => el(tag, { lang: "fr", textContent: text, ...props });
const button = (text, onclick, style = "btn-outline") =>
  el("button", { type: "button", className: `btn btn-small ${style}`, textContent: text, onclick });
const actions = (...children) => el("div", { className: "actions" }, ...children);
const column = (...children) => el("div", { className: "column" }, ...children.filter(Boolean));
const pageHead = (title, intro) =>
  el("div", { className: "page-head" }, el("h1", { textContent: title }), intro ? el("p", { textContent: intro }) : null);

/** Slides the pill behind the active tab, as on the main site's projects page. */
function placeIndicator(bar) {
  const tab = bar.querySelector(".tab.is-active");
  const indicator = bar.querySelector(".tab-indicator");
  // The first placement jumps into position. Later ones slide.
  const first = !bar.dataset.placed && tab?.offsetWidth > 0;
  if (first) for (const node of [indicator, tab]) node.style.transition = "none";
  indicator.style.left = `${tab ? tab.offsetLeft : 0}px`;
  indicator.style.width = `${tab ? tab.offsetWidth : 0}px`;
  if (first) {
    bar.dataset.placed = "yes";
    requestAnimationFrame(() => requestAnimationFrame(() => {
      indicator.style.transition = tab.style.transition = "";
    }));
  }
}
const resizes = new ResizeObserver((entries) => entries.forEach((e) => placeIndicator(e.target.closest(".tabs"))));

/** A segmented control. `options` maps keys to labels. */
function tabs(options, current, onPick) {
  const bar = el("div", { className: "tabs" }, el("span", { className: "tab-indicator" }));
  const items = Object.entries(options).map(([key, label]) => {
    const tab = el("button", { type: "button", className: "tab", textContent: label });
    tab.onclick = () => { select(key); onPick(key); };
    bar.append(tab);
    return [key, tab];
  });
  const select = (picked) => {
    for (const [key, tab] of items) {
      tab.classList.toggle("is-active", key === picked);
      tab.setAttribute("aria-pressed", key === picked);
    }
    placeIndicator(bar);
  };
  select(current);
  for (const [, tab] of items) resizes.observe(tab);
  return bar;
}

const cache = {};
function load(name) {
  cache[name] ??= fetch(`data/${name}.json`).then((r) => {
    if (!r.ok) {
      delete cache[name];
      throw new Error(`Could not load ${name}`);
    }
    return r.json();
  });
  return cache[name];
}

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(`fr:${key}`);
    localStorage.setItem(`fr:${key}`, value);
  } catch {}
  return null;
}

/** The level tabs. The choice is remembered for every page. */
function levelTabs(onPick) {
  const current = LEVELS.includes(store("level")) ? store("level") : "A1";
  queueMicrotask(() => onPick(current));
  return tabs(Object.fromEntries(LEVELS.map((l) => [l, l])), current, (level) => {
    store("level", level);
    onPick(level);
  });
}
const filters = (...children) => el("div", { className: "filters" }, ...children);

/* ------------------------------------------------------------ writing + grammar check */

async function checkFrench(text) {
  const response = await fetch("https://api.languagetool.org/v2/check", {
    method: "POST",
    body: new URLSearchParams({ language: "fr", text }),
  });
  if (!response.ok) throw new Error("The grammar checker is unavailable. Try again in a minute.");
  return (await response.json()).matches;
}

function report(text, matches) {
  if (!matches.length) return el("p", { className: "good", textContent: "No grammar or spelling issues found." });
  const marked = fr("p", "", { className: "panel checked" });
  let end = 0;
  for (const m of matches) {
    if (m.offset < end) continue;
    marked.append(text.slice(end, m.offset), el("mark", { textContent: text.slice(m.offset, m.offset + m.length) }));
    end = m.offset + m.length;
  }
  marked.append(text.slice(end));
  const notes = matches.map((m) => {
    const wrong = text.slice(m.offset, m.offset + m.length);
    const fixes = m.replacements.slice(0, 3).map((r) => r.value).join(", ");
    return el("div", { className: "panel" },
      el("p", {}, fr("b", wrong), fixes ? " → " : "", fr("span", fixes, { className: "good" })),
      fr("p", m.message, { className: "meta" }));
  });
  return el("div", {}, el("p", { className: "bad", textContent: `${matches.length} to fix` }), marked, ...notes);
}

/** A text box that saves its draft and can be checked. */
function writer(key, placeholder = "Écris ici…") {
  const box = el("textarea", { lang: "fr", placeholder, value: store(key) || "", spellcheck: false });
  box.setAttribute("autocorrect", "off");
  box.oninput = () => store(key, box.value);
  const out = el("div");
  const check = button("Check my French", async () => {
    const text = box.value;
    if (!text.trim()) return;
    check.disabled = true;
    out.replaceChildren(el("p", { className: "meta", textContent: "Checking…" }));
    try {
      out.replaceChildren(report(text, await checkFrench(text)));
    } catch (error) {
      out.replaceChildren(el("p", { className: "bad", textContent: error.message }));
    }
    check.disabled = false;
  }, "btn-fill");
  return el("div", {}, box, actions(check), out);
}

/* ------------------------------------------------------------ pages */

async function readPage(id) {
  const articles = await load("read");
  const article = articles.find((a) => a.id === id);
  if (!article) {
    return [
      pageHead("Read", "Computer science in simple French, shortest first. Select any text to translate it with your phone."),
      el("div", { className: "repo-grid" }, ...articles.map((a) =>
        el("a", { className: "repo-card", href: `#/read/${a.id}` },
          fr("span", a.title, { className: "repo-name" }),
          fr("p", `${a.blocks.find((b) => b.p)?.p.slice(0, 110)}…`, { className: "repo-desc" }),
          el("span", { className: "repo-meta", textContent: `${a.words} words` })))),
    ];
  }
  return [
    el("div", { className: "page-head" }, fr("h1", article.title)),
    column(
      el("article", { lang: "fr" }, ...article.blocks.map((b) => fr(b.h ? "h2" : "p", b.h || b.p))),
      el("p", { className: "meta" },
        el("a", { href: article.source, textContent: "From Vikidia" }), ", CC BY-SA 3.0, shortened."),
      el("h2", { textContent: "Write about it" }),
      el("p", { textContent: "Without copying, say in French what you understood." }),
      writer(`about:${article.id}`)),
  ];
}

async function writePage() {
  const area = el("div");
  let level = "A1";
  let index = 0;
  const show = () => {
    const prompts = PROMPTS[level];
    const i = index % prompts.length;
    area.replaceChildren(
      el("div", { className: "panel" },
        el("p", { className: "eyebrow", textContent: "Topic" }), fr("p", prompts[i]),
        actions(button("Another topic", () => { index++; show(); }))),
      writer(`write:${level}:${i}`));
  };
  return [
    pageHead("Write", "Write as much as you like, then check it."),
    filters(levelTabs((l) => { level = l; index = 0; show(); })),
    column(area),
  ];
}

async function sentencesPage() {
  const all = await load("sentences");
  const area = el("div");
  const MODES = { read: "Read", blank: "Fill the blank", write: "Write it in French" };
  let mode = "read";
  let level = "A1";

  const normal = (s) => s.toLowerCase().replace(/’/g, "'").replace(/[.!?,;:«»"]/g, "").replace(/\s+/g, " ").trim();

  const card = (s) => {
    if (mode === "read") {
      const en = el("p", { className: "meta", textContent: s.en, hidden: true });
      return el("div", { className: "panel" }, fr("p", s.fr), en, actions(button("English", () => { en.hidden = !en.hidden; })));
    }
    const out = el("div");
    if (mode === "blank") {
      const words = [...s.fr.matchAll(/\p{L}{2,}/gu)];
      const word = words[Math.floor(Math.random() * words.length)];
      const input = el("input", { type: "text", className: "field blank", lang: "fr", autocapitalize: "off" });
      input.setAttribute("autocorrect", "off");
      const check = () => {
        const right = normal(input.value) === normal(word[0]);
        out.replaceChildren(el("p", { className: right ? "good" : "bad" }, right ? "Correct: " : "Answer: ", fr("b", word[0])));
      };
      input.onkeydown = (e) => { if (e.key === "Enter") check(); };
      return el("div", { className: "panel" },
        el("p", { lang: "fr" }, s.fr.slice(0, word.index), input, s.fr.slice(word.index + word[0].length)),
        el("p", { className: "meta", textContent: s.en }),
        actions(button("Check", check)), out);
    }
    const input = el("input", { type: "text", className: "field", lang: "fr", placeholder: "En français…" });
    input.setAttribute("autocorrect", "off");
    const check = async () => {
      const text = input.value.trim();
      const same = normal(text) === normal(s.fr);
      const reference = el("p", {}, same ? "Matches: " : "One way to say it: ", fr("b", s.fr));
      out.replaceChildren(reference);
      if (!text || same) return;
      try {
        out.append(report(text, await checkFrench(text)));
      } catch (error) {
        out.append(el("p", { className: "bad", textContent: error.message }));
      }
    };
    input.onkeydown = (e) => { if (e.key === "Enter") check(); };
    return el("div", { className: "panel" }, el("p", { textContent: s.en }), input,
      actions(button("Check", check)), out);
  };

  const show = () => {
    const pool = all.filter((s) => s.level === level);
    const picks = [];
    while (picks.length < Math.min(10, pool.length)) picks.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
    area.replaceChildren(...picks.map(card), actions(button("Ten more", () => { show(); scrollTo(0, 0); }, "btn-fill")));
  };

  return [
    pageHead("Sentences", "Ten at a time: read them, fill the gap, or write the French yourself."),
    filters(levelTabs((l) => { level = l; show(); }), tabs(MODES, mode, (m) => { mode = m; show(); })),
    column(area),
  ];
}

/** Example tables end in a French cell followed by its English. Tag the French. */
function markExamples(body) {
  for (const row of body.querySelectorAll("tr")) {
    const cells = [...row.children].filter((c) => c.textContent.trim());
    if (cells.length < 2 || cells.length > 3 || row.querySelector("table")) continue;
    const french = cells.at(-2);
    if (!/:|\b(the|is|are|of|singular|plural|masculine|feminine)\b/i.test(french.textContent)) french.lang = "fr";
  }
}

async function grammarPage(id) {
  const lessons = await load("grammar");
  const at = lessons.findIndex((l) => l.id === id);
  if (at >= 0) {
    const lesson = lessons[at];
    const next = lessons[at + 1];
    const body = el("div", { className: "lesson", innerHTML: lesson.html });
    markExamples(body);
    return [
      el("div", { className: "page-head" },
        el("p", { className: "eyebrow", textContent: `Grammar · ${lesson.level}` }),
        el("h1", { textContent: lesson.title })),
      column(
      body,
      el("p", { className: "meta" },
        el("a", { href: lesson.source, textContent: "Tex's French Grammar" }), ", University of Texas, CC BY 3.0."),
      el("h2", { textContent: "Use it" }),
      el("p", { textContent: "Write three sentences of your own with this." }),
      writer(`grammar:${lesson.id}`),
      next ? el("p", {}, el("a", { href: `#/grammar/${next.id}`, textContent: `Next: ${next.title} →` })) : null),
    ];
  }
  const grid = el("div", { className: "repo-grid" });
  const picker = levelTabs((level) => grid.replaceChildren(...lessons.filter((l) => l.level === level).map((l, i) =>
    el("a", { className: "repo-card", href: `#/grammar/${l.id}` },
      el("span", { className: "repo-meta", textContent: String(i + 1).padStart(2, "0") }),
      el("span", { className: "repo-name", textContent: l.title })))));
  return [pageHead("Grammar", "In a sensible order, but open whichever you like."), filters(picker), grid];
}

async function wordsPage() {
  const words = await load("words");
  const list = el("ul", { className: "words column" });
  const search = el("input", { type: "search", className: "search-input", placeholder: "Search French or English" });
  let level = "A1";
  const show = () => {
    const q = search.value.trim().toLowerCase();
    const found = words.filter((w) => (q ? w.w.includes(q) || w.en.toLowerCase().includes(q) : w.level === level));
    list.replaceChildren(...found.slice(0, q ? 60 : found.length).map((w) => {
      const article = { m: "un ", f: "une ", "m or f": "un/une " }[w.g] || "";
      return el("li", {}, fr("b", article + w.w), el("span", { textContent: w.en }));
    }));
  };
  search.oninput = show;
  const hide = button("Hide English", () => {
    hide.setAttribute("aria-pressed", list.classList.toggle("hide-en"));
  });
  return [
    pageHead("Words", "The most common first. With English hidden, hold a word to see it."),
    filters(levelTabs((l) => { level = l; show(); }), search, hide),
    list,
  ];
}

async function creditsPage() {
  const sources = [
    ["Grammar", "Tex's French Grammar, University of Texas at Austin (CC BY 3.0)", "https://www.laits.utexas.edu/tex/"],
    ["Reading", "Vikidia (CC BY-SA 3.0)", "https://fr.vikidia.org/"],
    ["Sentences", "Tatoeba (CC BY 2.0 FR)", "https://tatoeba.org/"],
    ["Word frequency", "FrequencyWords by Hermit Dave (CC BY-SA 4.0)", "https://github.com/hermitdave/FrequencyWords"],
    ["Definitions", "Wiktionary via kaikki.org (CC BY-SA)", "https://kaikki.org/"],
    ["Grammar checking", "LanguageTool. Text you check is sent to its server.", "https://languagetool.org/"],
  ];
  return [
    pageHead("Sources"),
    column(...sources.map(([what, name, url]) =>
      el("p", {}, el("strong", { textContent: `${what}: ` }), el("a", { href: url, textContent: name })))),
  ];
}

/* ------------------------------------------------------------ router */

const PAGES = { read: readPage, write: writePage, sentences: sentencesPage, grammar: grammarPage, words: wordsPage, credits: creditsPage };
let visit = 0;

async function route() {
  const [, name = "read", id] = location.hash.split("/");
  const page = PAGES[name] || readPage;
  const mine = ++visit;
  const bar = document.getElementById("sections");
  for (const a of bar.querySelectorAll("a")) {
    const active = a.hash === `#/${PAGES[name] ? name : "read"}`;
    a.classList.toggle("is-active", active);
    a.toggleAttribute("aria-current", active);
  }
  placeIndicator(bar);
  let content;
  try {
    content = await page(id && decodeURIComponent(id));
  } catch (error) {
    content = [el("p", { className: "bad", textContent: error.message })];
  }
  if (mine !== visit) return;
  main.replaceChildren(...content.filter(Boolean));
  scrollTo(0, 0);
}

addEventListener("hashchange", route);
// Tab widths change when the web font arrives, so each tab is watched.
for (const tab of document.querySelectorAll("#sections .tab")) resizes.observe(tab);
route();
