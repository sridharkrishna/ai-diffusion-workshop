# The Task Inventory

A projected instrument for **From Framework to Practice** — the open house on AI, tasks and
workforce planning. It takes a task a CHRO names out loud and runs it through the three
filters from the first session, in front of the room, rather than letting anyone assert
where it lands.

    Filter 1   return against maturity              is it worth doing?
    Filter 2   expected harm against explainability is it safe enough to do?
    Filter 3   politics and bargaining power        is it allowed to happen?

As tasks accumulate they build the room's own map. The closing image is twenty-odd tasks
from twenty-odd organisations with only a handful in the corner that moves.

**Live:** https://sridharkrishna.github.io/ai-diffusion-workshop/

## On the day

Open the live URL and go fullscreen. Once the page has loaded it makes no further network
requests, so the wifi can die mid-session without anything happening — but that means it has
to be loaded *before* the room fills, not while they watch.

To run it without the internet at all, from the repository root:

```bash
python3 -m http.server 8000
```

Then go to `http://localhost:8000/`.

Opening `index.html` by double-clicking also works, but browsers treat a `file://` page as an
opaque origin and some of them refuse it local storage — which is the one thing that protects
twenty captured tasks from a knocked projector cable. **Serve it.**

> **Storage is per-origin.** The published URL and `localhost:8000` keep entirely separate
> task lists. Capture tasks on one, switch to the other mid-session, and the wall goes empty
> with no way back. Pick one before you start and stay on it.

Everything is local: three files, no build step, no dependencies, no network calls. The
Google Fonts link degrades to the system stack if the venue wifi is bad; nothing else needs
the internet.

## Operating it

You will be facilitating while you type, so it is keyboard-first and one question fills the
screen at a time.

| Key | |
|---|---|
| `N` | new task |
| `0`–`4` | answer the scale on screen; it advances on its own |
| `1`–`3` | answer the permission step |
| `↵` | next |
| `↑` `↓` | walk the task list, lighting each one on both grids |
| `Esc` | let go of a selected task; then back a step; then out to the board |
| `B` `R` `C` | board · rungs · board case |
| `1` `2` `3` | jump to part one, two or three (and the view that belongs to it) |
| `?` | the three questions for the part you are in |
| `E` | export — copy as text, download JSON, or delete everything |

Capturing one task takes six screens: the task itself, then return, maturity, harm,
detection, permission. Each screen carries **the exact question to ask the room** in
marigold — that is the run sheet, at the moment you need it.

Any role, in any function. A CHRO plans the workforce of the whole organisation, and the
tasks worth arguing about are rarely in their own function — so the first screen carries a
library of thirty-two real tasks across eight functions: customer service, finance, sales,
operations, technology, legal and risk, marketing, HR. Pick a function and its tasks appear;
one click fills the task, the role and the rung. They arrive unscored, so the room still
argues every number.

The titles are the ones an Indian org chart uses — executive, associate, assistant manager,
module lead — and several tasks exist only here: GST input credit, PF queries, KYC, L1
triage. The room should recognise its own people on that list.

## Reading the map

The dots are numbered and the list down the right is the key, so the room can work out which
is which without anyone driving.

Hover a dot or a list row and that task lights up on **both** grids at once while the rest of
the map drops back. That link is the point: it is the only way to show that one task sits in
*where things actually move* on the first filter and in *the corner that ends careers* on the
second. Clicking pins it, so you can point at something and then take your hand off the
mouse — click again or press `Esc` to let go. `↑` `↓` walk the list in capture order, which is
the easy way to take a room through the whole map.

A pinned row expands to show whose role the task sits in, its verdict, and the four scores
that put it there — the answer to "why did it land in that corner?", in the place people are
already looking.

About twelve tasks fit the list without scrolling on a 1920×1080 projection; beyond that the
list scrolls inside its own column and the arrow keys scroll it for you. Part one is designed
to harvest eight to twelve, so that is usually enough — but if you expect a big room to feed
you twenty, know that the last few will be below the fold.

## The three parts

The instrument follows the session rather than leading it.

| | Part | What is on the wall |
|---|---|---|
| `1` | Map your own task inventory | The two grids, filling up |
| `2` | Reskilling and role redesign | The rung view — which rung does the moving tasks today |
| `3` | Making the case to the board | The aggregate, written the way a board wants it |

## The six verdicts

| Verdict | What it means |
|---|---|
| **Moves now** | All three filters clear. Rarer than a room expects |
| **Moves, with a human on it** | Filter 1 clears, the harm is real but detectable. The usual outcome |
| **Only appears ready** | Filter 1 clears comfortably and nothing would ever surface the error |
| **Blocked, and not by technology** | It would move. Somebody with the power to stop it will |
| **Not yet — the technology** | Worth doing if it worked. It does not, yet |
| **Not worth doing** | Capable, and the return does not justify it |

**Only appears ready** is the one the session is built around, and the only thing on the wall
in marigold. Shortlisting CVs lands there — large return, mature technology, somebody's job
at stake, checked on a sample if anybody looks.

Filter one deliberately does not let return and maturity trade off against each other. A
large return cannot compensate for technology that only demonstrates: online healthcare has
the returns and not the maturity, and it does not deploy. Both have to reach 2 before the
sum is looked at.

## Files

```
index.html    shell — links the stylesheet and the two scripts
styles.css    Takshashila design tokens, then a projector type scale
content.js    every string, every scale label, the seeds and the verdicts   ← edit this one
app.js        state, the funnel, plotting, persistence, keyboard
```

The tokens are the same ones as
[Prove Them Wrong](https://github.com/sridharkrishna/prove-them-wrong) — wine `#620d3c` and
marigold `#f1a222`, Inter and Roboto Mono, hairlines, no radius and no shadow — copied rather
than shared, so the two cannot break each other.

The type scale is the one real departure. That game is read on a laptop at arm's length; this
is read off a wall from the back of a room, so everything the room reads is clamped to cap
around 16–28px at a 1920-wide projection. Operator chrome — the key legend, the hints, the
seed list — stays deliberately small.

To check the funnel without clicking through it, open the console:

```js
__t(4, 4, 3, 2, 'clear')   // → appears   (shortlisting CVs — the trap)
__t(3, 4, 0, 4, 'clear')   // → now
__t(3, 3, 4, 4, 'clear')   // → loop
__t(4, 4, 1, 4, 'blocked') // → blocked
__t(4, 1, 1, 3, 'clear')   // → immature  (online healthcare)
__t(1, 4, 0, 4, 'clear')   // → notworth
```

Changing any threshold moves which tasks land where, so re-run those six.

Sridhar Krishna, The Takshashila Institution.
