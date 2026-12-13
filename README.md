# Français

I was bored, and wanted to learn French. Existing tools don't teach it the way I want to learn,
are either paid, or just slow. So I sat with claude, and built one myself.

A static site that teaches French.

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

When you change a file in `css/` or `js/`, raise the `?v=` number in `index.html`, or browsers may keep using the old copy.

## Lessons

The course is written in `content/*.txt`, one file per unit. After editing, run:

```sh
python3 tools/build_course.py
```

It writes `data/course.json` and reports any word used before it is taught, any repeated sentence, and anything that breaks the rule for how much English a unit may use. The format is described at the top of the script.

## Look

`css/site.css`, `js/theme.js` and `fonts/` are copied from syedtaha22.github.io. Site-specific rules go in `css/french.css`.
