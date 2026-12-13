"""
Turns content/*.txt into data/course.json and checks it.

One record per line, fields separated by " | ":
  U title                      unit
  L id | title                 lesson
  G title | text               grammar card      x french | english    its example
  W french | english | type | forms   new word; type is P V N A O; a form may be form=meaning
  A word | forms               new forms for an earlier word
  t french | english           table row for the last W or A
  P french | english           passage sentence (-- starts a new paragraph); R is the same for readings
  Q question | right | wrong...     comprehension      C ... grammar choice
  B sentence with {answer} | english
  E french | english | other accepted...             F english | french | other accepted...
  K code | french sentence | answer | other accepted...   rewrite or answer, in French
  S prompt | minimum sentences

A unit's stage sets how much English it uses (see STAGES below). From stage 1 comprehension
and grammar questions are in French; from stage 2 grammar cards are
"G title | french text | english text" and there is nothing to translate into English;
at stage 3 there is nothing to translate at all.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TYPES = {"P": "Pronouns", "V": "Verbs", "N": "Nouns", "A": "Adjectives", "O": "Other words"}
NAMES = {"paul", "marie", "lina", "marc", "karachi", "paris", "lyon", "pakistan", "france", "linux", "python", "internet"}
# Kept in step with wordPattern in js/app.js.
WORD = re.compile(r"aujourd'hui|quelqu'un|c'est|qu'est-ce|(?:qu|[cljndmts])'|[^\W\d_]+(?:-[^\W\d_]+)*", re.I)


CODES = {"pl", "neg", "rep", "pc", "imp", "fut", "pron", "q", "cond", "subj"}
# Stage by unit number: units 1-3, 4-6, 7-9, 10-12.
STAGES = lambda unit: min(3, (unit - 1) // 3)


def tokens(text):
    return [t.lower() for t in WORD.findall(text.replace("’", "'"))]


def parse():
    units, lesson, target, new_paragraph = [], None, None, True
    for path in sorted((ROOT / "content").glob("*.txt")):
        for number, line in enumerate(path.read_text("utf-8").splitlines(), 1):
            line = line.strip()
            if not line:
                continue
            if line == "--":
                new_paragraph = True
                continue
            kind, _, rest = line.partition(" ")
            f = [part.strip() for part in rest.split(" | ")]
            try:
                if kind == "U":
                    units.append({"title": rest, "lessons": []})
                elif kind == "L":
                    lesson = {"id": f[0], "title": f[1], "stage": STAGES(len(units))}
                    units[-1]["lessons"].append(lesson)
                    new_paragraph = True
                elif kind == "G":
                    card = {"title": f[0], "text": f[1], "examples": []}
                    if len(f) > 2:
                        card["english"] = f[2]
                    lesson.setdefault("learn", []).append(card)
                elif kind == "x":
                    lesson["learn"][-1]["examples"].append([f[0], f[1]])
                elif kind == "W":
                    forms, meanings = [], {}
                    for item in f[3].split(","):
                        form, _, meaning = item.strip().partition("=")
                        forms.append(form)
                        if meaning:
                            meanings[form] = meaning
                    # A verb's own name, its infinitive, is one of its forms.
                    if f[2] == "V" and re.fullmatch(r"\w+", f[0]) and f[0] not in forms:
                        forms.insert(0, f[0])
                    target = {"fr": f[0], "en": f[1], "type": TYPES[f[2]], "forms": forms}
                    if meanings:
                        target["meanings"] = meanings
                    lesson.setdefault("words", []).append(target)
                elif kind == "A":
                    target = lesson.setdefault("adds", {}).setdefault(f[0], {})
                    target.setdefault("forms", []).extend(x.strip() for x in f[1].split(",") if len(f) > 1)
                elif kind == "t":
                    target.setdefault("table", []).append([f[0], f[1]])
                elif kind in "PR":
                    paragraphs = lesson.setdefault("passage" if kind == "P" else "text", [])
                    if new_paragraph or not paragraphs:
                        paragraphs.append([])
                        new_paragraph = False
                    paragraphs[-1].append([f[0], f[1]])
                elif kind in "QC":
                    lesson.setdefault("questions" if kind == "Q" else "choose", []).append({"q": f[0], "options": f[1:]})
                elif kind == "B":
                    answer = re.search(r"\{(.*?)\}", f[0]).group(1)
                    lesson.setdefault("blank", []).append(
                        {"fr": re.sub(r"\{.*?\}", "___", f[0]), "en": f[1], "answer": answer})
                elif kind == "E":
                    lesson.setdefault("toEnglish", []).append({"fr": f[0], "en": f[1:]})
                elif kind == "F":
                    lesson.setdefault("toFrench", []).append({"en": f[0], "fr": f[1:]})
                elif kind == "K":
                    assert f[0] in CODES, "unknown code"
                    lesson.setdefault("rewrite", []).append({"code": f[0], "from": f[1], "fr": f[2:]})
                elif kind == "S":
                    lesson["write"] = {"prompt": f[0], "sentences": int(f[1])}
                else:
                    raise ValueError("unknown record")
            except Exception as error:
                sys.exit(f"{path.name}:{number}: {error!r}: {line}")
    return units


def check(units):
    known, seen, words, ids, problems = set(NAMES), {}, set(), set(), []
    for unit in units:
        for lesson in unit["lessons"]:
            here = lesson["id"]
            if here in ids:
                problems.append(f"{here}: id used twice")
            ids.add(here)
            for word in lesson.get("words", []):
                if word["fr"] in words:
                    problems.append(f"{here}: word taught twice: {word['fr']}")
                words.add(word["fr"])
                for form in word["forms"]:
                    known.update(form.lower().split())
            for name, added in lesson.get("adds", {}).items():
                if name not in words:
                    problems.append(f"{here}: adds to unknown word {name}")
                for form in added.get("forms", []):
                    known.update(form.lower().split())
            flat = lambda key: [f for para in lesson.get(key, []) for f, _ in para]
            practice = [("passage", f) for f in flat("passage")] + [("text", f) for f in flat("text")]
            practice += [("learn", f) for c in lesson.get("learn", []) for f, _ in c["examples"]]
            practice += [("blank", b["fr"].replace("___", b["answer"])) for b in lesson.get("blank", [])]
            practice += [("toEnglish", s["fr"]) for s in lesson.get("toEnglish", [])]
            practice += [("toFrench", s["fr"][0]) for s in lesson.get("toFrench", [])]
            practice += [("rewrite", s["from"]) for s in lesson.get("rewrite", [])]
            practice += [("answer", s["fr"][0]) for s in lesson.get("rewrite", [])]
            stage = lesson["stage"]
            if stage >= 1:
                for item in lesson.get("questions", []) + lesson.get("choose", []):
                    for text in [item["q"], *item["options"]]:
                        unknown = [t for t in tokens(text) if t not in known]
                        if unknown:
                            problems.append(f"{here} untaught {unknown} in question: {text}")
            if stage >= 2 and lesson.get("toEnglish"):
                problems.append(f"{here}: no translation into English at this stage")
            if stage >= 2 and any("english" not in c for c in lesson.get("learn", [])):
                problems.append(f"{here}: grammar card needs French text and English text")
            if stage >= 3 and lesson.get("toFrench"):
                problems.append(f"{here}: no translation at this stage")
            for kind, sentence in practice:
                unknown = [t for t in tokens(sentence) if t not in known]
                # Lesson 1 also accepts feminine spellings, which lesson 2 teaches.
                if unknown:
                    problems.append(f"{here} untaught {unknown}: {sentence}")
                key = " ".join(tokens(sentence))
                if len(tokens(sentence)) > 3 and kind != "text":
                    if key in seen:
                        problems.append(f"{here} {kind} repeats {seen[key]}: {sentence}")
                    seen[key] = here
            used = {t for f in flat("passage") for t in tokens(f)}
            for word in lesson.get("words", []):
                if not used & {t for form in word["forms"] for t in form.lower().split()}:
                    problems.append(f"{here}: passage misses {word['fr']}")
            for item in lesson.get("toFrench", []):
                marked = re.search(r"\((in)?formal|\(plural", item["en"])
                both = {"tu", "vous"} <= {t for f in item["fr"] for t in tokens(f)}
                if re.search(r"\b[Yy]ou(r)?\b", item["en"]) and not marked and not both:
                    problems.append(f"{here}: say which 'you': {item['en']}")
    return problems


def main():
    units = parse()
    problems = check(units)
    (ROOT / "data" / "course.json").write_text(
        json.dumps({"units": units}, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    lessons = [l for u in units for l in u["lessons"]]
    print("\n".join(problems[:80]) or "no problems")
    print(f"{len(units)} units, {len(lessons)} lessons, {sum(len(l.get('words', [])) for l in lessons)} words, "
          f"{len(problems)} problems")


if __name__ == "__main__":
    main()
