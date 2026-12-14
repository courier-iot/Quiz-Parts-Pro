# Quiz Parts Pro

**Everything you need for a trivia night, in one Windows app.**
Find pictures and copyright-free sounds, generate question rounds, and save it all to one folder with a printable host sheet.

Current version: **v1.2.0**

---

## Contents

- [Download](#download)
- [Quick start](#quick-start)
- [Pictures](#pictures)
- [Sounds](#sounds)
- [Questions](#questions)
- [The tray and saving](#the-tray-and-saving)
- [Settings](#settings)
- [Updates](#updates)
- [Sources and licenses](#sources-and-licenses)
- [For developers](#for-developers)
- [Changelog](#changelog)

---

## Download

Get the latest version from the **Releases** page of this repo. Each release has two files:

| File | What it is | Best for |
|---|---|---|
| `Quiz-Parts-Pro-Setup-X.Y.Z.exe` | Installer. Adds Start menu and desktop shortcuts and an uninstaller. | Your main PC |
| `Quiz-Parts-Pro-Portable-X.Y.Z.exe` | One file, no install. Keeps its settings next to itself. | USB sticks, other PCs |

> The app isn't code-signed, so Windows may show a SmartScreen warning the first time. Click **More info**, then **Run anyway**.

---

## Quick start

1. **Pick a save folder.** Everything you save goes here. Next time, the app offers your last folder.
2. **Choose a tab:** Pictures, Sounds or Questions.
3. **Narrow it down** with the dropdowns across the top. Every dropdown is searchable: click it and start typing.
4. **Click results** to add them to the tray at the bottom.
5. **Press Save.** Files download to your folder, and question rounds become a printable host sheet.

---

## Pictures

Pick a **category**, then use the filters that come with it.

| Category | Filters |
|---|---|
| Movies & TV | Type, Genre, Decade, Posters or Scenes |
| Food & Drink | Cuisine, Type |
| Landmarks | Region, Type |
| Animals | Group, Habitat, Region |
| Flags | Kind, Region |
| Famous Art | Style, Medium |
| Space | Subject |
| Sports | Sport, Show |
| Vehicles | Type, Make |
| Nature | Subject, Region |
| Cities & Countries | View, Region |
| Instruments | Family |
| Everyday Objects | Where |
| History | Era, Subject |

- **Source** chooses Openverse, Wikimedia Commons or TMDB, or all of them at once.
- **License** shows any Creative Commons item, only items OK for commercial use, or only public domain.
- **🔍** on a picture opens a large preview with its creator, license and source page.
- Scroll down to load more results.

---

## Sounds

Works the same way as Pictures.

| Category | Filters |
|---|---|
| Music | Genre, Mood, Length |
| Game Show Sounds | Sound (buzzer, ding, drumroll, applause and more), Length |
| Animal Sounds | Animal, Length |
| Everyday Sounds | Sound, Length |
| Instruments | Instrument, Length |
| Nature & Weather | Sound, Length |
| Vehicles & Machines | Sound, Length |
| People & Crowds | Sound, Length |

- **▶** plays a preview. Only one sound plays at a time.
- **Source** narrows results to Jamendo, Freesound, Wikimedia or ccMixter.

---

## Questions

Pick a **style**, set its options, give the round a name if you want, and press **✨ Generate**.

| Style | Where questions come from | Options |
|---|---|---|
| ❓ Trivia | Open Trivia DB | Category, Difficulty, Multiple choice or True/False, How many |
| 📊 Family Feud style | Built-in pack of 50 survey questions | Category, Answers (3 to 10 or random), How many |
| 🟦 Jeopardy-style board | Open Trivia DB, random categories | Number of categories (3 to 6) |
| ✏️ Fill in the blank | Built-in pack of proverbs, idioms, similes and classic quotes | Category, How many |
| 🖼️ Picture round | The pictures in your tray | Question wording |
| 🎵 Sound round | The sounds in your tray | Question wording |

**Family Feud:** each time you generate, the app picks a random set of answers (up to 10) and gives them random points from highest to lowest. Use **🎲 Re-roll points** for new points, or **＋ Answer** to add your own.

**Jeopardy:** each category has 5 clues from $200 to $1000, easiest first. Open Trivia DB allows one request every 5 seconds, so a 5-category board takes about 25 seconds to build.

**Picture and sound rounds:** add pictures or sounds to the tray first. When you add the round to the tray, those files move into it and save as numbered files like `Picture Round 01.jpg`, so the file names don't give away the answers.

### Editing and copying

- Click any question or answer to edit it. For multiple choice, click a circle to mark the correct answer.
- **×** removes a question. **🔀 Shuffle** mixes up the order.
- **📋** on a question copies that question with its answer.
- **📋 Copy** copies the whole round with answers.
- **📋 No answers** copies the round without answers, to hand out to players.
- Right-click any text for Cut, Copy, Paste and Select all.
- **＋ Add round to tray** puts the round in the tray. Click it in the tray to edit it again.

---

## The tray and saving

The tray at the bottom holds everything you've picked until you save.

- **×** removes an item. **Clear** empties the tray.
- **💾 Save** downloads everything to your folder:
  - Pictures and sounds, named after their titles.
  - Picture and sound round files, numbered.
  - **`Host Sheet YYYY-MM-DD.pdf`** with every question round, ready to print.
  - **`Quiz Parts Pro credits.txt`** listing each file's creator, license and source.
- If something fails, it stays in the tray with a red **!**. Hover over it to see why.
- After saving, click **Open folder** to jump straight there.

---

## Settings

Click **⚙** in the top-right corner.

| Setting | What it does |
|---|---|
| TMDB API key | Needed for Movies & TV pictures. It's free from themoviedb.org → Settings → API. |
| Wikimedia picture size | Large (1280 px, recommended) or the original file, which can be very big |
| Credits file | Writes the credits file with each save |
| Subfolders | Puts files into `Pictures` and `Sounds` subfolders |
| Check for updates on start | Checks GitHub for a new version each time the app opens |
| Check for updates now | Checks right away |

**Where settings are kept**

- **Installed:** in your Windows user folder.
- **Portable:** in `Quiz Parts Pro settings.json` next to the .exe, so they travel with it. If that folder can't be written to, settings are kept on the PC instead.

To change the save folder at any time, click the **📁** button in the top-right corner.

---

## Updates

Quiz Parts Pro updates itself from this repo's GitHub releases.

1. When the app starts, it checks for a newer release. You can turn this off in Settings.
2. If there is one, a bar appears: **✨ v X.Y.Z is available**.
3. Click **Update now**. The app downloads the new version and restarts:
   - **Installed:** runs the new installer silently, then reopens the app.
   - **Portable:** swaps the new .exe in place of the old one, then reopens it.
4. If anything goes wrong, click **Release page** and download it manually.

> Versions before v1.2.0 can't update themselves. Install v1.2.0 manually once, and updates are automatic from then on.

---

## Sources and licenses

| Source | Used for | License |
|---|---|---|
| [Openverse](https://openverse.org) | Pictures and sounds | Creative Commons or public domain; check each item |
| [Wikimedia Commons](https://commons.wikimedia.org) | Pictures | Creative Commons or public domain; check each item |
| [TMDB](https://www.themoviedb.org) | Movie and TV posters and scenes | **Copyrighted** by their owners. Fine for a private game night; ask before using them publicly. |
| [Open Trivia DB](https://opentdb.com) | Trivia and Jeopardy questions | CC BY-SA 4.0 |
| Built-in packs | Family Feud and Fill in the blank | Part of this app |

Creative Commons **BY** licenses ask you to credit the creator when you show the file publicly. The credits file has everything you need.

*This product uses the TMDB API but is not endorsed or certified by TMDB.*

---

## For developers

**Built with:** Electron, plain JavaScript, HTML and CSS. No frameworks and no Google services.

**Run from source**

```
npm install
npm start
```

**Build and release:** push to `main`. GitHub Actions then:

1. Points the app's update checks at this repo.
2. Builds the installer and the portable .exe.
3. Publishes a release tagged and titled `vX.Y.Z`, using the version in `package.json`.

To release an update, bump `"version"` in `package.json` and push.

**Project layout**

```
main.js                 App window, downloads, settings, PDF host sheet, updater
preload.js              Safe bridge between the window and main.js
renderer/
  index.html            Page layout
  styles.css            Look and feel
  app.js                Tabs, search, tray, saving, question editor, updates
  catalog.js            Picture and sound categories and filters
  sources.js            Openverse, Wikimedia Commons and TMDB searches
  questions.js          Question styles, generators, host sheet and copy text
  packs.js              Built-in Family Feud and Fill in the blank packs
  dropdown.js           Searchable dropdown
build/icon.png          App icon
.github/workflows/      Build and release
```

**Adding content**

- **New picture or sound category:** add a block to `renderer/catalog.js`. Each filter option has a display name and the search words it adds.
- **New Family Feud question:** add a line to `FEUD` in `renderer/packs.js`, with answers from most to least common. Give it at least 10 answers.
- **New fill-in-the-blank:** add a line to `BLANKS` in `renderer/packs.js`, using `___` for the blank.

---

## Changelog

### v1.2.0
**Added**
- Self-updating from GitHub releases: checks on start, then **Update now** downloads, installs and restarts. Works for both the installer and the portable version.
- **Check for updates on start** option and a **Check for updates now** button in Settings.
- A clean README with a changelog.

**Removed**
- Nothing.

**Changed**
- The build now points update checks at the repo it was built from.

### v1.1.1
**Added**
- Right-click menu with Cut, Copy, Paste and Select all.
- 📋 copy button on each question, plus **Copy** and **No answers** buttons for whole rounds.

**Removed**
- Nothing.

**Changed**
- The Questions editor is wider so all the round buttons fit on one line.

### v1.1.0
**Added**
- **Questions** tab: Trivia, Family Feud style, Jeopardy board, Fill in the blank, Picture round and Sound round.
- Editable questions, question rounds in the tray, and a printable PDF host sheet.
- Built-in packs: 50 Family Feud questions and about 80 fill-in-the-blank items.

**Removed**
- Nothing.

**Changed**
- The portable version keeps its settings next to the .exe.

### v1.0.0
**Added**
- First release: save-folder picker, Pictures and Sounds tabs with searchable filters, previews, a selection tray, saving with a credits file, Settings, and automatic Windows builds.

**Removed**
- Nothing.

**Changed**
- Nothing.
