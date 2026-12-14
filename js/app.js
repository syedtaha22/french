const main = document.getElementById("main");
const links = document.querySelectorAll(".top-links a");
const PASS = 0.8;

/* ------------------------------------------------------------ helpers */

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const fr = (tag, text, props = {}) => el(tag, { lang: "fr", textContent: text, ...props });
const button = (text, onclick, style = "btn-fill") =>
  el("button", { type: "button", className: `btn ${style}`, textContent: text, onclick });
const link = (text, onclick) => el("button", { type: "button", className: "text-link", textContent: text, onclick });
const eyebrow = (text) => el("p", { className: "eyebrow", textContent: text });
const shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map((pair) => pair[1]);
const canSpeak = "speechSynthesis" in window;
const SPEAKER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
let speaking = null;
function hush() {
  if (canSpeak) speechSynthesis.cancel();
  speaking?.classList.remove("is-speaking");
  speaking = null;
}
/** Reads French aloud with the device's own voice. Tapping it again stops. */
function speaker(...sentences) {
  if (!canSpeak) return "";
  const node = el("button", { type: "button", className: "speak", innerHTML: SPEAKER });
  node.setAttribute("aria-label", "Écouter");
  node.onclick = () => {
    const stop = speaking === node;
    hush();
    if (stop) return;
    speaking = node;
    node.classList.add("is-speaking");
    const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith("fr"));
    // One utterance per sentence: some browsers cut long ones off.
    sentences.forEach((text, i) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "fr-FR";
      if (voice) utterance.voice = voice;
      if (i === sentences.length - 1) utterance.onend = () => { if (speaking === node) hush(); };
      speechSynthesis.speak(utterance);
    });
  };
  return node;
}
/** A list of French lines, each with its English underneath. */
const pairs = (list) =>
  el("ul", { className: "pairs" }, ...list.map(([f, e]) =>
    el("li", { className: "spoken" }, fr("strong", f), el("span", { textContent: e }), speaker(f))));

function doneLessons() {
  try {
    return new Set(JSON.parse(localStorage.getItem("fr:done")) || []);
  } catch {
    return new Set();
  }
}
function setDone(id, done) {
  const set = doneLessons();
  set[done ? "add" : "delete"](id);
  try {
    localStorage.setItem("fr:done", JSON.stringify([...set]));
  } catch {}
}

let course;
async function loadCourse() {
  if (!course) {
    const response = await fetch("data/course.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("The course could not be loaded.");
    course = await response.json();
  }
  return course;
}
const allLessons = () => course.units.flatMap((unit) => unit.lessons);
/** The first lesson not yet done. It and the finished ones are open, the rest are locked. */
const nextLesson = () => {
  const done = doneLessons();
  return allLessons().find((lesson) => !done.has(lesson.id));
};
const isOpen = (lesson) => doneLessons().has(lesson.id) || lesson === nextLesson();

/* ------------------------------------------------------------ language of the interface */

// How far into the course the current screen is. From stage 1 the interface is in French.
let stage = 0;

const TEXT = {
  next: ["Continue", "Continuer"], check: ["Check", "Vérifier"], close: ["✕ Close", "✕ Fermer"],
  start: ["Start", "Commencer"], again: ["Practise again", "Recommencer"], markDone: ["Mark as done", "Marquer comme fait"],
  markUndone: ["Mark as not done", "Marquer comme non fait"], back: ["Back to the course", "Retour au cours"],
  done: ["Lesson done", "Leçon terminée"], notYet: ["Not yet", "Pas encore"], retry: ["Start over", "Recommencer"],
  following: ["Next lesson", "Leçon suivante"], finish: ["Finish", "Terminer"], right: ["Correct", "Correct"],
  wrong: ["Not quite", "Pas tout à fait"], wrote: ["You wrote", "Tu as écrit"], answer: ["Answer", "Réponse"], yours: ["Your answer", "Ta réponse"],
  mistakes: ["Mistakes", "Erreurs"],
  read: ["Read. Tap a sentence for its meaning.", "Lis. Touche une phrase pour le sens."],
  blank: ["Fill in the missing word", "Complète la phrase"], toEnglish: ["Translate into English", "Traduis en anglais"],
  toFrench: ["Translate into French", "Traduis en français"], english: ["In English", "En anglais"],
  capitals: ["Only the capital letters are wrong.", "Attention aux majuscules."],
  punctuation: ["Only the punctuation is wrong.", "Attention à la ponctuation."],
  accents: ["Only the accents are wrong.", "Attention aux accents."],
  pl: ["Put into the plural", "Mets au pluriel"], neg: ["Make it negative", "Mets à la forme négative"],
  rep: ["Answer the question", "Réponds à la question"], pc: ["Put into the passé composé", "Mets au passé composé"],
  imp: ["Put into the imperfect", "Mets à l'imparfait"], fut: ["Put into the future", "Mets au futur"],
  pron: ["Replace with a pronoun", "Remplace avec un pronom"], q: ["Ask it with est-ce que", "Pose la question avec « est-ce que »"],
  stateDone: ["Done", "Fait"], stateNext: ["Next", "À faire"], stateLocked: ["Locked", "Fermé"],
  myWords: ["My words", "Mes mots"], noWords: ["Finish a lesson and its words appear here.", "Finis une leçon et ses mots arrivent ici."],
  practise: ["Practise this word", "Travailler ce mot"], forms: ["Forms", "Formes"], examples: ["Examples", "Exemples"],
  Pronouns: ["Pronouns", "Pronoms"], Verbs: ["Verbs", "Verbes"], Nouns: ["Nouns", "Noms"], Adjectives: ["Adjectives", "Adjectifs"],
  "Other words": ["Other words", "Autres mots"], Pronoun: ["Pronoun", "Pronom"], Verb: ["Verb", "Verbe"], Noun: ["Noun", "Nom"],
  Adjective: ["Adjective", "Adjectif"], Word: ["Word", "Mot"],
  cond: ["Put into the conditional", "Mets au conditionnel"], subj: ["Start with Il faut que", "Commence avec « Il faut que »"],
};
const say = (key) => TEXT[key][stage ? 1 : 0];

/** Text that turns into its English when tapped, in the same place. */
function swap(tag, className, french, english) {
  const node = el(tag, { className: `${className} swap`, textContent: french, lang: "fr", tabIndex: 0 });
  node.onclick = () => {
    const shown = node.lang === "fr";
    node.textContent = shown ? english : french;
    node.lang = shown ? "en" : "fr";
  };
  node.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); node.click(); } };
  return node;
}
/** A task label. In French stages, tapping it shows the English. */
const label = (key) => (stage ? swap("p", "eyebrow", TEXT[key][1], TEXT[key][0]) : eyebrow(TEXT[key][0]));

/* ------------------------------------------------------------ checking answers */

/**
 * Capitals, accents and punctuation all count. Only the things that are not mistakes are
 * evened out: the kind of apostrophe, extra spaces, and the space French puts before ? ! : ;
 */
function exactFrench(text) {
  return text.normalize("NFC").replace(/’/g, "'").replace(/\s+/g, " ").replace(/ ([?!:;])/g, "$1").trim();
}

/** The same for English, also treating a few equally correct wordings as one. */
function exactEnglish(text) {
  const as = (to) => (found) => (found[0] === found[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);
  return text.replace(/’/g, "'")
    .replace(/\b([Ii])'m\b/g, "$1 am")
    .replace(/\bcan't\b/gi, as("cannot")).replace(/\bwon't\b/gi, as("will not")).replace(/\bcan not\b/gi, as("cannot"))
    .replace(/\b(do|does|did|is|are|was|were|have|has|had|would|could|should)n't\b/gi, "$1 not")
    .replace(/\b(i|you|he|she|it|we|they)'ll\b/gi, "$1 will")
    .replace(/\b(i|you|we|they)'ve\b/gi, "$1 have")
    .replace(/\b(you|we|they)'re\b/gi, "$1 are")
    .replace(/\b(he|she|it|that|this|what|who)'s\b/gi, "$1 is")
    .replace(/\b(this|that) is\b/gi, as("it is"))
    .replace(/\b(what|who) is (this|that)\b/gi, "$1 is it")
    .replace(/\bglad\b/gi, as("happy"))
    .replace(/\blittle\b/gi, as("small"))
    .replace(/\b(tall|large)\b/gi, as("big"))
    .replace(/\bhi\b/gi, as("hello"))
    .replace(/\s+/g, " ").trim();
}

// Kept in step with WORD in tools/build_course.py.
const wordPattern = /(aujourd['’]hui|quelqu['’]un|c['’]est|qu['’]est-ce|(?:qu|[cljndmts])['’]|\p{L}+(?:-\p{L}+)*)/giu;
const plain = (word) => word.toLowerCase().replace(/’/g, "'");
/** The words that make up a taught form, as written: "j'" stays "j'". */
const partsOf = (form) => plain(form).split(" ");
/** Words only, lowercased. Used to find which sentences use a word, never to grade. */
const wordsIn = (text) => (text.match(wordPattern) || []).map(plain);

const withoutAccents = (text) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Splits a sentence into words and punctuation marks, remembering the spacing. */
function keyed(text, exact) {
  const source = exact === exactEnglish ? exactEnglish(text) : text.normalize("NFC").trim();
  return [...source.matchAll(/(\s*)([\p{L}\p{N}'’-]+|[^\s\p{L}\p{N}])/gu)]
    .map(([, space, word]) => ({ space, word, key: exact(word) }));
}

/** Marks the words of each sentence that have no partner in the other (longest common subsequence). */
function compare(typed, answer) {
  const [a, b] = [typed, answer];
  const length = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      length[i][j] = a[i].key === b[j].key ? length[i + 1][j + 1] + 1 : Math.max(length[i + 1][j], length[i][j + 1]);
  for (const w of [...a, ...b]) w.wrong = true;
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i].key === b[j].key) a[i++].wrong = b[j++].wrong = false;
    else if (length[i + 1][j] >= length[i][j + 1]) i++;
    else j++;
  }
  return length[0][0];
}

const marked = (words, lang, style) => el("p", { lang }, ...words.flatMap((w) =>
  [w.space, w.wrong ? el("mark", { className: style, textContent: w.word }) : w.word]));

/** The typed sentence with its mistakes highlighted, above the closest accepted answer. */
function correction(value, answers, lang, exact) {
  let best;
  for (const answer of answers) {
    const typed = keyed(value, exact);
    const wanted = keyed(answer, exact);
    const score = compare(typed, wanted) / Math.max(typed.length, wanted.length);
    if (!best || score > best.score) best = { typed, wanted, score };
  }
  return [
    eyebrow(say("wrote")), marked(best.typed, lang, "miss"),
    eyebrow(say("answer")), marked(best.wanted, lang, "fix"),
  ];
}

/** Says so when the only mistake is one that is easy to overlook. */
function slip(value, answers, exact) {
  const kinds = [
    ["capitals", (s) => s.toLowerCase()],
    ["punctuation", (s) => s.replace(/[.,!?;:]/g, "").trim()],
    ["accents", withoutAccents],
  ];
  const found = kinds.find(([, loosen]) => answers.some((a) => loosen(exact(a)) === loosen(exact(value))));
  return found ? el("p", { className: "meta", textContent: say(found[0]) }) : null;
}

/* ------------------------------------------------------------ lesson screens */

/** Turns a lesson into screens. Graded screens are asked again if missed. */
function stepsFor(lesson) {
  const graded = (kind) => shuffle(lesson[kind] || []).map((item) => ({ kind, item, graded: true }));
  return [
    ...(lesson.learn || []).map((card) => ({ kind: "learn", card })),
    ...(lesson.passage ? [{ kind: "passage", text: lesson.passage, words: lesson.words }] : []),
    ...(lesson.text ? [{ kind: "read", text: lesson.text }] : []),
    ...graded("questions").map((step) => ({ ...step, kind: "choose" })),
    ...graded("choose"), ...graded("blank"), ...graded("toEnglish"), ...graded("toFrench"), ...graded("rewrite"),
    ...(lesson.write ? [{ kind: "write", task: lesson.write }] : []),
  ];
}

function answerBox(lang, className) {
  const input = el("input", { type: "text", className, lang, autocapitalize: "off", autocomplete: "off" });
  input.setAttribute("autocorrect", "off");
  input.spellcheck = false;
  return input;
}

/** A question with an input and one button, which checks first and continues afterwards. */
function typedQuestion({ input, check, next, body }) {
  const result = el("div", { className: "result" });
  result.setAttribute("aria-live", "polite");
  const go = el("button", { type: "submit", className: "btn btn-fill", textContent: say("check") });
  let answered = false;
  const form = el("form", { onsubmit: (event) => {
    event.preventDefault();
    if (answered) return next();
    if (!input.value.trim()) return input.focus();
    answered = true;
    input.readOnly = true;
    result.replaceChildren(...check(input.value).filter(Boolean));
    go.textContent = say("next");
  } }, ...body, go, result);
  queueMicrotask(() => input.focus());
  return form;
}

const verdict = (right, french) => el("p", { className: right ? "good" : "bad" },
  say(right ? "right" : "wrong"), french ? speaker(french) : "");

/**
 * A passage as running paragraphs. Tapping a sentence shows its English underneath the
 * paragraph, with the meaning of any new word in it. New words are highlighted.
 */
function story(paragraphs, words = []) {
  const forms = new Map(words.flatMap((w) => w.forms.map((form) => [form.toLowerCase(), w])));
  const highlighted = new Set();
  const note = el("div", { className: "gloss", hidden: true });
  note.setAttribute("aria-live", "polite");
  let shown;
  return el("div", { className: "story" }, ...paragraphs.map((sentences) => {
    const parts = sentences.map(([french, english]) => {
      const found = new Map();
      const content = french.split(wordPattern).map((part) => {
        const word = forms.get(plain(part));
        if (!word) return part;
        found.set(part.toLowerCase(), word);
        if (highlighted.has(word)) return part;
        highlighted.add(word);
        return el("span", { className: "new-word", textContent: part });
      });
      const part = el("span", { className: "part", tabIndex: 0, lang: "fr" }, ...content);
      part.setAttribute("role", "button");
      part.onclick = () => {
        shown?.classList.remove("is-shown");
        shown = shown === part ? null : part;
        shown?.classList.add("is-shown");
        note.hidden = !shown;
        const meanings = [...found].map(([form, w]) => `${form} = ${w.meanings?.[form] ?? w.en}`).join(" · ");
        hush();
        note.replaceChildren(...[el("p", {}, english, speaker(french)),
          meanings ? el("small", { textContent: meanings }) : null].filter(Boolean));
      };
      part.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); part.click(); }
      };
      return part;
    });
    return el("p", {}, ...parts.flatMap((part) => [part, " "]));
  }), note);
}

/** A question and its options. The button keeps its place while hidden, so nothing moves. */
function multipleChoice(item, grade, next) {
  const [answer] = item.options;
  const go = button(say("next"), next);
  go.style.visibility = "hidden";
  const options = shuffle(item.options).map((text) => {
    const option = el("button", { type: "button", className: "option", textContent: text });
    option.onclick = () => {
      grade(text === answer, text);
      for (const other of options) {
        other.disabled = true;
        if (other.textContent === answer) other.classList.add("is-right");
      }
      if (text !== answer) option.classList.add("is-wrong");
      go.style.visibility = "";
      go.focus({ preventScroll: true });
    };
    return option;
  });
  return [el("h2", { textContent: item.q }), el("div", { className: "options" }, ...options), go];
}

const SCREENS = {
  learn: ({ card }, next) => [
    el("h2", { textContent: card.title }),
    card.english ? swap("p", "", card.text, card.english) : el("p", { textContent: card.text }),
    stage >= 2
      ? el("ul", { className: "pairs" }, ...card.examples.map(([f, e]) => el("li", { className: "spoken" }, swap("strong", "", f, e), speaker(f))))
      : pairs(card.examples),
    button(say("next"), next),
  ],

  passage: ({ text, words }, next) => [
    el("div", { className: "read-top" }, label("read"), speaker(...text.flat().map(([french]) => french))),
    story(text, words),
    button(say("next"), next),
  ],

  read: ({ text }, next) => [
    el("div", { className: "read-top" }, label("read"), speaker(...text.flat().map(([french]) => french))),
    story(text),
    button(say("next"), next),
  ],

  rewrite: ({ item }, next, grade) => {
    const input = answerBox("fr", "field");
    return [
      label(item.code),
      typedQuestion({
        input,
        next,
        body: [el("h2", {}, fr("span", item.from), speaker(item.from)), input],
        check: (value) => {
          const right = item.fr.some((answer) => exactFrench(answer) === exactFrench(value));
          grade(right, value);
          return [verdict(right, item.fr[0]), ...(right ? [] : [...correction(value, item.fr, "fr", exactFrench), slip(value, item.fr, exactFrench)])];
        },
      }),
    ];
  },

  choose: ({ item }, next, grade) => multipleChoice(item, grade, next),

  blank: ({ item }, next, grade) => {
    const input = answerBox("fr", "gap");
    input.setAttribute("aria-label", "Missing word");
    input.style.width = `${Math.max(4, item.answer.length + 2)}ch`;
    const [start, end] = item.fr.split("___");
    return [
      label("blank"),
      typedQuestion({
        input,
        next,
        body: [el("p", { className: "sentence", lang: "fr" }, start, input, end),
          stage ? swap("p", "hint", say("english"), item.en) : el("p", { textContent: item.en })],
        check: (value) => {
          const right = exactFrench(value) === exactFrench(item.answer);
          grade(right, value);
          input.classList.add(right ? "is-right" : "is-wrong");
          return [verdict(right, item.fr.replace("___", item.answer)), right ? null : el("p", {}, `${say("answer")} : `, fr("strong", item.answer)),
            right ? null : slip(value, [item.answer], exactFrench)];
        },
      }),
    ];
  },

  toEnglish: ({ item }, next, grade) => {
    const input = answerBox("en", "field");
    return [
      label("toEnglish"),
      typedQuestion({
        input,
        next,
        body: [el("h2", {}, fr("span", item.fr), speaker(item.fr)), input],
        check: (value) => {
          const right = item.en.some((answer) => exactEnglish(answer) === exactEnglish(value));
          grade(right, value);
          return [verdict(right), ...(right ? [] : [...correction(value, item.en, "en", exactEnglish), slip(value, item.en, exactEnglish)])];
        },
      }),
    ];
  },

  toFrench: ({ item }, next, grade) => {
    const input = answerBox("fr", "field");
    return [
      label("toFrench"),
      typedQuestion({
        input,
        next,
        body: [el("h2", { textContent: item.en }), input],
        check: (value) => {
          const right = item.fr.some((answer) => exactFrench(answer) === exactFrench(value));
          grade(right, value);
          return [verdict(right, item.fr[0]), ...(right ? [] : [...correction(value, item.fr, "fr", exactFrench), slip(value, item.fr, exactFrench)])];
        },
      }),
    ];
  },

  write: ({ task }, next) => {
    const box = el("textarea", { lang: "fr", className: "field", spellcheck: false });
    box.setAttribute("autocorrect", "off");
    const result = el("div", { className: "result" });
    result.setAttribute("aria-live", "polite");
    const finish = button(say("finish"), next);
    finish.style.visibility = "hidden";
    const check = button(say("check"), async () => {
      const text = box.value.trim();
      if (text.split(/[.!?\n]+/).filter((s) => s.trim()).length < task.sentences) {
        result.replaceChildren(el("p", { className: "bad", textContent: `Write at least ${task.sentences} sentences.` }));
        return;
      }
      check.disabled = true;
      result.replaceChildren(el("p", { className: "meta", textContent: "Checking…" }));
      try {
        result.replaceChildren(...await grammarReport(text));
      } catch {
        result.replaceChildren(el("p", { className: "bad", textContent: "The grammar checker is unavailable." }));
      }
      check.disabled = false;
      finish.style.visibility = "";
    }, "btn-outline");
    return [el("h2", { textContent: task.prompt }), box, el("div", { className: "row" }, check, finish), result];
  },
};

/** Free writing has no fixed answer, so LanguageTool looks for mistakes in it. */
async function grammarReport(text) {
  const response = await fetch("https://api.languagetool.org/v2/check", {
    method: "POST",
    body: new URLSearchParams({ language: "fr", text }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("LanguageTool request failed");
  const { matches } = await response.json();
  if (!matches.length) return [el("p", { className: "good", textContent: "No mistakes found." })];
  return matches.map((m) => {
    const wrong = text.slice(m.offset, m.offset + m.length);
    const fixes = m.replacements.slice(0, 3).map((r) => r.value).join(", ");
    return el("div", { className: "note" },
      el("p", {}, fr("strong", wrong, { className: "bad" }), fixes ? " → " : "", fr("strong", fixes, { className: "good" })),
      fr("p", m.message, { className: "meta" }));
  });
}

/**
 * Sizes are in rem, so a smaller root font scales the whole page. Shrinks it until the
 * page fits the window, down to a size that is still readable.
 */
function fit() {
  const root = document.documentElement;
  root.style.fontSize = "";
  for (let size = 16; size > 12 && root.scrollHeight > window.innerHeight; size -= 0.5) {
    root.style.fontSize = `${size - 0.5}px`;
  }
}

/**
 * Centers what is visible on a screen with a fixed top margin. Space held for feedback or a
 * hidden button is left out, so it fills downwards later without moving anything.
 */
function center(stage) {
  stage.style.marginTop = "0";
  const bar = stage.previousElementSibling;
  const above = bar ? bar.offsetHeight + parseFloat(getComputedStyle(bar).marginBottom) : 0;
  const room = main.clientHeight - above;
  const reserved = [...stage.querySelectorAll('.result:empty, :scope > .btn[style*="hidden"]')]
    .reduce((sum, node) => sum + node.offsetHeight + parseFloat(getComputedStyle(node).marginTop), 0);
  const margin = Math.min((room - stage.offsetHeight + reserved) / 2, room - stage.offsetHeight);
  stage.style.marginTop = `${Math.max(0, margin)}px`;
}

/** What was asked, what was typed or picked, and what was right. */
function missed({ kind, item }, yours) {
  const question = item.q ?? (kind === "toFrench" ? item.en : kind === "rewrite" ? item.from : item.fr);
  const answer = { choose: () => item.options[0], blank: () => item.answer, toEnglish: () => item.en[0] }[kind];
  return { question, yours, answer: answer ? answer() : item.fr[0] };
}

/**
 * Shows one screen at a time, once each. When the last one is done, hands over the
 * score and the questions that were missed.
 */
function runSteps(steps, exit, finished) {
  const queue = [...steps];
  const misses = [];
  const total = steps.filter((s) => s.graded).length;
  let right = 0;
  let seen = 0;
  const bar = el("div", { className: "progress-fill" });
  const stage = el("div", { className: "stage" });
  const show = () => {
    hush();
    const step = queue.shift();
    if (!step) return finished(total ? right / total : 1, misses);
    bar.style.width = `${(seen / (seen + queue.length + 1)) * 100}%`;
    let graded = false;
    const grade = (correct, yours) => {
      if (graded) return;
      graded = true;
      if (correct) right++;
      else misses.push(missed(step, yours));
    };
    const next = () => { seen++; show(); scrollTo(0, 0); };
    stage.replaceChildren(...SCREENS[step.kind](step, next, grade));
    fit();
    center(stage);
  };
  main.replaceChildren(
    el("div", { className: "lesson-top" }, link(say("close"), exit), el("div", { className: "progress" }, bar)),
    stage);
  show();
}

/* ------------------------------------------------------------ pages */

function coursePage() {
  const done = doneLessons();
  const current = nextLesson();
  const here = Math.max(0, course.units.findIndex((unit) => unit.lessons.includes(current)));
  const unitList = course.units.map((unit, u) => el("details", { className: "unit", open: u === here },
    el("summary", {},
      el("span", { className: "eyebrow", textContent: `${stage ? "Unité" : "Unit"} ${u + 1}` }),
      el("strong", { textContent: unit.title }),
      el("span", { className: "meta", textContent: `${unit.lessons.filter((l) => done.has(l.id)).length}/${unit.lessons.length}` })),
    el("ol", { className: "timeline" }, ...unit.lessons.map((lesson, i) => {
      const state = done.has(lesson.id) ? "Done" : lesson === current ? "Next" : "Locked";
      const href = `#/lesson/${lesson.id}`;
      return el("li", { className: `timeline-item ${state.toLowerCase()}` },
        el("span", { className: `timeline-dot${lesson === current ? " is-current" : ""}` }),
        el("p", { className: "timeline-period", textContent: `${i + 1} · ${say(`state${state}`)}` }),
        el("h3", {}, state === "Locked" ? lesson.title : el("a", { href, textContent: lesson.title })),
        lesson === current ? el("a", { className: "btn btn-fill", href, textContent: say("next") }) : null);
    }))));
  main.replaceChildren(el("div", { className: "column" }, ...unitList));
}

function lessonPage(id) {
  const lesson = allLessons().find((l) => l.id === id);
  if (!lesson || !isOpen(lesson)) return void (location.hash = "#/");
  const exit = () => { location.hash = "#/"; };
  stage = lesson.stage;
  const done = doneLessons().has(lesson.id);

  const begin = () => runSteps(stepsFor(lesson), exit, (score, misses) => {
    const passed = score >= PASS;
    document.documentElement.style.fontSize = "";
    const colon = stage ? " :" : ":";
    if (passed) setDone(lesson.id, true);
    const following = allLessons()[allLessons().indexOf(lesson) + 1];
    main.replaceChildren(el("div", { className: "stage centered results" },
      el("h1", { textContent: say(passed ? "done" : "notYet") }),
      el("p", { textContent: `${Math.floor(score * 100)}% right.` +
        (passed ? "" : ` You need ${PASS * 100}% to move on.`) }),
      misses.length ? eyebrow(say("mistakes")) : "",
      misses.length
        ? el("ul", { className: "pairs" }, ...misses.map((miss) => el("li", {},
          el("strong", { textContent: miss.question }),
          el("span", { textContent: `${say("yours")}${colon} ${miss.yours}` }),
          el("span", {}, `${say("answer")}${colon} `, el("b", { textContent: miss.answer })))))
        : "",
      passed
        ? button(say(following ? "following" : "back"), () => { location.hash = following ? `#/lesson/${following.id}` : "#/"; })
        : button(say("retry"), begin),
      link(say("back"), exit)));
    scrollTo(0, 0);
  });

  main.replaceChildren(el("div", { className: "stage centered" },
    el("h1", { textContent: lesson.title }),
    button(say(done ? "again" : "start"), begin),
    link(say(done ? "markUndone" : "markDone"), () => { setDone(lesson.id, !done); exit(); }),
    link(say("back"), exit)));
}

const finishedLessons = () => {
  const done = doneLessons();
  return allLessons().filter((lesson) => done.has(lesson.id));
};

/** Sentences from finished lessons that use one of the word's forms. */
function examplesOf(word) {
  const forms = new Set(word.forms.flatMap(partsOf));
  const sentences = finishedLessons().flatMap((l) => [
    ...(l.passage || []).flat(),
    ...(l.toEnglish || []).map((s) => [s.fr, s.en[0]]),
    ...(l.toFrench || []).map((s) => [s.fr[0], s.en]),
    ...(l.learn || []).flatMap((c) => c.examples),
    ...(l.text || []).flat(),
  ]);
  const unique = new Map(sentences
    .filter(([f]) => wordsIn(f).some((token) => forms.has(token)))
    .map((pair) => [wordsIn(pair[0]).join(" "), pair]));
  return [...unique.values()];
}

/** The words taught so far, with the forms that later lessons added to them. */
function learnedWords() {
  const lessons = finishedLessons();
  return lessons.flatMap((lesson) => lesson.words || []).map((word) => {
    const added = lessons.map((lesson) => lesson.adds?.[word.fr]).filter(Boolean);
    return {
      ...word,
      forms: [...word.forms, ...added.flatMap((a) => a.forms || [])],
      table: [...(word.table || []), ...added.flatMap((a) => a.table || [])],
    };
  });
}

function wordsPage(name) {
  document.documentElement.style.fontSize = "";
  const words = learnedWords();
  const word = words.find((w) => w.fr === name);
  if (!word) {
    const types = ["Pronouns", "Verbs", "Nouns", "Adjectives", "Other words"];
    main.replaceChildren(
      el("div", { className: "page-head" }, el("h1", { textContent: say("myWords") })),
      words.length ? "" : el("p", { className: "centered", textContent: say("noWords") }),
      el("div", { className: "column" }, ...types.map((type) => {
        const group = words.filter((w) => w.type === type);
        return group.length ? el("section", {}, el("h2", { textContent: say(type) }),
          el("div", { className: "chips" }, ...group.map((w) =>
            fr("a", w.fr, { className: "chip", href: `#/words/${encodeURIComponent(w.fr)}` })))) : null;
      }).filter(Boolean)));
    return;
  }

  const examples = examplesOf(word);
  const practise = () => {
    const steps = shuffle(examples).slice(0, 5)
      .map(([french, english]) => ({ kind: "toEnglish", graded: true, item: { fr: french, en: [english] } }));
    runSteps(steps, () => wordsPage(name), () => wordsPage(name));
  };
  const forms = new Set(word.forms.flatMap(partsOf));
  /** A sentence with this word picked out. */
  const pickedOut = (french) => el("span", { lang: "fr" }, ...french.split(wordPattern).map((part) =>
    forms.has(plain(part)) ? el("span", { className: "new-word", textContent: part }) : part));
  const kind = word.type === "Other words" ? "Word" : word.type.replace(/s$/, "");

  main.replaceChildren(el("div", { className: "column word-page" },
    el("a", { className: "back", href: "#/words", textContent: `← ${say("myWords")}` }),
    el("div", { className: "word-card" },
      eyebrow(say(kind)),
      el("h1", {}, fr("span", word.fr), speaker(word.fr)),
      el("p", { textContent: word.en })),
    word.table.length ? eyebrow(say("forms")) : "",
    word.table.length
      ? el("table", { className: "forms" }, ...word.table.map(([f, e]) =>
          el("tr", {}, el("td", {}, fr("strong", f)), el("td", { textContent: e }))))
      : "",
    eyebrow(say("examples")),
    el("ul", { className: "examples" }, ...examples.slice(0, 6).map(([f, e]) =>
      el("li", { className: "spoken" }, pickedOut(f), el("small", { textContent: e }), speaker(f)))),
    button(say("practise"), practise)));
}

/* ------------------------------------------------------------ router */

async function route() {
  const [, page = "", id] = location.hash.split("/");
  try {
    await loadCourse();
  } catch (error) {
    main.replaceChildren(el("p", { className: "bad centered", textContent: error.message }));
    return;
  }
  stage = (nextLesson() ?? allLessons().at(-1)).stage;
  [links[0].textContent, links[1].textContent] = stage ? ["Cours", "Mes mots"] : ["Course", "My words"];
  for (const a of links) {
    if ((a.hash === "#/words") === (page === "words")) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  // Only lesson screens are shrunk to fit. Lists keep their full size.
  document.documentElement.style.fontSize = "";
  // The footer belongs to the main screen only.
  document.querySelector(".site-footer").hidden = page === "lesson" || page === "words";
  if (page === "lesson") lessonPage(id);
  else if (page === "words") wordsPage(id && decodeURIComponent(id));
  else coursePage();
  scrollTo(0, 0);
}

/**
 * version.txt is filled in with the commit's hash when GitHub Pages builds the site.
 * Anywhere else it holds no hash, and nothing is shown.
 */
async function showCommit() {
  const text = await fetch("version.txt", { cache: "no-store" }).then((r) => r.text()).catch(() => "");
  const hash = text.match(/^[0-9a-f]{40}$/m)?.[0];
  if (!hash) return;
  document.getElementById("commit").replaceChildren(" · ",
    el("a", { href: `https://github.com/syedtaha22/french/commit/${hash}`, textContent: hash.slice(0, 7) }));
}

addEventListener("hashchange", () => { hush(); route(); });
showCommit();
route();
