/* ============================================================================
   THE TASK INVENTORY — ENGINE
   State, the funnel, plotting, persistence, keyboard. Every string it draws
   comes from content.js.

   The instrument is operated by the person facilitating, while facilitating,
   so it is keyboard-first: one question fills the screen, a digit answers it,
   and the next question replaces it. Nothing here needs a mouse.
   ============================================================================ */

const KEY = 'task-inventory-v1';

const S = {
  part: 0,
  view: 'board',        // board · capture · verdict · rung · case
  tasks: [],
  draft: null,
  step: 0,              // 0 task · 1 roi · 2 maturity · 3 harm · 4 explain · 5 permission
  last: null,           // id of the task just captured, for the landing animation
  sheet: null,          // 'questions' · 'export' · null
  sel: null,            // id of the task lit on both grids, or null
  pinned: false,        // a clicked selection holds when the mouse leaves
  seedFn: 0             // which function's seed tasks are on the capture screen
};

/* Which capture step belongs under which STEP_LABELS heading. */
const STEP_GROUP = [0, 1, 1, 2, 2, 3];
/* The four scales, in the order they are asked. */
const STEP_SCALE = [null, 'roi', 'maturity', 'harm', 'explain', null];

/* ---------------------------------------------------------------- the funnel
   Evaluated in funnel order, so a task that fails filter two never reaches
   filter three — which is how the funnel works and how the readout reads.

     f1  worth doing      return and maturity both present, and strong together
     f2  safe enough      harm against whether you could tell it was wrong
     f3  allowed          permission

   Filter one deliberately does not let the two scores trade off. A large
   return cannot compensate for technology that only demonstrates: online
   healthcare has the returns and not the maturity, and it does not deploy.
   Both must reach 2 before the sum is looked at.

   `appears` is the verdict this whole session is built around: filter one
   cleared comfortably, and filter two fails in the specific way that nothing
   in the process would ever surface the error. Shortlisting CVs — large
   return, mature technology, somebody's job at stake, checked on a sample if
   anybody looks — lands here, which is the point.
   ============================================================================ */
function verdictOf(t) {
  const f1 = t.roi >= 2 && t.maturity >= 2 && t.roi + t.maturity >= 5;
  if (!f1) return t.maturity < t.roi ? 'immature' : 'notworth';

  const f2 = t.harm <= 1 || (t.harm <= 3 && t.explain >= 3);
  if (!f2) {
    const undetected = (t.harm >= 3 && t.explain <= 2) || (t.harm >= 2 && t.explain <= 1);
    return undetected ? 'appears' : 'loop';
  }
  return t.perm === 'blocked' ? 'blocked' : 'now';
}

function filterState(t) {
  const v = verdictOf(t);
  const f1 = !(v === 'immature' || v === 'notworth');
  const f2 = f1 && !(v === 'appears' || v === 'loop');
  return {
    f1, f2,
    f3: f2 ? (t.perm !== 'blocked') : null   // null = never reached
  };
}

/* Tasks that move are the ones part two is about. */
const MOVING = ['now', 'loop'];
const moves = t => MOVING.includes(verdictOf(t));

/* ---------------------------------------------------------------- storage */
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ tasks: S.tasks, part: S.part })); }
  catch (e) { /* a full or blocked store must never take the session down */ }
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.tasks)) S.tasks = d.tasks;
    if (typeof d.part === 'number') S.part = Math.min(2, Math.max(0, d.part));
  } catch (e) { /* corrupt store: start clean rather than fail to boot */ }
}

/* ---------------------------------------------------------------- helpers */
const $ = sel => document.querySelector(sel);
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function tally() {
  const t = { total: S.tasks.length };
  TALLY_ORDER.forEach(k => t[k] = 0);
  S.tasks.forEach(x => t[verdictOf(x)]++);
  return t;
}

function rungCounts() {
  const c = { entry: 0, mid: 0, senior: 0 };
  const byRung = { entry: [], mid: [], senior: [] };
  S.tasks.filter(moves).forEach(t => { c[t.rung]++; byRung[t.rung].push(t); });
  return { c, byRung };
}

/* ---------------------------------------------------------------- plotting
   Scores 0–4 map to 10 / 30 / 50 / 70 / 90 in a 0–100 viewBox, y inverted.
   Several tasks will land on the same integer point, so co-located dots are
   pushed out along a golden-angle spiral — deterministic, so the map does not
   rearrange itself between renders, and dense enough that the wall shows the
   density honestly instead of hiding it under one dot.
   ============================================================================ */
const posOf = s => 10 + s * 20;
const GOLDEN = 2.39996323;

function placed(xKey, yKey) {
  const seen = new Map();
  return S.tasks.map((t, i) => {
    const cell = t[xKey] + ',' + t[yKey];
    const k = seen.get(cell) || 0;
    seen.set(cell, k + 1);
    const r = k === 0 ? 0 : 3.1 * Math.sqrt(k);
    /* A big cluster in a corner — and the corners are where tasks pile up —
       would otherwise spiral a dot straight out through the frame. The dot
       radius is 3 and the frame runs 3…97, so centres stay inside 6.5…93.5. */
    const clamp = v => Math.min(93.5, Math.max(6.5, v));
    return {
      t, n: i + 1,
      cx: clamp(posOf(t[xKey]) + r * Math.cos(k * GOLDEN)),
      cy: clamp(100 - posOf(t[yKey]) + r * Math.sin(k * GOLDEN))
    };
  });
}

/* Quadrant labels, drawn in the SVG's own coordinates so they cannot drift off
   the frame. `up` stacks the lines upward from y, for the two bottom corners. */
function qLabel(x, y, anchor, html, up) {
  const lines = String(html).split('<br>').map(s => s.toUpperCase());
  const y0 = up ? y - (lines.length - 1) * 4 : y;
  const spans = lines.map((l, i) =>
    `<tspan x="${x}" y="${(y0 + i * 4).toFixed(1)}">${l}</tspan>`).join('');
  return `<text class="q-lab" text-anchor="${anchor}">${spans}</text>`;
}

/* One task's dot on one grid. Everything is wrapped in a <g> carrying the task
   id, so selecting a task is a class toggle on two groups — one per grid —
   rather than a re-render. The ring is drawn for every dot and revealed only
   when selected: at the back of a room an opacity difference alone is not
   enough to pick a dot out, but a ring is.

   The hit circle is bigger than the dot and is the only thing that takes the
   pointer. Hollow dots have `fill: none`, so without it they would only be
   hoverable on the one-pixel stroke. */
function dotGroup(p) {
  const v = VERDICTS[verdictOf(p.t)];
  const fresh = p.t.id === S.last ? ' dot-fresh' : '';
  const x = p.cx.toFixed(2), y = p.cy.toFixed(2);
  const shape = v.solid
    ? `<circle class="dot solid" cx="${x}" cy="${y}" r="3" fill="${v.colour}"></circle>`
    : `<circle class="dot hollow" cx="${x}" cy="${y}" r="3"></circle>`;
  return `<g class="dot-g${fresh}" data-id="${esc(p.t.id)}">`
       + `<circle class="dot-ring" cx="${x}" cy="${y}" r="5.2"></circle>`
       + shape
       + `<text class="dot-num${v.solid ? '' : ' on-light'}" x="${x}" y="${y}">${p.n}</text>`
       + `<circle class="dot-hit" cx="${x}" cy="${y}" r="5.2"></circle>`
       + `</g>`;
}

function gridSVG(g, xKey, yKey) {
  const dots = placed(xKey, yKey).map(dotGroup).join('');

  const ticks = [30, 50, 70].map(p =>
    `<line class="plot-tick" x1="${p}" y1="3" x2="${p}" y2="97"></line>` +
    `<line class="plot-tick" x1="3" y1="${p}" x2="97" y2="${p}"></line>`).join('');

  const labels = qLabel(7, 10, 'start', g.tl, false)
               + qLabel(93, 10, 'end', g.tr, false)
               + qLabel(7, 94, 'start', g.bl, true)
               + qLabel(93, 94, 'end', g.br, true);

  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    ${ticks}
    <line class="plot-mid" x1="50" y1="3" x2="50" y2="97"></line>
    <line class="plot-mid" x1="3" y1="50" x2="97" y2="50"></line>
    <rect class="plot-frame" x="3" y="3" width="94" height="94"></rect>
    ${labels}
    ${dots}
  </svg>`;
}

function gridPanel(g, xKey, yKey) {
  return `<section class="grid-panel">
    <div class="grid-head">
      <div class="grid-sub">${g.filter}</div>
      <h2 class="grid-name">${g.name}</h2>
    </div>
    <div class="grid-body">
      <div class="axis-y"><span>${g.y} &nbsp;→</span></div>
      <div class="plot-wrap">${gridSVG(g, xKey, yKey)}</div>
      <div class="axis-x"><span>${g.x} &nbsp;→</span></div>
    </div>
  </section>`;
}

/* ---------------------------------------------------------------- the list
   The key to the dot numbers, and the only part of the board that can be read
   without anybody operating it. The scores line is hidden until the row is
   selected — it answers "why did it land there?" in the place the eye is
   already looking, which is cheaper than a separate readout panel. */
function taskList() {
  const rows = S.tasks.map((t, i) => {
    const v = VERDICTS[verdictOf(t)];
    const sw = v.solid
      ? `<i class="task-sw" style="background:${v.colour}"></i>`
      : `<i class="task-sw hollow"></i>`;
    const scores = `${SCALES.roi.name} ${t.roi} · ${SCALES.maturity.name} ${t.maturity}`
                 + ` · ${SCALES.harm.name} ${t.harm} · ${SCALES.explain.name} ${t.explain}`
                 + ` · ${PERMS.find(p => p.key === t.perm).label.toLowerCase()}`;
    return `<button class="task-row" data-id="${esc(t.id)}">
      <span class="task-n">${String(i + 1).padStart(2, '0')}</span>
      ${sw}
      <span class="task-body">
        <span class="task-name">${esc(t.task)}</span>
        ${t.owner ? `<span class="task-owner">${esc(t.owner)}</span>` : ''}
        <span class="task-why"><b>${v.label}</b><br>${scores}</span>
      </span>
    </button>`;
  }).join('');

  return `<section class="task-list">
    <div class="list-head">
      <h2 class="list-title">${LIST.head}</h2>
      <p class="list-hint">${LIST.hint}</p>
    </div>
    <div class="list-rows">${rows}</div>
  </section>`;
}

/* ---------------------------------------------------------------- views */
function viewBoard() {
  if (!S.tasks.length) {
    return `<div class="empty">
      <p class="eyebrow">${EMPTY.cta}</p>
      <h1 class="empty-head">${EMPTY.head}</h1>
      <p class="empty-sub">${EMPTY.sub}</p>
    </div>`;
  }
  const t = tally();
  const cells = TALLY_ORDER.map(k => {
    const v = VERDICTS[k];
    const sw = v.solid
      ? `<i class="tally-swatch" style="background:${v.colour}"></i>`
      : `<i class="tally-swatch hollow"></i>`;
    return `<div class="tally-cell${t[k] && (k === 'appears' || k === 'now') ? ' lead' : ''}">
      <div class="tally-row">${sw}<span class="tally-fig">${t[k]}</span></div>
      <div class="tally-label">${v.label}</div>
    </div>`;
  }).join('');

  return `<div class="board">
    <div class="grids">
      ${gridPanel(GRIDS.a, 'maturity', 'roi')}
      ${gridPanel(GRIDS.b, 'explain', 'harm')}
      ${taskList()}
    </div>
    <div class="tally">${cells}</div>
  </div>`;
}

function viewCapture() {
  const d = S.draft;
  const group = STEP_GROUP[S.step];
  const head = `<div class="cap-head">
      <span class="cap-step">${STEP_LABELS[group]}</span>
      <span class="cap-task">${d.task ? `<b>${esc(d.task)}</b>${d.owner ? ' · ' + esc(d.owner) : ''}` : ''}</span>
    </div>`;

  let body = '', foot = '';

  if (S.step === 0) {
    /* Two rows: the functions, then the tasks of whichever is chosen. A flat
       list of thirty-two would be unreadable, and the function row is itself
       the message — this instrument takes a task from anywhere in the
       organisation, not only from the room's own function. */
    const fns = SEEDS.map((g, i) =>
      `<button class="seed-fn${i === S.seedFn ? ' on' : ''}" data-seedfn="${i}">${esc(g.fn)}</button>`).join('');
    const seeds = SEEDS[S.seedFn].tasks.map((t, i) =>
      `<button class="seed" data-seed="${i}">${esc(t[0])}</button>`).join('');
    const rungs = RUNGS.map((r, i) =>
      `<button class="rung-opt" data-rung="${r.key}" aria-pressed="${d.rung === r.key}">
         <span class="n">${i + 1}</span><span class="t">${r.label}</span>
       </button>`).join('');
    body = `<div class="cap-body">
      <h1 class="cap-q">${FIELDS.taskQ}</h1>
      <p class="cap-say">${FIELDS.taskSay}</p>
      <div class="cap-fields">
        <div>
          <label class="field-label" for="f-task">${FIELDS.taskLabel}</label>
          <input class="field-input" id="f-task" value="${esc(d.task)}" placeholder="${esc(FIELDS.taskPlaceholder)}" autocomplete="off">
        </div>
        <div class="field-row">
          <div>
            <label class="field-label" for="f-owner">${FIELDS.ownerLabel}</label>
            <input class="field-input" id="f-owner" value="${esc(d.owner)}" placeholder="${esc(FIELDS.ownerPlaceholder)}" autocomplete="off">
          </div>
          <div>
            <span class="field-label">${RUNG_Q}</span>
            <div class="rungs">${rungs}</div>
          </div>
        </div>
        <div>
          <span class="field-label">${FIELDS.seedFnLabel}</span>
          <div class="seed-fns">${fns}</div>
          <div class="seeds">${seeds}</div>
        </div>
      </div>
    </div>`;
    foot = `<div class="cap-foot">
      <button class="btn" data-next ${d.task.trim() ? '' : 'disabled'}>Run the filters</button>
      <span class="cap-hint">${RUNG_SAY}</span>
      <span class="spacer"></span>
      <button class="btn ghost" data-cancel>Esc · back to the board</button>
    </div>`;
  } else if (STEP_SCALE[S.step]) {
    const key = STEP_SCALE[S.step];
    const sc = SCALES[key];
    const opts = sc.opts.map((o, i) =>
      `<button class="scale-opt" data-score="${i}" aria-pressed="${d[key] === i}">
         <span class="n">${i}</span><span class="t">${o}</span>
       </button>`).join('');
    body = `<div class="cap-body">
      <h1 class="cap-q">${sc.q}</h1>
      <p class="cap-say">${sc.say}</p>
      <div class="scales">
        <div>
          <div class="scale-name"><b>${sc.name}</b> <span class="hint">— ${sc.hint}</span></div>
          <div class="scale">${opts}</div>
        </div>
      </div>
    </div>`;
    foot = `<div class="cap-foot">
      <span class="cap-hint">Press 0 – 4</span>
      <span class="spacer"></span>
      <button class="btn ghost" data-back>Esc · back</button>
    </div>`;
  } else {
    const perms = PERMS.map((p, i) =>
      `<button class="perm" data-perm="${p.key}">
         <span class="n">${i + 1}</span><span class="t">${p.label}</span><span class="d">${p.desc}</span>
       </button>`).join('');
    body = `<div class="cap-body">
      <h1 class="cap-q">${PERM_Q}</h1>
      <p class="cap-say">${PERM_SAY}</p>
      <div class="perms">${perms}</div>
    </div>`;
    foot = `<div class="cap-foot">
      <span class="cap-hint">Press 1 – 3</span>
      <span class="spacer"></span>
      <button class="btn ghost" data-back>Esc · back</button>
    </div>`;
  }

  return `<div class="capture">${head}${body}${foot}</div>`;
}

function viewVerdict() {
  const t = S.tasks[S.tasks.length - 1];
  if (!t) return viewBoard();
  const v = VERDICTS[verdictOf(t)];
  const f = filterState(t);
  const onGold = v.key === 'appears' ? ' on-gold' : '';
  const stampBg = v.solid ? v.colour : 'var(--v-cold)';

  const row = (label, detail, state) => `<div class="readout-row">
      <span class="readout-f">${label}</span>
      <span class="readout-t">${detail}</span>
      <span class="readout-v ${state === null ? '' : state ? 'pass' : 'fail'}">${
        state === null ? 'not reached' : state ? 'clears' : 'stops here'}</span>
    </div>`;

  const permLabel = PERMS.find(p => p.key === t.perm).label;

  return `<div class="verdict">
    <div class="verdict-body">
      <div>
        <p class="verdict-task">${esc(t.task)}${t.owner ? ' · ' + esc(t.owner) : ''}</p>
        <span class="verdict-stamp${onGold}" style="background:${stampBg}">${v.label}</span>
        <h1 class="verdict-head">${v.head}</h1>
        <p class="why">${v.why}</p>
        <p class="verdict-say">${v.say}</p>
      </div>
      <div class="readout">
        ${row(STEP_LABELS[1], `${SCALES.roi.name} ${t.roi} · ${SCALES.maturity.name} ${t.maturity}`, f.f1)}
        ${row(STEP_LABELS[2], `${SCALES.harm.name} ${t.harm} · ${SCALES.explain.name} ${t.explain}`, f.f2)}
        ${row(STEP_LABELS[3], permLabel, f.f3)}
        <div class="readout-row">
          <span class="readout-f">Done today by</span>
          <span class="readout-t">${RUNGS.find(r => r.key === t.rung).label}</span>
          <span class="readout-v">no. ${S.tasks.length}</span>
        </div>
      </div>
    </div>
    <div class="cap-foot">
      <button class="btn" data-new>Next task · N</button>
      <button class="btn ghost" data-board>The room's map · B</button>
      <span class="spacer"></span>
      <button class="btn ghost" data-undo>Undo this one</button>
    </div>
  </div>`;
}

function viewRung() {
  const { c } = rungCounts();
  const total = c.entry + c.mid + c.senior;
  if (!total) {
    return `<div class="pane"><div class="pane-head">
      <h1 class="pane-title">${RUNG_PANE.title}</h1></div>
      <div class="pane-body"><p class="pane-lede">${RUNG_PANE.empty}</p></div></div>`;
  }
  const max = Math.max(c.entry, c.mid, c.senior);
  const rows = RUNGS.map(r => {
    const tasks = S.tasks.filter(t => moves(t) && t.rung === r.key);
    const segs = tasks.map(t => {
      const v = VERDICTS[verdictOf(t)];
      return `<span class="rung-seg" style="flex:1;background:${v.colour}"></span>`;
    }).join('');
    const pct = max ? (c[r.key] / max) * 100 : 0;
    return `<div class="rung-row">
      <div class="rung-label">${r.label}<span class="sub">${r.sub}</span></div>
      <div class="rung-bar" style="width:${pct.toFixed(1)}%">${segs}</div>
      <div class="rung-n">${c[r.key]}<span class="of"> / ${total}</span></div>
    </div>`;
  }).join('');

  /* No part number here: R can be pressed to look at the rungs at any point,
     and a pane that announced "Part 02" while the spine still read Part 01
     would contradict it. The spine is the only thing that names the part. */
  return `<div class="pane">
    <div class="pane-head">
      <h1 class="pane-title">${RUNG_PANE.title}</h1>
      <p class="pane-lede">${RUNG_PANE.lede}</p>
    </div>
    <div class="pane-body">
      ${rows}
      <p class="pane-lede">${RUNG_PANE.foot}</p>
      <div class="legend">
        <span><i style="background:${VERDICTS.now.colour}"></i>${VERDICTS.now.label}</span>
        <span><i style="background:${VERDICTS.loop.colour}"></i>${VERDICTS.loop.label}</span>
      </div>
    </div>
  </div>`;
}

function caseState() {
  const t = tally();
  const { c } = rungCounts();
  const order = RUNGS.map(r => ({ key: r.key, label: r.label.toLowerCase(), n: c[r.key] }))
    .sort((a, b) => b.n - a.n);
  const top = order[0] && order[0].n > 0 ? order[0] : null;
  return Object.assign(t, {
    topRung: top ? top.key : null,
    topRungLabel: top ? top.label : null,
    topRungN: top ? top.n : 0
  });
}

function viewCase() {
  if (!S.tasks.length) {
    return `<div class="pane"><div class="pane-head">
      <h1 class="pane-title">${CASE_PANE.title}</h1></div>
      <div class="pane-body"><p class="pane-lede">${CASE_PANE.empty}</p></div></div>`;
  }
  const s = caseState();
  const cells = [
    ['', s.total, 'Tasks assessed'],
    ['wine', s.now + s.loop, 'Move — outright or with a human on them'],
    ['gold', s.appears, 'Looked ready. Could not tell when they were wrong'],
    ['', s.blocked + s.immature + s.notworth, 'Do not move — blocked, immature or not worth it']
  ].map(([cls, fig, label]) =>
    `<div class="case-cell"><div class="case-fig ${cls}">${fig}</div>
     <div class="case-label">${label}</div></div>`).join('');

  const lines = CASE_LINES.map(fn => fn(s)).filter(Boolean)
    .map((txt, i) => `<div class="case-line">
      <span class="case-no">${String(i + 1).padStart(2, '0')}</span>
      <span class="case-text">${txt}</span></div>`).join('');

  const metrics = CASE_PANE.metrics.map(m =>
    `<div class="case-line"><span class="case-no">·</span><span class="case-text">${m}</span></div>`).join('');

  return `<div class="pane" style="overflow:auto">
    <div class="pane-head">
      <h1 class="pane-title">${CASE_PANE.title}</h1>
      <p class="pane-lede">${CASE_PANE.lede}</p>
    </div>
    <div class="case-grid">${cells}</div>
    <div class="case-lines">${lines}</div>
    <div class="pane-head" style="margin-top:clamp(16px,2vh,32px)">
      <p class="eyebrow">${CASE_PANE.metricsTitle}</p>
    </div>
    <div class="case-lines">${metrics}</div>
  </div>`;
}

/* ---------------------------------------------------------------- sheets */
function exportText() {
  const t = tally();
  const lines = [
    'THE TASK INVENTORY',
    'From Framework to Practice — open house on AI, tasks and workforce planning',
    '',
    `${t.total} tasks assessed against the three filters.`,
    ...TALLY_ORDER.map(k => `  ${String(t[k]).padStart(3)}  ${VERDICTS[k].label}`),
    '',
    'THE TASKS',
    ...S.tasks.map((x, i) => {
      const v = VERDICTS[verdictOf(x)];
      return `  ${String(i + 1).padStart(2)}. ${x.task}${x.owner ? ' (' + x.owner + ')' : ''}\n` +
             `      ${v.label} · return ${x.roi} · maturity ${x.maturity} · harm ${x.harm} · ` +
             `detection ${x.explain} · ${x.perm} · done today by ${x.rung}`;
    })
  ];
  return lines.join('\n');
}

function viewSheet() {
  if (S.sheet === 'questions') {
    const p = PARTS[S.part];
    return `<div class="sheet" data-sheet><div class="sheet-inner">
      <p class="eyebrow">${p.no}</p>
      <h2 class="sheet-title">${p.title}</h2>
      ${p.qs.map((q, i) => `<div class="sheet-q"><span class="qn">${String(i + 1).padStart(2, '0')}</span>${q}</div>`).join('')}
      <div class="sheet-foot"><button class="btn ghost" data-closesheet>Close · Esc</button></div>
    </div></div>`;
  }
  if (S.sheet === 'export') {
    return `<div class="sheet" data-sheet><div class="sheet-inner">
      <h2 class="sheet-title">The room's map, as text</h2>
      <pre id="exp">${esc(exportText())}</pre>
      <div class="sheet-foot">
        <button class="btn" data-copy>Copy</button>
        <button class="btn ghost" data-download>Download JSON</button>
        <button class="btn ghost" data-reset>Delete everything</button>
        <button class="btn ghost" data-closesheet>Close · Esc</button>
      </div>
    </div></div>`;
  }
  return '';
}

/* ---------------------------------------------------------------- render */
function renderSpine() {
  const p = PARTS[S.part];
  const t = tally();
  $('#spine').innerHTML = `<div class="spine-inner">
    <div class="spine-part">
      <div class="spine-no">${p.no}</div>
      <div class="spine-title">${p.title}</div>
    </div>
    <div class="spine-q">${p.q}</div>
    <div class="spine-count">
      <div class="spine-count-fig">${t.total}</div>
      <div class="spine-count-label">tasks on the wall</div>
    </div>
  </div>`;
}

/* Redrawn on every render so the strip also shows where in the session you
   are — the lit control is the part currently on the wall. */
function renderKeys() {
  const here = { part0: S.part === 0, part1: S.part === 1, part2: S.part === 2 };
  const controls = CONTROLS.map(c =>
    `<button class="keybtn${here[c.act] ? ' on' : ''}" data-act="${c.act}">`
    + `<b>${c.key}</b> ${c.label}</button>`).join('');
  const hints = HINTS.map(([k, v]) => `<span class="keyhint"><b>${k}</b> ${v}</span>`).join('');
  $('#keys').innerHTML = `<div class="keys-controls">${controls}</div>`
    + `<div class="keys-hints">${hints}</div>`
    + `<span class="keys-mark">Takshashila Institution</span>`;
}

/* ---------------------------------------------------------------- selection
   A selection is a moment in the room, not part of the map, so it is never
   saved. It is applied by toggling classes on nodes that already exist rather
   than by re-rendering: render() replaces the whole of #app, and running that
   on every mousemove would flicker and fight the capture screen's focus.

   render() calls this at the end so a pinned selection survives a real
   re-render — a task landing while a dot is pinned must not clear it.
   ============================================================================ */
function applySelection(scrollIntoView) {
  const board = $('.board');
  if (board) board.classList.toggle('has-sel', !!S.sel);
  document.querySelectorAll('.dot-g, .task-row').forEach(el => {
    el.classList.toggle('sel', !!S.sel && el.dataset.id === S.sel);
  });
  if (scrollIntoView && S.sel) {
    const row = document.querySelector(`.task-row.sel`);
    if (row) row.scrollIntoView({ block: 'nearest' });
  }
}

function select(id, pin) {
  S.sel = id;
  S.pinned = !!pin;
  applySelection(!!pin);
}

function clearSel() {
  S.sel = null; S.pinned = false;
  applySelection(false);
}

/* Arrow keys walk the list in capture order, which is how you take a room
   through the map without hunting for dots with a mouse. */
function stepSel(delta) {
  if (!S.tasks.length) return;
  const i = S.tasks.findIndex(t => t.id === S.sel);
  const next = i === -1
    ? (delta > 0 ? 0 : S.tasks.length - 1)
    : (i + delta + S.tasks.length) % S.tasks.length;
  select(S.tasks[next].id, true);
}

function render() {
  renderSpine();
  renderKeys();
  const v = S.view === 'capture' ? viewCapture()
          : S.view === 'verdict' ? viewVerdict()
          : S.view === 'rung'    ? viewRung()
          : S.view === 'case'    ? viewCase()
          : viewBoard();
  $('#app').innerHTML = v + viewSheet();
  if (S.view === 'capture' && S.step === 0) {
    const f = $('#f-task');
    if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
  }
  /* A selection only means anything on the board, and a task deleted or undone
     out from under it must not leave a dangling id. */
  if (S.sel && (S.view !== 'board' || !S.tasks.some(t => t.id === S.sel))) {
    S.sel = null; S.pinned = false;
  }
  applySelection(false);
}

/* ---------------------------------------------------------------- actions */
function startCapture() {
  S.draft = { task: '', owner: '', rung: 'entry', roi: null, maturity: null, harm: null, explain: null, perm: null };
  S.step = 0; S.view = 'capture'; S.sheet = null;
  render();
}

function readFields() {
  const a = $('#f-task'), b = $('#f-owner');
  if (a) S.draft.task = a.value;
  if (b) S.draft.owner = b.value;
}

function advance() {
  if (S.step === 0) {
    readFields();
    if (!S.draft.task.trim()) return;
  }
  S.step++;
  if (S.step > 5) commit(); else render();
}

function back() {
  if (S.step === 0) { S.view = 'board'; S.draft = null; }
  else { S.step--; }
  render();
}

function commit() {
  const d = S.draft;
  d.id = 'k' + S.tasks.length + '-' + d.task.length + '-' + (d.roi * 1000 + d.maturity * 100 + d.harm * 10 + d.explain);
  d.task = d.task.trim();
  d.owner = d.owner.trim();
  S.tasks.push(d);
  S.last = d.id;
  S.draft = null;
  S.view = 'verdict';
  save();
  render();
}

function setScore(n) {
  const key = STEP_SCALE[S.step];
  if (!key || n < 0 || n > 4) return;
  S.draft[key] = n;
  advance();
}

function setPerm(key) {
  S.draft.perm = key;
  advance();
}

function go(view) { S.view = view; S.sheet = null; render(); }

function setPart(i) {
  S.part = i;
  S.view = i === 1 ? 'rung' : i === 2 ? 'case' : 'board';
  S.sheet = null;
  save(); render();
}

function undo() {
  S.tasks.pop();
  S.last = null;
  S.view = 'board';
  save(); render();
}

function download() {
  const blob = new Blob([JSON.stringify({ tasks: S.tasks }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'task-inventory.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------------------------------------------------------- events */
/* Hover lights a task on both grids at once; that cross-grid link is the whole
   reason the list exists. A pinned selection ignores hover so the facilitator
   can point at something and then take their hand off the mouse. */
document.addEventListener('mouseover', e => {
  if (S.pinned || S.view !== 'board') return;
  const el = e.target.closest('[data-id]');
  const id = el ? el.dataset.id : null;
  if (id !== S.sel) select(id, false);
});
document.addEventListener('mouseout', e => {
  if (S.pinned || S.view !== 'board') return;
  const el = e.target.closest('[data-id]');
  if (el && !e.relatedTarget?.closest?.('[data-id]')) clearSel();
});

document.addEventListener('click', e => {
  const hit = sel => e.target.closest(sel);

  /* Click a dot or a row to pin it; click it again, or click empty plot space,
     to let go. Checked before everything else so a dot inside the board does
     not fall through to the view handlers below. */
  if (S.view === 'board' && !S.sheet) {
    const marked = hit('[data-id]');
    if (marked) {
      const id = marked.dataset.id;
      if (S.pinned && S.sel === id) clearSel(); else select(id, true);
      return;
    }
    if (hit('.plot-wrap') || hit('.task-list')) { clearSel(); return; }
  }

  if (hit('[data-closesheet]') || (e.target.matches('[data-sheet]'))) { S.sheet = null; return render(); }

  /* The bottom strip, which is clickable as well as keyed. */
  const act = hit('[data-act]');
  if (act) {
    switch (act.dataset.act) {
      case 'new':       return startCapture();
      case 'part0':     return setPart(0);
      case 'part1':     return setPart(1);
      case 'part2':     return setPart(2);
      case 'questions': S.sheet = 'questions'; return render();
      case 'export':    S.sheet = 'export';    return render();
    }
  }
  if (hit('[data-copy]')) {
    const txt = exportText();
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    else { const p = $('#exp'); if (p) { const r = document.createRange(); r.selectNode(p);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('copy'); } }
    const b = hit('[data-copy]'); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400);
    return;
  }
  if (hit('[data-download]')) return download();
  if (hit('[data-reset]')) {
    if (confirm(RESET_CONFIRM)) { S.tasks = []; S.last = null; S.sheet = null; S.view = 'board'; save(); render(); }
    return;
  }

  /* Switching function must not throw away what has already been typed. */
  const seedFn = hit('[data-seedfn]');
  if (seedFn) { readFields(); S.seedFn = +seedFn.dataset.seedfn; return render(); }

  const seed = hit('[data-seed]');
  if (seed) {
    const s = SEEDS[S.seedFn].tasks[+seed.dataset.seed];
    readFields();
    S.draft.task = s[0]; S.draft.owner = s[1]; S.draft.rung = s[2];
    return render();
  }
  const rung = hit('[data-rung]');
  if (rung) { readFields(); S.draft.rung = rung.dataset.rung; return render(); }

  const score = hit('[data-score]');
  if (score) return setScore(+score.dataset.score);

  const perm = hit('[data-perm]');
  if (perm) return setPerm(perm.dataset.perm);

  if (hit('[data-next]')) return advance();
  if (hit('[data-back]')) return back();
  if (hit('[data-cancel]')) { S.view = 'board'; S.draft = null; return render(); }
  if (hit('[data-new]')) return startCapture();
  if (hit('[data-board]')) return go('board');
  if (hit('[data-undo]')) return undo();
});

document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = e.target.tagName === 'INPUT';

  if (e.key === 'Escape') {
    e.preventDefault();
    if (S.sheet) { S.sheet = null; return render(); }
    /* Let go of a pinned dot before leaving the view — otherwise the one key
       that means "undo that" would jump the board out from under the room. */
    if (S.sel) return clearSel();
    if (S.view === 'capture') return back();
    return go('board');
  }
  if (S.sheet) return;

  if (S.view === 'board' && (e.key === 'ArrowDown' || e.key === 'ArrowUp' ||
                             e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    return stepSel(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    if (S.view === 'capture' && S.step === 0) return advance();
    if (S.view === 'verdict') return startCapture();
    if (S.view !== 'capture') return startCapture();
    return;
  }

  if (typing) return;

  if (S.view === 'capture' && STEP_SCALE[S.step] && /^[0-4]$/.test(e.key)) {
    e.preventDefault(); return setScore(+e.key);
  }
  if (S.view === 'capture' && S.step === 5 && /^[1-3]$/.test(e.key)) {
    e.preventDefault(); return setPerm(PERMS[+e.key - 1].key);
  }

  switch (e.key.toLowerCase()) {
    case 'n': e.preventDefault(); return startCapture();
    case 'b': e.preventDefault(); return go('board');
    case 'r': e.preventDefault(); return go('rung');
    case 'c': e.preventDefault(); return go('case');
    case 'e': e.preventDefault(); S.sheet = 'export'; return render();
    case '?': case '/': e.preventDefault(); S.sheet = 'questions'; return render();
    case '1': e.preventDefault(); return setPart(0);
    case '2': e.preventDefault(); return setPart(1);
    case '3': e.preventDefault(); return setPart(2);
  }
});

/* ---------------------------------------------------------------- boot */
load();
renderKeys();
render();

/* Check the funnel without clicking through it. Six calls, six verdicts:
     __t(4, 4, 3, 2, 'clear')   → appears   (shortlisting CVs — the trap)
     __t(3, 4, 0, 4, 'clear')   → now
     __t(3, 3, 4, 4, 'clear')   → loop
     __t(4, 4, 1, 4, 'blocked') → blocked
     __t(4, 1, 1, 3, 'clear')   → immature  (online healthcare)
     __t(1, 4, 0, 4, 'clear')   → notworth */
window.__t = (roi, maturity, harm, explain, perm) =>
  verdictOf({ roi, maturity, harm, explain, perm: perm || 'clear' });
