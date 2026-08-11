/* ============================================================================
   THE TASK INVENTORY — CONTENT
   Everything the instrument says lives here. Rewrite any string without
   touching app.js.

   The instrument exists to do one thing in front of a room: take a task a
   CHRO names out loud and run it through the three filters from session one,
   rather than letting anyone assert where it lands.

     Filter 1   return against maturity          — is it worth doing?
     Filter 2   expected harm against explainability — is it safe enough to do?
     Filter 3   politics and bargaining power    — is it allowed to happen?

   Scores are 0–4 on each of the four scales. The labels matter more than the
   numbers: they are written to be read aloud to a room, so a table can argue
   about which one is true rather than about what a 3 means.
   ============================================================================ */

/* ---------------------------------------------------------------- the session
   The spine strip carries the part you are in; `qs` opens over it on `?`.
   Questions are the brief's own, unedited — the room should recognise them. */
const PARTS = [
  { no: "Part 01", title: "Map your own task inventory",
    q: "Name one role in your organisation — any function, not only your own. Then name the six things it actually does in a week.",
    qs: [
      "Which processes in your organisation genuinely meet the AI readiness bar today, and which only appear to?",
      "How do you weigh ROI against the cost of errors when deciding whether to automate a task?",
      "What internal signals suggest a task is closer to AI transition than your leadership currently assumes?"
    ] },
  { no: "Part 02", title: "Reskilling and role redesign",
    q: "The tasks that move are done by somebody today. Look at which rung they sit on.",
    qs: [
      "Where should reskilling budgets go first, and how do you sequence this without disrupting delivery?",
      "What does the new role to manage AI actually look like inside your organisation, and who owns it?",
      "How do you communicate this shift to employees without triggering unnecessary anxiety?"
    ] },
  { no: "Part 03", title: "Making the case to the board",
    q: "This is a board slide the room built out of its own tasks. What is missing from it?",
    qs: [
      "How should CHROs frame AI-linked workforce decisions to secure board-level buy-in?",
      "What metrics show responsible, evidence-based AI adoption rather than reactive cost-cutting?",
      "How much of this is a technology conversation versus a change management one?"
    ] }
];

/* ---------------------------------------------------------------- the scales
   Four 0–4 scales. `say` is the question the facilitator reads out; it is on
   screen at the moment it is needed, which is the whole of the run sheet that
   this instrument carries. */
const SCALES = {
  roi: {
    name: "Return", hint: "if the machine did this instead",
    q: "What is this task worth doing better?",
    say: "Not “could AI do it” — what does the firm actually get. Cheaper, faster, more accurate, or more of it. If nobody would fund it, that is a nought.",
    opts: [
      "Nothing anyone would fund",
      "Marginal",
      "Real, but small",
      "Large",
      "It pays back inside the year"
    ] },
  maturity: {
    name: "Maturity", hint: "of the technology, for this task",
    q: "How well does the technology actually do this today?",
    say: "Today, on your data, in your systems — not in a demonstration and not next year. Most rooms score this two points higher than their own pilots did.",
    opts: [
      "It does not work yet",
      "Demonstrations only",
      "It works, with rework",
      "It works reliably",
      "It is standard infrastructure"
    ] },
  harm: {
    name: "Harm", hint: "when it gets it wrong, not if",
    q: "What is the damage when this one comes out wrong?",
    say: "Probability of error multiplied by what the error costs. Assume it will be wrong sometimes, because it will. Who is on the other end of that?",
    opts: [
      "Somebody laughs",
      "Rework. An hour lost",
      "A poor decision, recoverable",
      "Somebody's pay, job or record",
      "Legal, regulatory or safety"
    ] },
  explain: {
    name: "Detection", hint: "the black-box question",
    q: "Could you tell that it was wrong?",
    say: "This is the one rooms get wrong. A low error rate is no comfort if nothing in your process would ever surface the error. Ask how it gets caught, and by whom.",
    opts: [
      "No. It would never surface",
      "Only by accident",
      "On a sample, if somebody looks",
      "Yes, on every case",
      "Yes, and you can show why"
    ] }
};

/* ---------------------------------------------------------------- filter 3
   Not a scale. The third filter is not about technology at all, so it gets
   three plain answers rather than a gradient. */
const PERMS = [
  { key: "clear", label: "Clear",
    desc: "Nobody has to be persuaded. You could start on Monday and no one would stop you." },
  { key: "contested", label: "Contested",
    desc: "It happens, slowly. Somebody has to be brought along — a union, a regulator, a client, a profession, or your own managers." },
  { key: "blocked", label: "Blocked",
    desc: "It will not be allowed, and not for technical reasons. Somebody with the power to stop it will use it." }
];
const PERM_Q = "Who has to agree before this changes — and will they?";
const PERM_SAY = "Labour law, unions, licensing, professional bodies, client contracts, and plain politics. Radiology is the standard case: the capability arrived years before the permission did.";

/* ---------------------------------------------------------------- the rung
   Part two runs on this field alone. Slide 18's argument, made with the room's
   own tasks instead of a chart. */
const RUNGS = [
  { key: "entry",  label: "Entry",  sub: "First two years" },
  { key: "mid",    label: "Mid",    sub: "Doing and checking" },
  { key: "senior", label: "Senior", sub: "Judgement and ownership" }
];
const RUNG_Q = "Who does this task today?";
const RUNG_SAY = "The rung, not the person. This is the field part two runs on.";

/* ---------------------------------------------------------------- the grids */
const GRIDS = {
  a: { name: "Return against maturity", filter: "Filter 01",
       x: "Tech maturity", y: "Return",
       tl: "Wanted.<br>Not ready yet", tr: "Where things<br>actually move",
       bl: "Neither", br: "Possible.<br>Not worth it" },
  b: { name: "Harm against detection", filter: "Filter 02",
       x: "Could you tell it was wrong?", y: "Harm when wrong",
       tl: "The corner that<br>ends careers", tr: "A human stays<br>in the loop",
       bl: "Cheap errors you<br>will never find", br: "Safe to hand over" }
};

/* ---------------------------------------------------------------- verdicts
   Six outcomes. `why` explains the composition to the room; `say` is the
   facilitator's next move, which is usually a question rather than a comment.

   Marigold belongs to `appears` alone. It is the trap the session is built
   around and it should be the loudest thing on the wall. */
const VERDICTS = {
  now: {
    key: "now", label: "Moves now", colour: "var(--v-now)", solid: true,
    head: "This one moves.",
    why: "Worth doing, safe enough to do, and allowed to happen. All three filters clear, which is rarer than a room expects — most tasks fail at least one.",
    say: "So why has it not moved already? Whatever the answer is, that is the thing to fix, and it is almost never the technology." },
  loop: {
    key: "loop", label: "Moves, with a human on it", colour: "var(--v-loop)", solid: true,
    head: "It moves. A human stays on it.",
    why: "The return is there and the technology is there. The damage when it errs is not small enough to hand over, so the task becomes joint rather than transferred — which is what happens to most tasks, most of the time.",
    say: "Joint is not a lesser outcome, it is the usual one. The question is who that human is, what they are checking, and whether they still know enough to catch it." },
  appears: {
    key: "appears", label: "Only appears ready", colour: "var(--v-appears)", solid: true,
    head: "This one only looks ready.",
    why: "It clears the first filter easily — large return, mature technology — which is exactly why it gets proposed. It fails the second: the damage when it errs is real, and nothing in the process would tell you it had erred.",
    say: "This is the one that gets funded anyway. Ask the table what would have to be true about detection before they would sign it off — and whether they would build that first." },
  blocked: {
    key: "blocked", label: "Blocked, and not by technology", colour: "var(--v-blocked)", solid: true,
    head: "It would move. It will not be allowed to.",
    why: "The technology is ready and the return is real. Somebody with the power to stop it will, and no amount of capability changes that. The third filter is the one nobody puts in the business case.",
    say: "Name the person or the body. Then ask what would change their mind, and how long that takes — because that, not the model, is your timeline." },
  immature: {
    key: "immature", label: "Not yet — the technology", colour: "var(--v-cold)", solid: false,
    head: "Not yet, and that part is the technology.",
    why: "Worth doing if it worked. It does not work well enough yet on your data, in your systems, for this task. This is the smallest category on most walls and the one most rooms assume is the largest.",
    say: "Put a date on it. If nobody can say what would have to improve, it is not a plan, it is a hope." },
  notworth: {
    key: "notworth", label: "Not worth doing", colour: "var(--v-cold)", solid: false,
    head: "Capable, and not worth doing.",
    why: "The machine could take this. The return does not justify the integration, the change management or the rework — which is why capability has run so far ahead of adoption. The machine share of tasks moved from 33% to 34% in three years.",
    say: "Nothing to do here, and that is a finding. A task nobody should automate is worth as much on this wall as one that moves." }
};

/* Order the tally strip reads in — the argument runs left to right, from
   what moves to what does not. */
const TALLY_ORDER = ["now", "loop", "appears", "blocked", "immature", "notworth"];

/* ---------------------------------------------------------------- part two */
const RUNG_PANE = {
  title: "The tasks that move are somebody's job today",
  lede: "Of the tasks this room says move — now, or with a human on them — here is the rung that does them at the moment. The routine work that clears all three filters first is also the work people used to become senior by doing.",
  foot: "Reskilling money spent anywhere other than where this chart is heaviest is money spent on the part of the problem you do not have.",
  empty: "No task has cleared the first filter yet. Capture a few, then come back to this."
};

/* ---------------------------------------------------------------- part three
   Composed at run time from the room's own numbers. Each line takes the state
   and returns a sentence, or null to drop the line entirely.

   A room of twenty can easily produce a count of one in any of these
   categories, so every line has to agree in number — "1 are blocked" on a wall
   in front of CHROs is the sort of thing that gets read instead of the point. */
const pl = (n, one, many) => n === 1 ? one : many;

const CASE_LINES = [
  s => `<b>${s.total} ${pl(s.total, 'task', 'tasks')}</b> from the people in this room ${pl(s.total, 'was', 'were')} assessed against the same three filters, one at a time, out loud.`,
  s => s.now + s.loop > 0
     ? `<b>${s.now + s.loop} of them ${pl(s.now + s.loop, 'moves', 'move')}</b> — ${s.now} outright, ${s.loop} with a human kept on the output. That is the size of the actual opportunity, and it is a number, not an ambition.`
     : `<b>Not one of them clears all three filters</b> today. That is a finding worth reporting, and it is the opposite of the finding the board is expecting.`,
  s => s.appears > 0
     ? `<b>${s.appears} looked ready and ${pl(s.appears, 'was', 'were')} not.</b> ${pl(s.appears, 'It had', 'Each had')} a strong return and mature technology, and no way to tell when it had gone wrong. ${pl(s.appears, 'This is the kind', 'These are the ones')} that ${pl(s.appears, 'gets', 'get')} funded on a business case and ${pl(s.appears, 'surfaces', 'surface')} eighteen months later as an incident.`
     : null,
  s => s.blocked > 0
     ? `<b>${s.blocked} ${pl(s.blocked, 'is', 'are')} blocked by something other than technology</b> — a regulator, a client contract, a profession, or our own managers. Capability does not move ${pl(s.blocked, 'it', 'any of them')}.`
     : null,
  s => s.topRung
     ? `<b>Exposure concentrates at the ${s.topRungLabel} rung</b>: ${s.topRungN} of the ${s.now + s.loop} moving ${pl(s.now + s.loop, 'task', 'tasks')} ${pl(s.topRungN, 'is', 'are')} done there today. That is where the reskilling money goes first, and it is also the rung that produces our seniors.`
     : null,
  () => `<b>What we are asking for is not a budget for tools.</b> It is a mandate to redesign roles ahead of the technology rather than behind it, and a standard we hold ourselves to before a client's procurement questionnaire sets one for us.`
];

const CASE_PANE = {
  title: "What you would put in front of a board",
  lede: "Not a technology paper. Evidence that the exposure was assessed rather than assumed — which is the difference between responsible adoption and reactive cost-cutting, and boards can tell.",
  metricsTitle: "Metrics that show evidence rather than a headcount cut",
  metrics: [
    "Tasks assessed against tasks moved — the denominator is the discipline",
    "Error rate under human review, and the trend in it",
    "Entry-rung intake and time-to-competence, held flat or better",
    "Share of decisions affecting a person that carry a named human owner",
    "Reskilling completions tied to a redesigned role, not to a course",
    "Attrition among the people you most needed to keep"
  ],
  empty: "Capture some tasks first. This page is built out of the room's own numbers, and there is nothing in it yet."
};

/* ---------------------------------------------------------------- seeds
   Insurance against a quiet room, and the thing that tells the room what kind
   of task this instrument is for. An HR-only list would say the exercise is
   about the HR function — but a CHRO plans the workforce of the whole
   organisation, and the interesting tasks are almost never their own.

   So: eight functions, four tasks each, deliberately spanning the places work
   actually sits. Pick a function and its tasks appear. Text only and unscored;
   the room still argues every number.

   Any role can be typed instead. These exist to start the argument, not to
   bound it. Each entry is [task, whose role, which rung does it today].

   Titles are the ones an Indian org chart actually uses — executive, associate,
   assistant manager, module lead — not their Anglo equivalents, and several
   tasks are ones only an Indian firm has: GST input credit, PF queries, KYC,
   L1 triage. The room should recognise its own people on this list. */
const SEEDS = [
  { fn: "Customer service", tasks: [
    ["L1 ticket triage",                     "Service desk executive",    "entry"],
    ["Resolving a billing dispute",          "Customer care executive",   "entry"],
    ["Handling a complaint escalation",      "Service team lead",         "mid"],
    ["Quality-scoring recorded calls",       "Quality analyst",           "mid"] ] },

  { fn: "Finance", tasks: [
    ["Matching an invoice to its purchase order", "Accounts payable executive", "entry"],
    ["Reconciling GST input credit",         "Finance executive",         "entry"],
    ["Preparing the monthly close",          "Assistant manager, finance","mid"],
    ["Assessing a credit application",       "Credit analyst",            "mid"] ] },

  { fn: "Sales", tasks: [
    ["Qualifying an inbound lead",           "Inside sales executive",    "entry"],
    ["Settling a distributor's monthly claim","Sales support executive",  "entry"],
    ["Forecasting the pipeline",             "Sales operations",          "mid"],
    ["Approving a non-standard discount",    "Regional sales head",       "senior"] ] },

  { fn: "Operations", tasks: [
    ["Inspecting incoming material",         "Quality inspector",         "entry"],
    ["Investigating a delivery failure",     "Logistics executive",       "entry"],
    ["Building the shift roster",            "Plant supervisor",          "mid"],
    ["Forecasting demand for a product line","Demand planner",            "mid"] ] },

  { fn: "Technology", tasks: [
    ["Writing unit tests",                   "Associate software engineer","entry"],
    ["Triaging a production alert",          "Production support engineer","entry"],
    ["Reviewing a pull request",             "Module lead",               "mid"],
    ["Designing a system integration",       "Solution architect",        "senior"] ] },

  { fn: "Legal & risk", tasks: [
    ["Completing customer KYC checks",       "KYC analyst",               "entry"],
    ["First-pass contract redlining",        "Contracts executive",       "entry"],
    ["Reviewing a standard NDA",             "Legal counsel",             "mid"],
    ["Signing off a regulatory filing",      "Head of compliance",        "senior"] ] },

  { fn: "Marketing", tasks: [
    ["Drafting campaign copy",               "Content executive",         "entry"],
    ["Reporting campaign performance",       "Marketing analyst",         "entry"],
    ["Segmenting a customer list",           "CRM executive",             "mid"],
    ["Briefing an agency",                   "Brand manager",             "mid"] ] },

  { fn: "HR", tasks: [
    ["Shortlisting CVs against a job description", "Talent acquisition executive", "entry"],
    ["Resolving a payroll or PF query",      "HR shared services",        "entry"],
    ["Taking a grievance intake call",       "Employee relations",        "mid"],
    ["Moderating appraisal ratings",         "HR business partner",       "senior"] ] }
];

/* ---------------------------------------------------------------- the list
   The dots carry numbers; without this the numbers refer to nothing anybody in
   the room can see. The list is the key, and it is permanent so the map can be
   read without the facilitator touching anything. */
const LIST = {
  head: "The room's tasks",
  hint: "Hover one to find it on both grids · click to pin it there"
};

/* ---------------------------------------------------------------- chrome */
const EMPTY = {
  head: "Name a task and the room will place it.",
  sub: "Any role, in any function — not only your own. Not a role and not a department either: one task, the way somebody in the room would describe it to a colleague. It goes through the same three filters every time, and nobody gets to assert where it lands.",
  cta: "Press N to start"
};

const STEP_LABELS = ["The task", "Filter 01 · worth doing", "Filter 02 · safe enough", "Filter 03 · allowed"];

const FIELDS = {
  taskQ: "What is the task?",
  taskSay: "Make them say it as a verb. “Procurement” is a department; “matching an invoice to its purchase order” is a task you can actually score. Any function — the useful ones are rarely their own.",
  taskLabel: "The task, in the room's own words",
  taskPlaceholder: "Matching an invoice to its purchase order",
  ownerLabel: "Whose role it sits in",
  ownerPlaceholder: "Accounts payable executive",
  seedLabel: "Or take one from here",
  seedFnLabel: "Pick a function"
};

/* The bottom strip. Everything in CONTROLS is a real button as well as a key —
   a legend that looks like a row of controls and is not one is a trap, and a
   facilitator standing at a laptop reaches for the mouse. It also covers the
   case where the page has not got keyboard focus yet, which is otherwise a
   silent dead end: nothing on screen responds and nothing says why.

   HINTS are the context-dependent keys that cannot be buttons. They are shown
   muted and set apart, so which half answers a click is obvious. */
const CONTROLS = [
  { key: "N", label: "New task",       act: "new" },
  { key: "1", label: "The map",        act: "part0" },
  { key: "2", label: "The rungs",      act: "part1" },
  { key: "3", label: "The board case", act: "part2" },
  { key: "?", label: "Questions",      act: "questions" },
  { key: "E", label: "Export",         act: "export" }
];
const HINTS = [
  ["0–4", "score"], ["↵", "next"], ["Esc", "back"], ["↑ ↓", "walk the list"]
];

const RESET_CONFIRM = "Delete every task captured in this session? The room's map goes with it, and it cannot be recovered.";
