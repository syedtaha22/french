# Français

A static site for learning French (A1 to B1) through reading and writing.

## Run locally

    python3 -m http.server 8000

Then open http://localhost:8000.

## Rebuild the content

    python3 tools/build_content.py

The first run keeps the dictionary (~60 MB) in `.cache/`, which you can delete afterwards.

## Sources

- Grammar: Tex's French Grammar, University of Texas at Austin, CC BY 3.0
- Reading: Vikidia, CC BY-SA 3.0
- Sentences: Tatoeba, CC BY 2.0 FR
- Word frequency: FrequencyWords by Hermit Dave, CC BY-SA 4.0
- Definitions: Wiktionary via kaikki.org, CC BY-SA
- Grammar checking: LanguageTool public API

A1, A2 and B1 are approximate: grammar chapters are sorted by hand, and words and
sentences by word frequency.

## Look

`css/site.css`, `js/theme.js` and `fonts/` are copied from syedtaha22.github.io.
Site-specific rules go in `css/french.css`.
