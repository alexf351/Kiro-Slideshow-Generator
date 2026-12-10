# Notes for Claude Code (and other agents) working in this repository

> ## Legacy code. Do not develop the Studio here.
> Since December 10, 2026 the Slideshow Studio is developed in Alex's Growth OS repository
> (private), and only there. **This repository is now the photo library and Duet's deck
> workspace.**
> - Do not change the Studio's code here: `app/`, `api/`, `lib/`, the slide engines, the
>   formats, `scripts/`, `vercel.json`, the tests. Do not open a pull request that does. A
>   change made here reaches nobody: the Studio is developed and built elsewhere now. If the
>   Studio needs a fix or a new format, say so to Alex; it is made in Growth OS.
> - What is still committed here:
>   - **Photos** for the library, in `iro-assets/library/`, and updates to its `index.csv`
>     (usage marks included).
>   - **Decks** made by Duet's helpers, under `iro-decks/<date-slug>/` (build script,
>     `deck.json`, captions, Post Bridge notes, slides), on their own branches, as before.
> - The code here still runs, as it was on December 10, 2026 (commit `4ac155c`), and the
>   Studio's deployment (`kiro-slideshow-generator.vercel.app`) keeps serving it. It gets no
>   later fix. Merging a photo or deck pull request rebuilds the same code; that is expected.
> - Open format pull requests from before that day (164, 165) are not merged here. If one is
>   wanted, it is redone in Growth OS.
> - Everything in `README.md` and `docs/` describes the Studio as it was on that day.
