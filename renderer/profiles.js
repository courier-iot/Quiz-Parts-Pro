// Quiz Parts Pro — program profiles.
// A profile says how files should come out for one game show program:
// picture format and size, GIF handling, sound format and volume, file names and folders.
// Each save folder remembers which profile it uses.

(function () {
  // Defaults for every setting. A profile only needs to list what it changes.
  const BASE = {
    pictures: { format: 'keep', size: 'none', width: 1920, height: 1080, fit: 'fit', jpegExt: 'jpg' },
    gifs: 'keep',          // 'keep' | 'mp4'
    sounds: { format: 'keep', level: false },
    naming: { style: 'title', prefix: '', perType: true },
    folders: 'setting',    // 'setting' (use the Subfolders option in Settings) | 'none' | 'type'
    feudMax: 10
  };

  const NLGS_NOTE = 'Next Level Game Shows programs run on Adobe AIR. They take PNG and JPG pictures, MP3 sound and MP4 video. AIR usually shows only the first frame of a GIF, so GIFs are turned into MP4.';

  // Built-in profiles: starting points that can be edited, renamed or reset.
  const BUILTINS = [
    {
      id: 'none', name: 'Keep originals', fixed: true,
      note: 'Files are saved exactly as they were found, with no changes.'
    },
    {
      id: 'nlgs-popular-opinion', name: 'Popular Opinion', group: 'Next Level Game Shows',
      note: `${NLGS_NOTE} Popular Opinion boards hold up to 8 answers, so Family Feud rounds stop at 8.`,
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, folders: 'type', feudMax: 8
    },
    {
      id: 'nlgs-fact-face-off', name: 'Fact Face-Off', group: 'Next Level Game Shows',
      note: `${NLGS_NOTE} Clues can use photos, audio clips and video.`,
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, folders: 'type'
    },
    {
      id: 'nlgs-big-music', name: 'Big Music Game Show', group: 'Next Level Game Shows',
      note: 'Big Music Game Show imports MP3, WAV, M4A and MP4, and you can set cue points in it, so full songs work fine. Files are named "Title - Artist" to make its title and artist fields easy to fill in.',
      sounds: { format: 'mp3', level: true }, naming: { style: 'title-creator', prefix: '', perType: true }, folders: 'type'
    },
    {
      id: 'nlgs-mind-rush', name: 'Mind Rush', group: 'Next Level Game Shows',
      note: `${NLGS_NOTE} Mind Rush uses four-choice questions.`,
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, folders: 'type'
    },
    {
      id: 'nlgs-big-guess', name: 'The Big Guess', group: 'Next Level Game Shows',
      note: `${NLGS_NOTE} Pairs well with the picture editor's hidden and reveal versions.`,
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, folders: 'type'
    },
    {
      id: 'nlgs-ring-runners', name: 'Ring Runners', group: 'Next Level Game Shows',
      note: NLGS_NOTE,
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, folders: 'type'
    },
    {
      id: 'gsj', name: 'Game Show Junkies', group: 'Game Show Junkies',
      note: 'A general setup for a live hybrid show (Name That Tune, Minute to Win It and more): full HD JPG pictures, MP3 sounds with even volume, GIFs as MP4, numbered files in type folders. Edit it to match your setup.',
      pictures: { format: 'jpg', size: 'custom', width: 1920, height: 1080, fit: 'fit' },
      gifs: 'mp4', sounds: { format: 'mp3', level: true }, naming: { style: 'number-title', prefix: '', perType: true }, folders: 'type'
    }
  ];

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function withDefaults(p) {
    const b = clone(BASE);
    return {
      ...b,
      ...p,
      pictures: { ...b.pictures, ...(p.pictures || {}) },
      sounds: { ...b.sounds, ...(p.sounds || {}) },
      naming: { ...b.naming, ...(p.naming || {}) }
    };
  }

  // All profiles: built-ins (with any saved edits) followed by custom ones.
  function list(config) {
    const overrides = (config && config.profileOverrides) || {};
    const custom = (config && Array.isArray(config.customProfiles)) ? config.customProfiles : [];
    const out = BUILTINS.map((b) => {
      const o = overrides[b.id];
      const p = withDefaults(o && !b.fixed ? { ...b, ...o, id: b.id, builtIn: true, group: b.group, fixed: b.fixed, note: b.note } : { ...b, builtIn: true });
      p.edited = !!(o && !b.fixed);
      return p;
    });
    for (const c of custom) out.push(withDefaults({ ...c, builtIn: false, group: 'Your custom games' }));
    return out;
  }

  function get(config, id) {
    return list(config).find((p) => p.id === id) || list(config)[0];
  }

  function forFolder(config, folder) {
    const map = (config && config.folderProfiles) || {};
    return get(config, map[folder] || 'none');
  }

  function isBuiltIn(id) { return BUILTINS.some((b) => b.id === id); }

  function newCustom(name, from) {
    const base = from ? clone(from) : withDefaults({});
    delete base.builtIn; delete base.fixed; delete base.edited; delete base.group;
    return { ...base, id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, note: base.note || '' };
  }

  // Short summary line for menus.
  function summary(p) {
    if (p.id === 'none') return 'No changes';
    const bits = [];
    const pic = p.pictures;
    if (pic.format !== 'keep' || pic.size !== 'none') {
      bits.push(`${pic.format === 'keep' ? 'pictures' : pic.format.toUpperCase()}${pic.size === 'custom' ? ` ${pic.width}×${pic.height}${pic.fit === 'fill' ? ' crop' : ''}` : ''}`);
    }
    if (pic.jpegExt === 'jpeg') bits.push('.jpeg');
    if (p.gifs === 'mp4') bits.push('GIF→MP4');
    if (p.sounds.format !== 'keep') bits.push(p.sounds.format.toUpperCase());
    if (p.sounds.level) bits.push('even volume');
    if (p.naming.style !== 'title') bits.push('numbered');
    if (p.feudMax < 10) bits.push(`Feud max ${p.feudMax}`);
    return bits.join(' · ') || 'No changes';
  }

  // What main.js needs to convert files while saving.
  function saveOptions(p) {
    return {
      id: p.id,
      name: p.name,
      pictures: { ...p.pictures },
      gifs: p.gifs,
      sounds: { ...p.sounds },
      folders: p.folders
    };
  }

  window.Profiles = { BASE, BUILTINS, list, get, forFolder, isBuiltIn, newCustom, summary, saveOptions, withDefaults };
})();
