# Quiz Parts Pro

A Windows app for collecting pictures and copyright-free sounds for trivia game shows.

1. Pick a save folder.
2. Choose the **Pictures**, **Sounds** or **Questions** tab, then a category, and narrow it down with the filters (every dropdown is searchable).
3. Click results to add them to the tray at the bottom.
4. Press **Save**. Everything downloads to your folder, with a `Quiz Parts Pro credits.txt` that lists each file's creator and license.
   Question rounds in the tray are saved together as a printable **Host Sheet (date).pdf**.

## Questions tab
- Trivia (Open Trivia DB, multiple choice and true/false)
- Family Feud style (built-in survey pack, random answers and points, up to 10 answers)
- Jeopardy-style board (random Open Trivia DB categories, $200 to $1000)
- Fill in the blank (proverbs, idioms, similes, classic quotes)
- Picture and sound rounds made from the pictures and sounds in your tray, saved as numbered files

Every question can be edited before you add the round to the tray. Click a round in the tray to edit it again.

## Portable version
The portable exe keeps its settings in `Quiz Parts Pro settings.json` next to itself, so they travel with it.
If that folder can't be written to, it falls back to saving settings on the PC.

## Sources
- Pictures: Openverse, Wikimedia Commons, TMDB (Movies & TV, needs a free API key in Settings)
- Sounds: Openverse (music and sound effects from Jamendo, Freesound, Wikimedia, ccMixter and more)
- Questions: Open Trivia DB (CC BY-SA 4.0) and built-in packs

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Building
Push to `main` and GitHub Actions builds a Windows installer plus a portable exe and publishes them as a release tagged `vX.Y.Z` (the version in `package.json`).

Run locally: `npm install` then `npm start`.

## Adding categories
Edit `renderer/catalog.js`. Each filter option has a display name and the search words it adds.
