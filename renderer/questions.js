// Quiz Parts Pro — question styles, generators and the printable host sheet.
(function () {
  const { FEUD, BLANKS } = window.PACKS;

  // ---------- helpers ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const n = (list) => list.map((v) => ({ id: String(v), name: String(v) }));

  // ---------- Open Trivia DB ----------
  const OTDB_CATEGORIES = [
    [9, 'General Knowledge'], [10, 'Books'], [11, 'Film'], [12, 'Music'], [13, 'Musicals & Theatre'],
    [14, 'Television'], [15, 'Video Games'], [16, 'Board Games'], [17, 'Science & Nature'], [18, 'Computers'],
    [19, 'Mathematics'], [20, 'Mythology'], [21, 'Sports'], [22, 'Geography'], [23, 'History'], [24, 'Politics'],
    [25, 'Art'], [26, 'Celebrities'], [27, 'Animals'], [28, 'Vehicles'], [29, 'Comics'], [30, 'Gadgets'],
    [31, 'Anime & Manga'], [32, 'Cartoons & Animation']
  ].map(([id, name]) => ({ id: String(id), name }));
  // Categories with enough questions to fill a Jeopardy column reliably.
  const JEOPARDY_POOL = ['9', '10', '11', '12', '14', '15', '17', '18', '20', '21', '22', '23', '26', '27', '28', '31', '32'];

  let lastCall = 0;
  let token = null;
  let calls = 0;

  async function otdbCall(url) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = lastCall + 5300 - Date.now(); // Open Trivia DB allows one request every 5 seconds
      if (wait > 0) await sleep(wait);
      lastCall = Date.now();
      const r = await window.qp.fetchJson(url);
      if (r.status === 429 || (r.data && r.data.response_code === 5)) continue;
      if (!r.ok || !r.data) throw new Error(r.error || 'Open Trivia DB did not answer.');
      return r.data;
    }
    throw new Error('Open Trivia DB is busy. Wait a few seconds and try again.');
  }

  const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

  async function otdbQuestions({ amount, category, difficulty, type }) {
    calls++;
    // Skip the session token on the very first request so the first round comes back fast;
    // after that, use one so questions don't repeat.
    if (!token && calls > 1) {
      const t = await otdbCall('https://opentdb.com/api_token.php?command=request');
      if (t.response_code === 0) token = t.token;
    }
    const build = () => {
      const p = new URLSearchParams({ amount: String(amount), encode: 'url3986' });
      if (category) p.set('category', category);
      if (difficulty) p.set('difficulty', difficulty);
      if (type) p.set('type', type);
      if (token) p.set('token', token);
      return `https://opentdb.com/api.php?${p}`;
    };
    let d = await otdbCall(build());
    if (d.response_code === 3) { token = null; d = await otdbCall(build()); }
    if (d.response_code === 4 && token) {
      await otdbCall(`https://opentdb.com/api_token.php?command=reset&token=${encodeURIComponent(token)}`);
      d = await otdbCall(build());
    }
    if (d.response_code === 1) {
      const e = new Error('Not enough questions match those filters. Try fewer questions, or a different difficulty or type.');
      e.code = 1;
      throw e;
    }
    if (d.response_code !== 0) throw new Error(`Open Trivia DB error (code ${d.response_code}).`);
    return (d.results || []).map((r) => {
      const answer = dec(r.correct_answer);
      const isTf = r.type === 'boolean';
      const choices = isTf ? ['True', 'False'] : shuffle([answer, ...r.incorrect_answers.map(dec)]);
      return {
        id: uid(),
        type: isTf ? 'tf' : 'mc',
        q: dec(r.question),
        answer,
        choices,
        correctIdx: Math.max(0, choices.indexOf(answer)),
        category: dec(r.category).replace(/^(Entertainment|Science): /, ''),
        difficulty: r.difficulty
      };
    });
  }

  // ---------- styles (shown as dropdowns in the Questions tab) ----------
  const FEUD_CATS = [...new Set(FEUD.map((f) => f.c))].map((c) => ({ id: c, name: c }));
  const BLANK_CATS = [...new Set(BLANKS.map((b) => b.c))].map((c) => ({ id: c, name: c }));

  const STYLES = [
    {
      id: 'trivia', name: 'Trivia', icon: '❓',
      hint: 'Multiple choice and true/false questions from Open Trivia DB.',
      filters: [
        { id: 'category', name: 'Category', options: OTDB_CATEGORIES },
        { id: 'difficulty', name: 'Difficulty', options: [{ id: 'easy', name: 'Easy' }, { id: 'medium', name: 'Medium' }, { id: 'hard', name: 'Hard' }] },
        { id: 'type', name: 'Type', options: [{ id: 'multiple', name: 'Multiple choice' }, { id: 'boolean', name: 'True or false' }] },
        { id: 'count', name: 'How many', noAny: true, default: '10', options: n([5, 10, 15, 20, 25, 30, 40, 50]) }
      ]
    },
    {
      id: 'feud', name: 'Family Feud style', icon: '📊',
      hint: 'Survey-style questions. Answers and points are picked at random each time, up to 10 answers.',
      filters: [
        { id: 'category', name: 'Category', options: FEUD_CATS },
        { id: 'answers', name: 'Answers', noAny: true, default: 'random', options: [{ id: 'random', name: 'Random (3 to 10)' }, ...n([3, 4, 5, 6, 7, 8, 9, 10])] },
        { id: 'count', name: 'How many', noAny: true, default: '5', options: n([1, 3, 5, 8, 10, 15]) }
      ]
    },
    {
      id: 'jeopardy', name: 'Jeopardy-style board', icon: '🟦',
      hint: 'A board of random categories with 5 clues each ($200 to $1000). Building it takes about 5 seconds per category.',
      filters: [
        { id: 'cols', name: 'Categories', noAny: true, default: '5', options: n([3, 4, 5, 6]) }
      ]
    },
    {
      id: 'blank', name: 'Fill in the blank', icon: '✏️',
      hint: 'Proverbs, idioms, similes and classic quotes with one word missing.',
      filters: [
        { id: 'category', name: 'Category', options: BLANK_CATS },
        { id: 'count', name: 'How many', noAny: true, default: '10', options: n([5, 10, 15, 20, 30]) }
      ]
    },
    {
      id: 'custom', name: 'Write your own', icon: '✍️',
      hint: 'Starts a blank round for you to type your own questions. Any round also has ＋ buttons to add more questions.',
      filters: [
        { id: 'format', name: 'Format', noAny: true, default: 'qa', options: [
          { id: 'qa', name: 'Question & answer' }, { id: 'mc', name: 'Multiple choice' }, { id: 'tf', name: 'True or false' },
          { id: 'feud', name: 'Family Feud' }, { id: 'jeopardy', name: 'Jeopardy board' }] },
        { id: 'count', name: 'Start with', noAny: true, default: '5', options: n([1, 3, 5, 10, 20]) }
      ]
    },
    {
      id: 'qa', name: 'Question & answer', icon: '💬', hidden: true,
      hint: 'Your own questions and answers.',
      filters: []
    },
    {
      id: 'picture', name: 'Picture round', icon: '🖼️',
      hint: 'Uses the pictures, GIFs and clips in your tray. When you add the round to the tray, those pictures move into it and save as numbered files (no answers in the file names).',
      filters: [
        { id: 'prompt', name: 'Question', noAny: true, default: 'What is this?', options: n(['What is this?', 'Name this movie', 'Name this TV show', 'Name this landmark', 'Where is this?', 'Name this food', 'Name this animal', 'Name this flag', 'Name this painting', 'Name this car']) }
      ]
    },
    {
      id: 'sound', name: 'Sound round', icon: '🎵',
      hint: 'Uses the sounds in your tray. When you add the round to the tray, those sounds move into it and save as numbered files.',
      filters: [
        { id: 'prompt', name: 'Question', noAny: true, default: 'Name that tune', options: n(['Name that tune', 'Name that sound', 'What animal makes this sound?', 'Name that instrument', 'What genre is this?']) }
      ]
    }
  ];

  // ---------- generators ----------
  async function genTrivia(o) {
    return otdbQuestions({ amount: Number(o.count) || 10, category: o.category, difficulty: o.difficulty, type: o.type });
  }

  function pickWeighted(list, count) {
    // Earlier answers are more "popular", so they're more likely to be picked.
    const pool = list.map((t, i) => ({ t, i, w: 1 / Math.pow(i + 1.5, 0.7) }));
    const out = [];
    while (out.length < count && pool.length) {
      const total = pool.reduce((s, p) => s + p.w, 0);
      let r = Math.random() * total;
      let k = 0;
      while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
      out.push(pool.splice(k, 1)[0]);
    }
    return out.sort((a, b) => a.i - b.i).map((p) => p.t);
  }

  function randomPoints(count) {
    const total = randInt(78, 100);
    const raw = Array.from({ length: count }, () => Math.pow(Math.random(), 1.4) + 0.08).sort((a, b) => b - a);
    const sum = raw.reduce((s, v) => s + v, 0);
    const pts = raw.map((v) => Math.max(2, Math.round((v / sum) * total)));
    for (let i = count - 2; i >= 0; i--) if (pts[i] <= pts[i + 1]) pts[i] = pts[i + 1] + 1;
    return pts;
  }

  function genFeud(o) {
    let pool = FEUD.filter((f) => !o.category || f.c === o.category);
    pool = shuffle(pool).slice(0, Number(o.count) || 5);
    return pool.map((f) => {
      const max = Math.max(3, Math.min(10, Number(o.max) || 10));
      const count = o.answers === 'random' || !o.answers ? randInt(3, max) : Math.min(Number(o.answers), f.a.length, max);
      const picked = pickWeighted(f.a, count);
      const pts = randomPoints(picked.length);
      return { id: uid(), q: f.q, category: f.c, answers: picked.map((text, i) => ({ text, pts: pts[i] })) };
    });
  }

  async function genJeopardy(o, progress) {
    const cols = Number(o.cols) || 5;
    const cats = shuffle(JEOPARDY_POOL);
    const values = [200, 400, 600, 800, 1000];
    const rank = { easy: 0, medium: 1, hard: 2 };
    const out = [];
    let built = 0;
    for (const catId of cats) {
      if (built >= cols) break;
      progress && progress(`Building board: category ${built + 1} of ${cols}…`);
      let qs;
      try {
        qs = await otdbQuestions({ amount: 5, category: catId, type: 'multiple' });
      } catch (e) {
        if (e.code === 1) continue; // not enough left in this category, try another
        throw e;
      }
      if (qs.length < 5) continue;
      qs.sort((a, b) => (rank[a.difficulty] ?? 1) - (rank[b.difficulty] ?? 1));
      const catName = qs[0].category;
      qs.forEach((q, i) => out.push({ id: uid(), category: catName, value: values[i], q: q.q, answer: q.answer }));
      built++;
    }
    if (!out.length) throw new Error('Could not build a board right now. Try again in a moment.');
    return out;
  }

  function genBlank(o) {
    let pool = BLANKS.filter((b) => !o.category || b.c === o.category);
    return shuffle(pool).slice(0, Number(o.count) || 10).map((b) => ({ id: uid(), q: b.text, answer: b.answer, category: b.c }));
  }

  function emptyQuestion(style, kind, feudMax) {
    if (style === 'trivia') {
      return kind === 'tf'
        ? { id: uid(), type: 'tf', q: '', choices: ['True', 'False'], correctIdx: 0, answer: 'True' }
        : { id: uid(), type: 'mc', q: '', choices: ['', '', '', ''], correctIdx: 0, answer: '' };
    }
    if (style === 'feud') return { id: uid(), q: '', answers: randomPoints(Math.min(5, Number(feudMax) || 10)).map((pts) => ({ text: '', pts })) };
    return { id: uid(), q: '', answer: '' };
  }

  function emptyJeopardyCategory(name) {
    return [200, 400, 600, 800, 1000].map((value) => ({ id: uid(), category: name, value, q: '', answer: '' }));
  }

  function genCustom(o) {
    const count = Math.max(1, Number(o.count) || 5);
    switch (o.format) {
      case 'mc': return { style: 'trivia', questions: Array.from({ length: count }, () => emptyQuestion('trivia', 'mc')) };
      case 'tf': return { style: 'trivia', questions: Array.from({ length: count }, () => emptyQuestion('trivia', 'tf')) };
      case 'feud': return { style: 'feud', questions: Array.from({ length: count }, () => emptyQuestion('feud', null, o.max)) };
      case 'jeopardy': {
        const cols = Math.min(6, count);
        const qs = [];
        for (let c = 1; c <= cols; c++) qs.push(...emptyJeopardyCategory(`Category ${c}`));
        return { style: 'jeopardy', questions: qs };
      }
      default: return { style: 'qa', questions: Array.from({ length: count }, () => emptyQuestion('qa')) };
    }
  }

  function genMediaRound(items, prompt, label) {
    return items.map((it, i) => ({
      id: uid(),
      q: `${label} ${i + 1}: ${prompt}`,
      answer: it.title,
      media: it
    }));
  }

  // ---------- host sheet (printable HTML → PDF) ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const styleById = (id) => STYLES.find((s) => s.id === id) || STYLES[0];

  function sheetRound(r, ri) {
    const st = styleById(r.style);
    const title = esc(r.title || st.name);
    let body = '';

    if (r.style === 'trivia') {
      body = '<ol class="qs">' + r.questions.map((q) => `
        <li><div class="q">${esc(q.q)}</div>
        ${q.type === 'mc' ? `<ol class="choices" type="A">${q.choices.map((c, ci) => `<li class="${(q.correctIdx != null ? ci === q.correctIdx : c === q.answer) ? 'correct' : ''}">${esc(c)}</li>`).join('')}</ol>` : '<div class="choices tf">True / False</div>'}
        <div class="ans">Answer: <b>${esc(q.answer)}</b>${q.category ? ` <span class="tag">${esc(q.category)}${q.difficulty ? ' · ' + esc(q.difficulty) : ''}</span>` : ''}</div></li>`).join('') + '</ol>';
    } else if (r.style === 'feud') {
      body = r.questions.map((q, i) => `
        <div class="feud">
          <div class="q">${i + 1}. ${esc(q.q)}</div>
          <table class="board"><tbody>${q.answers.map((a, k) => `<tr><td class="num">${k + 1}</td><td>${esc(a.text)}</td><td class="pts">${esc(a.pts)}</td></tr>`).join('')}</tbody></table>
        </div>`).join('');
    } else if (r.style === 'jeopardy') {
      const cats = [];
      for (const q of r.questions) if (!cats.includes(q.category)) cats.push(q.category);
      const values = [...new Set(r.questions.map((q) => q.value))].sort((a, b) => a - b);
      body = `<table class="jboard"><thead><tr>${cats.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>
        ${values.map((v) => `<tr>${cats.map((c) => (r.questions.some((q) => q.category === c && q.value === v) ? `<td>$${v}</td>` : '<td></td>')).join('')}</tr>`).join('')}
        </tbody></table>` +
        cats.map((c) => `<h3>${esc(c)}</h3><table class="clues"><tbody>${r.questions.filter((q) => q.category === c).sort((a, b) => a.value - b.value)
          .map((q) => `<tr><td class="val">$${esc(q.value)}</td><td><div class="q">${esc(q.q)}</div><div class="ans">Response: <b>What is ${esc(q.answer)}?</b></div></td></tr>`).join('')}</tbody></table>`).join('');
    } else if (r.style === 'blank' || r.style === 'qa') {
      body = '<ol class="qs">' + r.questions.map((q) => `<li><div class="q">${esc(q.q)}</div><div class="ans">Answer: <b>${esc(q.answer)}</b></div></li>`).join('') + '</ol>';
    } else {
      body = '<ol class="qs media">' + r.questions.map((q) => `
        <li>${r.style === 'picture' && q.media && q.media.thumb ? `<img src="${esc(q.media.thumb)}" alt="">` : (r.style === 'picture' && q.media && q.media.kind === 'clip' ? '<div class="clipbox">🎬</div>' : '')}
          <div><div class="q">${esc(q.q)}</div>
          <div class="ans">Answer: <b>${esc(q.answer)}</b></div>
          ${q.fileName ? `<div class="tag">File: ${esc(q.fileName)}</div>` : ''}</div></li>`).join('') + '</ol>';
    }
    return `<section class="round${ri > 0 ? ' break' : ''}"><h2>${esc(st.icon)} ${title}</h2>${body}</section>`;
  }

  function buildSheet(rounds) {
    const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Host Sheet</title><style>
      body { font-family: "Segoe UI", Arial, sans-serif; color: #111; margin: 0; font-size: 12pt; }
      header { border-bottom: 3px solid #e0a800; padding-bottom: 8px; margin-bottom: 16px; }
      header h1 { margin: 0; font-size: 22pt; } header div { color: #555; }
      h2 { font-size: 17pt; margin: 0 0 10px; border-left: 6px solid #e0a800; padding-left: 10px; }
      h3 { margin: 18px 0 6px; font-size: 13pt; }
      .round.break { page-break-before: always; }
      .qs > li { margin-bottom: 12px; page-break-inside: avoid; }
      .q { font-weight: 600; }
      .choices { margin: 4px 0; } .choices li.correct { font-weight: 700; color: #0a7a3a; }
      .choices.tf { color: #555; }
      .ans { margin-top: 3px; } .ans b { color: #0a7a3a; }
      .tag { color: #777; font-size: 9.5pt; margin-left: 6px; }
      .feud { margin-bottom: 18px; page-break-inside: avoid; }
      table { border-collapse: collapse; width: 100%; }
      .board td { border: 1px solid #bbb; padding: 5px 8px; }
      .board .num { width: 28px; text-align: center; color: #777; } .board .pts { width: 60px; text-align: right; font-weight: 700; }
      .jboard th, .jboard td { border: 2px solid #1d3a8a; text-align: center; padding: 8px 4px; }
      .jboard th { background: #1d3a8a; color: #fff; font-size: 10pt; } .jboard td { color: #b8860b; font-weight: 800; }
      .clues td { border-bottom: 1px solid #ddd; padding: 6px 4px; vertical-align: top; page-break-inside: avoid; } .clues .val { width: 60px; font-weight: 800; color: #b8860b; }
      .media > li { display: flex; gap: 12px; align-items: flex-start; }
      .media img { width: 120px; height: 90px; object-fit: cover; border-radius: 4px; border: 1px solid #ccc; }
      .clipbox { width: 120px; height: 90px; border-radius: 4px; border: 1px solid #ccc; display: flex; align-items: center; justify-content: center; font-size: 30px; background: #f3f3f3; }
      footer { margin-top: 24px; color: #888; font-size: 9pt; }
    </style></head><body>
      <header><h1>Host Sheet</h1><div>${esc(date)} · ${rounds.length} round${rounds.length === 1 ? '' : 's'} · Made with Quiz Parts Pro</div></header>
      ${rounds.map(sheetRound).join('')}
      ${rounds.some((r) => r.style === 'trivia' || r.style === 'jeopardy') ? '<footer>Trivia and board questions from Open Trivia DB (opentdb.com), licensed CC BY-SA 4.0.</footer>' : ''}
    </body></html>`;
  }

  // ---------- plain-text copies ----------
  const LETTERS = 'ABCDEFGHIJ';

  function questionText(style, q, idx, withAnswers) {
    const lines = [];
    if (style === 'jeopardy') {
      lines.push(`$${q.value} - ${q.q}`);
      if (withAnswers) lines.push(`   Response: What is ${q.answer}?`);
      return lines.join('\n');
    }
    if (style === 'trivia') {
      lines.push(`${idx + 1}. ${q.q}${q.type === 'tf' ? ' (True or False)' : ''}`);
      if (q.type === 'mc') q.choices.forEach((c, i) => lines.push(`   ${LETTERS[i]}) ${c}`));
      if (withAnswers) {
        const i = q.type === 'mc' ? (q.correctIdx != null ? q.correctIdx : q.choices.indexOf(q.answer)) : -1;
        lines.push(`   Answer: ${i >= 0 ? LETTERS[i] + ') ' : ''}${q.answer}`);
      }
      return lines.join('\n');
    }
    if (style === 'feud') {
      lines.push(`${idx + 1}. ${q.q}${withAnswers ? '' : ` (${q.answers.length} answers on the board)`}`);
      if (withAnswers) q.answers.forEach((a, i) => lines.push(`   ${i + 1}. ${a.text} - ${a.pts}`));
      return lines.join('\n');
    }
    lines.push(`${idx + 1}. ${q.q}`);
    if (withAnswers) lines.push(`   Answer: ${q.answer}`);
    return lines.join('\n');
  }

  function roundText(round, withAnswers) {
    const st = styleById(round.style);
    const title = round.title || st.name;
    const out = [title, '='.repeat(Math.min(title.length, 60)), ''];
    if (round.style === 'jeopardy') {
      const cats = [];
      for (const q of round.questions) if (!cats.includes(q.category)) cats.push(q.category);
      cats.forEach((c) => {
        out.push(String(c).toUpperCase());
        round.questions.filter((q) => q.category === c).sort((a, b) => a.value - b.value)
          .forEach((q) => out.push(questionText('jeopardy', q, 0, withAnswers)));
        out.push('');
      });
    } else {
      round.questions.forEach((q, i) => { out.push(questionText(round.style, q, i, withAnswers)); out.push(''); });
    }
    return out.join('\n').trim() + '\n';
  }

  window.QGen = {
    questionText,
    roundText,
    STYLES,
    styleById,
    uid,
    shuffle,
    trivia: genTrivia,
    custom: genCustom,
    emptyQuestion,
    emptyJeopardyCategory,
    feud: genFeud,
    jeopardy: genJeopardy,
    blank: genBlank,
    mediaRound: genMediaRound,
    randomPoints,
    buildSheet
  };
})();
