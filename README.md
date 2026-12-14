# Quiz Parts Pro

A Windows app for collecting pictures and copyright-free sounds for trivia game shows.

1. Pick a save folder.
2. Choose the **Pictures** or **Sounds** tab, then a category, and narrow it down with the filters (every dropdown is searchable).
3. Click results to add them to the tray at the bottom.
4. Press **Save**. Everything downloads to your folder, with a `Quiz Parts Pro credits.txt` that lists each file's creator and license.

## Sources
- Pictures: Openverse, Wikimedia Commons, TMDB (Movies & TV, needs a free API key in Settings)
- Sounds: Openverse (music and sound effects from Jamendo, Freesound, Wikimedia, ccMixter and more)

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Building
Push to `main` and GitHub Actions builds a Windows installer plus a portable exe and publishes them as a release tagged `vX.Y.Z` (the version in `package.json`).

Run locally: `npm install` then `npm start`.

## Adding categories
Edit `renderer/catalog.js`. Each filter option has a display name and the search words it adds.
