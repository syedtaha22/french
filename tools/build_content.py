#!/usr/bin/env python3
"""Downloads openly licensed French material and writes it to data/*.json.

Usage: python3 tools/build_content.py [grammar|read|words|sentences ...]
With no argument it builds everything. "words" downloads a ~60 MB dictionary,
and "sentences" needs words.json to exist first.
"""
import bz2
import gzip
import html
import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
CACHE = DATA.parent / ".cache"
AGENT = {"User-Agent": "french-study-site/0.1"}

# Word ranks (by frequency) that bound each level. A rough guide, not an official list.
BANDS = [("A1", 600), ("A2", 1500), ("B1", 3000)]

GRAMMAR = {
    "A1": "no1 no2 no3 det1 det2 det4 det5 virr1 virr2 virr4 pro2 ver1 tapr1 neg1 neg2 "
          "int1 int2 adj1 adj2 adj3 det6 det7 pre2 pre3 no4 taf1",
    "A2": "vir1 vre1 virr5 virr8 vre2 vpr1 vm1 tap1 tap2 tap3 tap4 tap5 tap6 tai1 pro5 "
          "pro8 det8 adj6 adj7 adv2 neg3 int3 int4 int7 con2 prep1 virr10 taf2 taf3",
    "B1": "tap8 tap9 tac1 tac3 tas1 tas2 tas4 tas7 pror1 pror2 pro6 pro7 pro9 con3 tas5 "
          "tad1 tad2 tav1 vpp1 vinf1 taf4",
}

ARTICLES = [
    "Ordinateur", "Logiciel", "Algorithme", "Microprocesseur", "Système d'exploitation",
    "Réseau informatique", "Base de données", "Internet", "Langage de programmation",
    "World Wide Web", "Programmation informatique", "Clavier", "Disque dur",
    "Virus informatique", "Intelligence artificielle", "Robot",
]


def fetch(url, timeout=120):
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=timeout)


def save(name, value):
    DATA.mkdir(exist_ok=True)
    path = DATA / name
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"{path.name}: {path.stat().st_size // 1024} KB")


# ------------------------------------------------------------------ grammar

class Clean(HTMLParser):
    """Keeps only the text markup of a lesson. Every attribute is dropped, except that
    highlighted French is marked lang="fr" so that the phone reads it with a French voice."""

    KEEP = {"b", "i", "em", "strong", "table", "tr", "td", "th", "ul", "ol", "li", "p", "br"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.spans, self.skip = [], [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        elif tag == "span":
            kind = dict(attrs).get("class")
            opening, closing = {"tb_blue": ('<em lang="fr">', "</em>"),
                                "tb_blk": ("<h2>", "</h2>")}.get(kind, ("", ""))
            self.spans.append(closing)
            self.out.append(opening)
        elif tag in self.KEEP:
            self.out.append(f"<{tag}>")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        elif tag == "span":
            if self.spans:
                self.out.append(self.spans.pop())
        elif tag in self.KEEP and tag != "br":
            self.out.append(f"</{tag}>")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data.replace("\x96", "-").replace("—", " - "), quote=False))


def build_grammar():
    base = "https://www.laits.utexas.edu/tex/gr/"
    index = fetch(base + "index.html").read().decode("cp1252", "replace")
    titles = {
        slug: " ".join(html.unescape(re.sub(r"<[^>]+>", " ", text)).replace("\x96", "-").split())
        for slug, text in re.findall(r'<a href="([a-z]+\d+)\.html"[^>]*>(.*?)</a>', index, re.S)
    }
    groups = {"no": "Nouns", "det": "Determiners", "adj": "Adjectives", "adv": "Adverbs",
              "neg": "Negation", "int": "Questions", "con": "Conjunctions", "pror": "Relative pronouns",
              "pro": "Pronouns", "pre": "Prepositions", "tai": "Imperative"}
    lessons = []
    for level, slugs in GRAMMAR.items():
        for slug in slugs.split():
            page = fetch(f"{base}{slug}.html").read().decode("cp1252", "replace")
            found = re.search(r"<!-- content -->(.*?)<!-- END content -->", page, re.S)
            if not found:
                print("  no content block:", slug)
                continue
            content = re.sub(r"<!--.*?-->", "", found.group(1), flags=re.S)
            # Drop the numbered "jump to" lists. Their links do not work here.
            content = re.sub(r'<table(?:(?!<table|</table).)*?href="#(?!top).*?</table>', "", content, flags=re.S)
            parser = Clean()
            parser.feed(content)
            body = "".join(parser.out)
            body = re.sub(r"(\s*<br>\s*){2,}", "<br><br>", body)
            title = titles.get(slug, slug)
            group = groups.get(re.match(r"[a-z]+", slug).group())
            if group and (title == "introduction" or title.endswith(":")):
                title = f"{group}: {title.rstrip(':')}" if title == "introduction" else group
            lessons.append({"id": slug, "level": level, "title": title,
                            "source": f"{base}{slug}.html", "html": body})
    save("grammar.json", lessons)


# ------------------------------------------------------------------ reading

def build_read():
    articles = []
    for name in ARTICLES:
        query = urllib.parse.urlencode({
            "action": "query", "prop": "extracts", "explaintext": 1, "redirects": 1,
            "format": "json", "titles": name,
        })
        page = next(iter(json.load(fetch(f"https://fr.vikidia.org/w/api.php?{query}"))["query"]["pages"].values()))
        text = page.get("extract", "")
        blocks, words = [], 0
        for line in text.split("\n"):
            line = line.strip().replace("—", " - ")
            if not line:
                continue
            heading = re.fullmatch(r"=+\s*(.*?)\s*=+", line)
            if heading:
                title = heading.group(1)
                if words > 700 or re.match(r"(?i)(voir aussi|liens|références|sources|notes|articles)", title):
                    break
                blocks.append({"h": title})
            else:
                blocks.append({"p": line})
                words += len(line.split())
        while blocks and "h" in blocks[-1]:
            blocks.pop()
        if words < 60:
            print("  skipped (too short):", name)
            continue
        title = page["title"]
        articles.append({
            "id": re.sub(r"\W+", "-", title.lower()).strip("-"), "title": title, "words": words,
            "source": "https://fr.vikidia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
            "blocks": blocks,
        })
    save("read.json", sorted(articles, key=lambda a: a["words"]))


# ------------------------------------------------------------------ words

def build_words():
    freq_url = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/fr/fr_50k.txt"
    counts = {}
    for line in fetch(freq_url).read().decode("utf-8").splitlines()[:30000]:
        form, n = line.rsplit(" ", 1)
        counts[form] = int(n)

    entries, lemma_of, verb_form = {}, {}, {}
    grammatical = {"adv", "pron", "prep", "det", "article", "conj"}
    skip_pos = {"name", "character", "symbol", "suffix", "prefix", "phrase", "proverb"}
    url = "https://kaikki.org/dictionary/French/kaikki.org-dictionary-French.jsonl.gz"
    # Kept on disk, because a dropped connection is likely. Each attempt resumes where the
    # last one stopped. (curl's own --retry would start over, so it is not used.)
    CACHE.mkdir(exist_ok=True)
    dump = CACHE / "kaikki-french.jsonl.gz"
    if not dump.exists():
        part = CACHE / "kaikki-french.gz.part"
        command = ["curl", "-sSfL", "-A", AGENT["User-Agent"], "-C", "-", "-o", str(part), url]
        for attempt in range(30):
            if subprocess.run(command).returncode == 0:
                break
        else:
            raise SystemExit("The dictionary download kept failing. Run again to resume it.")
        part.rename(dump)
    with gzip.open(dump) as lines:
        for raw in lines:
            item = json.loads(raw)
            word, pos = item.get("word", ""), item.get("pos")
            # Single letters are mostly entries about the alphabet.
            if word not in counts or pos in skip_pos or word.endswith("'") or (len(word) == 1 and word not in ("à", "y")):
                continue
            glosses, targets = [], []
            for sense in item.get("senses", []):
                tags = set(sense.get("tags", []))
                of = sense.get("form_of") or (sense.get("alt_of") if "alt-of" in tags else None)
                if of:
                    targets.append(of[0].get("word"))
                    continue
                if tags & {"obsolete", "archaic", "rare", "dated", "vulgar", "offensive", "slang"}:
                    continue
                if sense.get("glosses"):
                    glosses.append(sense["glosses"][0].replace("—", " - "))
            if targets:
                (verb_form if pos == "verb" else lemma_of).setdefault(word, targets[0])
            if glosses:
                gender = ""
                head = " ".join(h.get("expansion", "") for h in item.get("head_templates", []))
                found = re.search(rf"^{re.escape(word)} (m|f|m or f)\b", head)
                if pos == "noun" and found:
                    gender = found.group(1)
                entries.setdefault(word, []).append({"pos": pos, "gender": gender, "glosses": glosses[:2]})

    # "de", "pas" or "le" are words in their own right, so they are never filed under another one.
    keep = {w for w, found in entries.items() if any(e["pos"] in grammatical for e in found)}
    # These are nearly always the verb, not the east wind or the ace of spades.
    for form in ("a", "ai", "as", "est", "sommes"):
        if form in verb_form:
            entries.pop(form, None)
    # A form such as "suis" counts toward its lemma, "être". One that is also a word
    # by itself ("porte": a door, or "he carries") is shared between the two.
    totals = {}
    for form, n in counts.items():
        lemma = None if form in keep else verb_form.get(form) or lemma_of.get(form)
        if lemma not in entries:
            lemma = None
        shares = [w for w in {lemma, form if form in entries else None} if w]
        for word in shares:
            totals[word] = totals.get(word, 0) + n // len(shares)
    for word, found in entries.items():
        found.sort(key=lambda e: e["pos"] not in grammatical)
    ranked = sorted(totals, key=totals.get, reverse=True)[: BANDS[-1][1]]

    words, low = [], 0
    for level, high in BANDS:
        for word in ranked[low:high]:
            first = entries[word][0]
            words.append({"w": word, "level": level, "pos": first["pos"], "g": first["gender"],
                          "en": "; ".join(first["glosses"])})
        low = high
    save("words.json", words)

    # Every known form with the rank of its lemma, used to grade sentences.
    rank = {word: i + 1 for i, word in enumerate(ranked)}
    lemmas = {f: f if f in keep else verb_form.get(f) or lemma_of.get(f) or f for f in counts}
    forms = {f: rank[lemma] for f, lemma in lemmas.items() if lemma in rank}
    forms.update(rank)
    save("forms.json", forms)


# ------------------------------------------------------------------ sentences

def tsv(url):
    with fetch(url, timeout=600) as response:
        for line in bz2.open(response, "rt", encoding="utf-8"):
            yield line.rstrip("\n").split("\t")


def build_sentences():
    forms = json.loads((DATA / "forms.json").read_text("utf-8"))
    base = "https://downloads.tatoeba.org/exports/per_language/"
    unfit = re.compile(r"(?i)\b(sex|kill|die[ds]?|dead|death|suicid|murder|rape|drug|naked|hate|god|blood|gun)")

    french = {}
    for ident, _, text in tsv(base + "fra/fra_sentences.tsv.bz2"):
        tokens = re.findall(r"[^\W\d_]+'?|[^\W\d_]+", text.lower().replace("’", "'"))
        if not 3 <= len(tokens) <= 12 or len(text) > 80 or "—" in text:
            continue
        ranks = [forms.get(t) or forms.get(t.rstrip("'") + "'") for t in tokens]
        if all(ranks):
            french[ident] = (max(ranks), len(tokens), text)

    links = {}
    for row in tsv(base + "fra/fra-eng_links.tsv.bz2"):
        if row[0] in french:
            links.setdefault(row[0], row[1])
    wanted = set(links.values())
    english = {r[0]: r[2] for r in tsv(base + "eng/eng_sentences.tsv.bz2") if r[0] in wanted}

    # Short sentences for beginners: common words alone do not make a sentence easy.
    longest = {"A1": 6, "A2": 9, "B1": 12}
    out, low, seen = [], 0, set()
    for level, high in BANDS:
        pool = [
            (ident, french[ident][2], english[links[ident]])
            for ident in links
            if french[ident][0] <= high and french[ident][1] <= longest[level]
            and (french[ident][0] > low) and links[ident] in english
            and not unfit.search(english[links[ident]]) and "—" not in english[links[ident]]
        ]
        # A stable pseudo-random pick, so rebuilding does not reshuffle everything.
        pool.sort(key=lambda s: (int(s[0]) * 2654435761) % 2**32)
        picked = 0
        for ident, fr, en in pool:
            key = " ".join(fr.lower().split()[:2])
            if key in seen:
                continue
            seen.add(key)
            out.append({"id": int(ident), "level": level, "fr": fr, "en": en})
            picked += 1
            if picked == 400:
                break
        print(f"  {level}: {picked} of {len(pool)}")
        low = high
    save("sentences.json", out)


if __name__ == "__main__":
    steps = {"grammar": build_grammar, "read": build_read, "words": build_words, "sentences": build_sentences}
    for step in sys.argv[1:] or steps:
        print("==", step)
        steps[step]()
