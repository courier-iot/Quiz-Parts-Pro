# Quiz Parts Pro

**Collect everything a game show program needs, in one Windows app.**
Find pictures, copyright-free sounds and GIFs, cut clips from your own videos, trim sounds, crop and blur pictures, and build or write question rounds. Everything saves to the folder you choose, ready to load into your game show program, along with a printable host sheet.

Current version: **v1.6.1**

---

## Contents

- [Download](#download)
- [Quick start](#quick-start)
- [Pictures](#pictures)
- [Sounds](#sounds)
- [GIFs & Clips](#gifs--clips)
- [Questions](#questions)
- [The tray and saving](#the-tray-and-saving)
- [Editing tools](#editing-tools)
- [Folders and sessions](#folders-and-sessions)
- [Program profiles](#program-profiles)
- [Settings](#settings)
- [Updates](#updates)
- [Problems and bug reports](#problems-and-bug-reports)
- [Sources and licenses](#sources-and-licenses)
- [For developers](#for-developers)
- [Changelog](#changelog)

---

## Download

Get the latest version from the **Releases** page of this repo. Each release has two files:

| File | What it is | Best for |
|---|---|---|
| `Quiz-Parts-Pro-Setup-X.Y.Z.exe` | Installer. Installs for your Windows user (no administrator needed) and adds Start menu and desktop shortcuts and an uninstaller. | Your main PC |
| `Quiz-Parts-Pro-Portable-X.Y.Z.exe` | One file, no install. Keeps its settings next to itself. | USB sticks, other PCs |

> The app isn't code-signed, so Windows may show a SmartScreen warning the first time. Click **More info**, then **Run anyway**.

Only one copy of Quiz Parts Pro runs at a time. Opening it again brings the open window to the front.

When you close the app with unsaved items in the tray, or a question round you're partway through, it asks whether to **save them to the folder**, **keep them as a session**, or **close without saving**.

---

## Quick start

1. **Pick a save folder.** Everything you save goes here. Use a different folder for each game show program or game. Next time, the app offers your last folder and your recent ones.
2. **Pick the game it's for.** The first time you use a folder, choose its program profile, like Popular Opinion. Files saved there are converted for that program automatically.
3. **Choose a tab:** Pictures, Sounds, GIFs & Clips or Questions.
4. **Narrow it down** with the dropdowns across the top. Every dropdown is searchable: click it and start typing.
5. **Click results** to add them to the tray at the bottom.
6. **Press Save.** Files download to your folder, and question rounds become a printable host sheet.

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
- **✏** on a picture opens the picture editor. See [Editing tools](#editing-tools).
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
- **✂ Trim** cuts out just the part you want. See [Editing tools](#editing-tools).
- **Source** narrows results to Jamendo, Freesound or Wikimedia.

---

## GIFs & Clips

### Search GIFs (GIPHY)

Add your free GIPHY key in **Settings** first.

| Category | Filters |
|---|---|
| Movies | Genre, Decade, Moment |
| TV Shows | Genre, Decade, Moment |
| Game Show Moments | Moment (winner, wrong answer, buzzer, confetti and more) |
| Reactions | Feeling |
| Sports | Sport, Moment |
| Animals | Animal, Mood |
| Cartoons & Anime | Kind, Decade |
| Video Games | Kind |
| Music & Dance | Kind, Decade |
| Holidays | Holiday |
| Memes & Classics | Kind |

- **Rating** limits results to G, PG, PG-13 or R. The default is PG-13.
- Click **Load more** for more results. GIFs don't load more as you scroll, to save searches.
- GIFs save as **GIF** files by default. In Settings you can switch to **MP4**, which makes much smaller files.
- A free GIPHY key allows 100 searches an hour. Each search or "Load more" counts as one.

### Make from my video

Choose **🎬 Make from my video** in the Category dropdown.

1. Click **Choose a video** and pick a video file you have (MP4, MKV, MOV, AVI and more).
2. Set the **Start** and **End** times. Type them in (like `1:23.5`), or play the video and click **⏱ Use current time**.
3. Click **▶ Play selection** to check the clip.
4. Choose the **Format** (GIF or MP4), **Width**, **Frame rate**, and whether MP4 clips keep their **Sound**.
5. Give the clip a name if you want, and click **🎬 Make clip**.

Each clip is added to the tray automatically. Clips you've made stay listed below the video, so you can click them to add or remove them from the tray.

- GIFs can be up to 30 seconds long; MP4 clips up to 3 minutes.
- Some videos can't be previewed in the app, but you can still type the times and make the clip.
- Clips are made by FFmpeg, which comes with the app.

---

## Questions

Pick a **style**, set its options, give the round a name if you want, and press **✨ Generate**.

| Style | Where questions come from | Options |
|---|---|---|
| ❓ Trivia | Open Trivia DB | Category, Difficulty, Multiple choice or True/False, How many |
| 📊 Family Feud style | Built-in pack of 50 survey questions | Category, Answers (3 to 10 or random), How many |
| 🟦 Jeopardy-style board | Open Trivia DB, random categories | Number of categories (3 to 6) |
| ✏️ Fill in the blank | Built-in pack of proverbs, idioms, similes and classic quotes | Category, How many |
| ✍️ Write your own | You | Format (Q&A, Multiple choice, True or false, Family Feud, Jeopardy), how many to start with |
| 🖼️ Picture round | The pictures, GIFs and clips in your tray | Question wording |
| 🎵 Sound round | The sounds in your tray | Question wording |

**Family Feud:** each time you generate, the app picks a random set of answers (up to 10) and gives them random points from highest to lowest. Use **🎲 Re-roll points** for new points, or **＋ Answer** to add your own.

**Jeopardy:** each category has 5 clues from $200 to $1000, easiest first. Open Trivia DB allows one request every 5 seconds, so a 5-category board takes about 25 seconds to build.

**Write your own:** starts a blank round in the format you pick. Type each question and its answer, and for multiple choice click the circle next to the right answer. Family Feud rounds start with 5 blank answers and random points you can change. Jeopardy boards start with blank categories of 5 clues each.

**Adding questions to any round:** every round has **＋** buttons at the bottom, so you can mix generated questions with your own. Jeopardy boards have **＋ Add clue** for each category and **＋ Add category**.

**Picture and sound rounds:** add pictures, GIFs, clips or sounds to the tray first. When you add the round to the tray, those files move into it and save as numbered files like `Picture Round 01.jpg`, so the file names don't give away the answers.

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
- **＋ Add files** adds pictures, sounds or videos from your PC. You can also **drag files onto the window**. Pictures and sounds go into the tray, and videos open in the clip maker.
- Click a **picture** in the tray to edit it, or a **sound** to trim it.
- **💾 Save** downloads everything to your folder:
  - Pictures, sounds and GIFs, named after their titles, and clips, named after the name you gave them.
  - Picture and sound round files, numbered.
  - **`Host Sheet YYYY-MM-DD.pdf`** with every question round, ready to print.
  - **`Quiz Parts Pro credits.txt`** listing each file's creator, license and source.
- If something fails, it stays in the tray with a red **!**. Hover over it to see why.
- After saving, click **Open folder** to jump straight there.

---

## Editing tools

### ✂ Sound trimmer

Great for name-that-tune intros and short stings.

1. Click **✂ Trim** on a sound, or click a sound in the tray.
2. Set the **Start** and **End**. Type them in, or play the sound and click **⏱ Use current time**.
3. **▶ Play selection** lets you check it.
4. Choose a **Fade in** and **Fade out**, and **MP3** or **WAV**.
5. **Even out the volume** (on by default) makes every sound play about as loud, so nothing blasts or whispers on game night.
6. Click **✂ Add trimmed sound to tray**. The original stays where it was.

### ✏ Picture editor

Great for "guess the picture" and zoomed-in close-up rounds.

1. Click **✏** on a picture, **✏ Edit** in the large preview, or a picture in the tray.
2. **Drag on the picture** to crop or zoom in on a detail. Choose a **Crop shape** (Free, 16:9, 4:3 or Square) to keep it a set shape. Double-click to clear the crop.
3. Choose an **Effect**: **Blur** or **Pixelate**, with a **Strength** slider. The preview updates as you go.
4. Leave **Also add the clear version** ticked to get two pictures: `(hidden)` for the question and `(reveal)` for the answer.
5. Choose **JPG** or **PNG** and click **Add to tray**.

---

## Folders and sessions

### Recent folders

- The start screen lists your recent folders, so you can jump straight to the one for the program you're working on.
- Click the **📁** folder button in the top-right corner to switch folders at any time, choose a new one, or open the current one in File Explorer.

### Sessions

Click **🗂** in the top-right corner.

- **Save session** keeps everything in your tray, plus any question round you're working on, under a name you choose. Clips, trimmed sounds and edited pictures are saved with it.
- **Open** puts a saved session back in the tray and switches to the folder it was using.
- **Delete** removes a session. Click it twice to confirm. You can't delete a session while its files are in your tray.

---

## Program profiles

A profile tells the app how files should come out for one game show program. Each save folder uses one profile. The folder button in the top-right corner shows which one, like `Trivia Night · Popular Opinion`.

### What a profile controls

| Setting | Options |
|---|---|
| Picture format | Keep as found, JPG or PNG |
| JPEG file ending | `.jpg` (most common) or `.jpeg`. It's the same format either way; pick `.jpeg` if a program only looks for that ending. |
| Picture size | Keep their size, or set one (1920 × 1080, 1280 × 720, 4K, square, 4:3 or any size) |
| How to fit | **Fit inside** (no cropping, never enlarged) or **Fill and crop** to exactly that size |
| Animated GIFs | Keep as GIF, or turn into MP4 video |
| Sound format | Keep as found, MP3, WAV or M4A |
| Even out the volume | So every sound plays about as loud |
| File names | Titles, numbers (`01`, `02`), number and title (`01 - Eiffel Tower`), or Title - Artist for sounds. Numbers can start with your own text, like `Round1_Q01`, and pictures, sounds and GIFs can be numbered separately. |
| Folders | Use the Subfolders setting, everything in one folder, or `Pictures`, `Sounds`, and `GIFs and Clips` folders |
| Family Feud answers | The most answers per question (3 to 10). New Feud rounds stay within it. |

Conversions happen when you press **Save**, using the FFmpeg that comes with the app. If a file can't be converted, it's saved as it was, and the error log says why.

### Built-in profiles

| Profile | Set up for |
|---|---|
| Keep originals | No changes. Files are saved exactly as found. |
| **Next Level Game Shows:** Popular Opinion | JPG 1920 × 1080, GIFs as MP4, MP3 with even volume, type folders, **at most 8 Feud answers** (its boards hold up to 8) |
| Fact Face-Off, Mind Rush, The Big Guess, Ring Runners | JPG 1920 × 1080, GIFs as MP4, MP3 with even volume, type folders |
| Big Music Game Show | MP3 with even volume, named `Title - Artist`, type folders |
| **Game Show Junkies** | JPG 1920 × 1080, GIFs as MP4, MP3 with even volume, numbered `01 - Title`, type folders |

Next Level Game Shows programs run on Adobe AIR and take PNG and JPG pictures, MP3 sound and MP4 video. AIR usually shows only the first frame of a GIF, which is why GIFs become MP4. The built-ins are starting points: change anything to match your setup, and **↺ Reset to default** puts one back.

### Custom games

Open the folder menu and choose **🎛 Manage profiles…**

- **＋ New custom game** makes a new profile. Type its name at the top, and rename it any time.
- **⧉ Make a copy** copies any profile, built-in or custom, so you can start from one that's close.
- **Use for this folder** switches the current folder to that profile.
- **Delete** removes a custom game. Click it twice to confirm. Folders that used it go back to Keep originals.

Changes save as you make them.

### Switching a folder's profile

Click the folder button in the top-right corner. Under **Program profile for this folder**, pick a different one.

---

## Settings

Click **⚙** in the top-right corner.

| Setting | What it does |
|---|---|
| TMDB API key | Needed for Movies & TV pictures. It's free from themoviedb.org → Settings → API. |
| GIPHY API key | Needed for GIF search. It's free from the GIPHY developer dashboard: create an app and choose API. |
| Save GIPHY GIFs as | GIF (works almost everywhere) or MP4 (much smaller files) |
| Wikimedia picture size | Large (1280 px, recommended) or the original file, which can be very big |
| Credits file | Writes the credits file with each save |
| Subfolders | Puts files into `Pictures`, `Sounds` and `GIFs and Clips` subfolders |
| Check for updates on start | Checks GitHub for a new version each time the app opens |
| Check for updates now | Checks right away |
| Report a bug | Opens the bug report form (also the **🐞** button in the top-right corner) |
| View error log / Open log folder / Clear log | See, find or empty the error log |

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

## Problems and bug reports

### Error log

Quiz Parts Pro keeps an error log of anything that goes wrong: failed searches, saves, clips, updates and crashes. Each entry has the time, the app version, the tab you were on and the error details.

- **⚙ Settings → View error log** shows the latest entries.
- **Open log folder** shows the file, `quiz-parts-pro.log`, in File Explorer.
- **Clear log** empties it.
- The log trims itself automatically, so it never gets big.
- API keys and your Windows username are hidden before anything is written.

### Crashes

- If something breaks while you're working, a message appears: **Something went wrong. It was saved to the error log**, with a **Report bug** button.
- If the window itself crashes, you can **Reload**, **Report bug** or **Quit**.
- If the window freezes, you can wait for it or reload it.

### Reporting a bug

1. Click **🐞** in the top-right corner, or **Report a bug** in Settings.
2. Describe what happened, and optionally the steps to make it happen again.
3. Open **See exactly what will be sent** to check the report.
4. Click **Open on GitHub**. A new issue opens in your browser, already filled in with your description, the app version, the Windows version, whether it's installed or portable, and the latest log entries.
5. Check it and click **Submit new issue**. You'll need a GitHub account.

**Copy report** copies the same text so you can send it another way.

---

## Sources and licenses

| Source | Used for | License |
|---|---|---|
| [Openverse](https://openverse.org) | Pictures and sounds | Creative Commons or public domain; check each item |
| [Wikimedia Commons](https://commons.wikimedia.org) | Pictures | Creative Commons or public domain; check each item |
| [TMDB](https://www.themoviedb.org) | Movie and TV posters and scenes | **Copyrighted** by their owners. Fine for a private game night; ask before using them publicly. |
| [GIPHY](https://giphy.com) | GIFs | **Copyrighted** by their owners. Same as TMDB: fine for a private game night. |
| Your own videos | Clips | Yours. Clips from movies you own are still copyrighted by the studio. |
| [Open Trivia DB](https://opentdb.com) | Trivia and Jeopardy questions | CC BY-SA 4.0 |
| Built-in packs | Family Feud and Fill in the blank | Part of this app |

Creative Commons **BY** licenses ask you to credit the creator when you show the file publicly. The credits file has everything you need.

*This product uses the TMDB API but is not endorsed or certified by TMDB.* GIF search is *Powered by GIPHY*.

The clip maker uses [FFmpeg](https://ffmpeg.org), bundled with the app as a separate program under the GPL license.

---

## For developers

**Built with:** Electron, plain JavaScript, HTML and CSS, and FFmpeg (through `ffmpeg-static`) for clips. No frameworks and no Google services.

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
main.js                 App window, downloads, profile conversions, settings, PDF host sheet, clip maker, updater,
                        error log, crash handling, bug reports, sound trimmer, picture loading
                        and saving, file import, sessions
preload.js              Safe bridge between the window and main.js
renderer/
  index.html            Page layout
  styles.css            Look and feel
  app.js                Tabs, search, tray, saving, clip maker, question editor, updates,
                        error catching, bug report form, log viewer, sound trimmer,
                        picture editor, folder menu, sessions, drag and drop
  catalog.js            Picture, sound and GIF categories and filters
  profiles.js           Built-in program profiles and profile helpers
  sources.js            Openverse, Wikimedia Commons, TMDB and GIPHY searches
  questions.js          Question styles, generators, host sheet and copy text
  packs.js              Built-in Family Feud and Fill in the blank packs
  dropdown.js           Searchable dropdown
build/icon.png          App icon
.github/workflows/      Build and release
```

**Adding content**

- **New picture, sound or GIF category:** add a block to `renderer/catalog.js`. Each filter option has a display name and the search words it adds.
- **New Family Feud question:** add a line to `FEUD` in `renderer/packs.js`, with answers from most to least common. Give it at least 10 answers.
- **New fill-in-the-blank:** add a line to `BLANKS` in `renderer/packs.js`, using `___` for the blank.

---

## Changelog

### v1.6.1
**Added**
- **JPEG file ending** option in profiles: save JPEG pictures as `.jpg` or `.jpeg`.

**Removed**
- Nothing.

**Changed**
- Nothing else.

### v1.6.0
**Added**
- **Program profiles:** picture format, size and fit, GIF to MP4, sound format, even volume, file naming, folders and Family Feud answer limit. Files are converted automatically when you save.
- Built-in profiles for the Next Level Game Shows programs (Popular Opinion, Fact Face-Off, Big Music Game Show, Mind Rush, The Big Guess, Ring Runners) and Game Show Junkies.
- **Custom games** with names you choose and can change, plus copying, resetting and deleting.
- Each folder remembers its profile, and a new folder asks which game it's for.
- **🎛 Manage profiles…** and a profile picker in the folder menu.

**Removed**
- Nothing.

**Changed**
- The folder button shows the folder's profile.
- Family Feud rounds, the **＋ Answer** button and new blank Feud questions follow the profile's answer limit, with a warning when a question has too many.
- The save message says which profile was used, and how many files couldn't be converted.

### v1.5.1
**Added**
- A prompt when closing with unsaved items or an unfinished question round: save to the folder, keep as a session, or close anyway.
- Clear messages when GIPHY's hourly limit is reached, or the key is missing or wrong.

**Removed**
- The hidden app menu, so F5 and Ctrl+R can't reload the window and wipe the tray, and the developer tools can't be opened by accident.
- ccMixter from the Sounds source filter, because Openverse doesn't search it.

**Changed**
- Only one copy of the app can run at a time. Opening it again brings the open window to the front.
- The installer now installs for the current Windows user only, so self-updates never need administrator rights. If you installed an earlier version "for all users", uninstall it first.
- GIF results load more only when you click **Load more**, not as you scroll, to save GIPHY searches.
- A session can't be deleted while its files are in the tray.

### v1.5.0
**Added**
- **✂ Sound trimmer:** set start and end times, add fades, even out the volume, and save as MP3 or WAV.
- **✏ Picture editor:** crop or zoom with set shapes, blur or pixelate, and add both the hidden and the clear (reveal) version.
- **Recent folders** on the start screen, plus a folder menu in the top bar for switching folders quickly.
- **🗂 Sessions:** save and reopen your tray and the round you're working on, including clips, trimmed sounds and edited pictures.
- **＋ Add files** and drag and drop for your own pictures, sounds and videos. Videos open in the clip maker.

**Removed**
- Nothing.

**Changed**
- Clicking a picture in the tray opens the editor, and clicking a sound opens the trimmer.
- The folder button in the top bar opens a menu instead of going straight to the folder picker.

### v1.4.0
**Added**
- Error log of failed searches, saves, clips, question generation, updates and crashes, with automatic trimming.
- Crash handling: a message with **Report bug** for errors, a **Reload / Report bug / Quit** choice when the window crashes, and a wait-or-reload choice when it freezes.
- **🐞 Report a bug** button and form. It opens a filled-in GitHub issue with the app version, Windows version and recent log entries, or copies the report.
- **View error log**, **Open log folder** and **Clear log** in Settings.

**Removed**
- Nothing.

**Changed**
- API keys and your Windows username are hidden from logs and bug reports.

### v1.3.0
**Added**
- **GIFs & Clips** tab: GIPHY search with 11 categories, searchable filters and a rating filter.
- **Make from my video:** cut GIF or MP4 clips from your own video files, with start and end times, preview, width, frame rate and sound options.
- **Write your own** question style: blank Q&A, multiple choice, true or false, Family Feud and Jeopardy rounds.
- **＋** buttons on every round to add your own questions, Jeopardy clues and categories.
- GIPHY key and GIF-or-MP4 options in Settings.

**Removed**
- Nothing.

**Changed**
- Picture rounds can use GIFs and clips as well as pictures.
- The Subfolders setting adds a `GIFs and Clips` folder.
- Multiple choice answers are tracked by position, so empty or matching choices work correctly.
- The README describes the app as a collector for game show programs.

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
