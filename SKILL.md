---
name: learning-path-generator
description: >
  Generates a complete, structured learning plan for any technical topic as a
  polished interactive HTML file with progress tracking and optional Cloudflare
  deployment. Use this skill whenever the user asks to learn a tool, technology,
  platform, or methodology — even if phrased casually ("I want to get good at X",
  "help me study Y", "build me a course on Z", "create a training plan for X",
  "make a curriculum for X"). Always use this skill for learning plan requests
  rather than writing a plain text outline. The output is an interactive HTML
  file broken into phases and weeks, with curated resources (docs, videos,
  YouTube), hands-on exercises, milestones, and per-item progress checkboxes
  that sync to Cloudflare KV via a bundled Worker.
---

# Learning Path Generator

Generates a production-quality interactive learning plan for any technical topic.
Output: a downloadable HTML file + optional Cloudflare Worker for progress sync.

---

## Step 1 — Elicit requirements

Use `ask_user_input_v0` with these three questions before doing anything else.
Do not skip — answers directly shape the number of weeks, depth, and resource mix.

```
Q1 (single_select): Experience level with this topic or similar tools?
  Options: Complete beginner | Some exposure, no hands-on | Intermediate – built things | Advanced – filling gaps

Q2 (multi_select): Primary goals? (pick all that apply)
  Options vary by topic — always include at least:
  - General proficiency / day-to-day use
  - Enterprise / production use cases
  - Prepare for certification (if cert exists)
  - Support customers / field engineering / consulting

Q3 (single_select): Time available per week?
  Options: 1–2 hours | 3–5 hours | 5–10 hours | Intensive bootcamp
```

---

## Step 2 — Research resources

**Always web_search before writing content.** Do not rely on training-data knowledge
for resources — links go stale and new material ships constantly.

Run these searches in parallel (4–6 searches):

| What to find | Search pattern |
|---|---|
| Official docs / learning hub | `[topic] official documentation learning 2025` |
| ExperienceLeague (Adobe topics) | `[topic] site:experienceleague.adobe.com tutorials` |
| Certification guide | `[topic] certification exam guide 2025` |
| YouTube tutorials | `"[topic]" YouTube tutorial beginner advanced 2024 2025` |
| YouTube playlist | `"[topic]" YouTube playlist full course site:youtube.com` |
| Community / blog | `[topic] best practices blog tutorial advanced` |

Collect at minimum:
- 2–3 official doc links per week
- 1–2 YouTube videos per week (use red **YT** badge)
- 1 certification resource if a cert exists (use purple **Cert** badge)
- Community / blog links for advanced weeks

See `references/research-guide.md` for topic-type-specific search strategies
(Adobe products, cloud platforms, programming languages, DevOps tools, etc.)

---

## Step 3 — Design the plan structure

Map experience level + goals + time to a week/phase count:

| Experience | Time/week | Total weeks |
|---|---|---|
| Beginner | 1–2 hrs | 12–14 |
| Beginner | 3–5 hrs | 10–12 |
| Some exposure | 3–5 hrs | 8–10 |
| Some exposure | 5–10 hrs | 6–8 |
| Intermediate | 3–5 hrs | 6–8 |
| Advanced | any | 4–6 |

**Always use 5 phases** regardless of total week count:

| Phase | Purpose | Typical weeks |
|---|---|---|
| P1 Foundation | Core concepts, vocabulary, UI/tooling walkthrough | 2 |
| P2 Core Skills | The most-used daily patterns; data, logic, error handling | 2–3 |
| P3 Integration | Connecting to real systems; APIs, platform-specific connectors | 2 |
| P4 Advanced | Performance, governance, design patterns, scale | 1–2 |
| P5 Mastery | Cert prep, peer review, portfolio/scenario library | 1 |

Adjust phase names to suit the topic (e.g. P3 might be "Cloud Deployment" or
"AEM Integration" or "Testing & CI/CD" depending on the subject).

Each week must include:
- **Topics** — 4–7 bullet points, concrete and actionable
- **Resources** — 3–6 links, typed with source badges (see below)
- **Hands-on exercise** — a specific, realistic task the learner builds or completes
- **Milestone** — one sentence: what they can now do/explain that they couldn't before

---

## Step 4 — Generate the HTML

Use `templates/base.html` as the shell. Fill in all content sections.
Read `templates/base.html` before starting — it contains the full CSS, JS
progress tracking, and component markup patterns to follow.

### Resource badge types

Always type every resource with a colour-coded badge:

| Badge | CSS class | Use for |
|---|---|---|
| ExL | `ri-exl` (red) | Adobe Experience League tutorials |
| Doc | `ri-doc` (blue) | Official product documentation |
| YT | `ri-yt` (dark red) | YouTube videos |
| Video | `ri-vid` (green) | Adobe/vendor on-demand video, webinars |
| Ext | `ri-ext` (gray) | External blogs, community, tools |
| Cert | `ri-cert` (purple) | Certification guides, practice exams |

### Content quality rules

- Every resource link must be real and verified from Step 2 searches
- Hands-on exercises must be self-contained and completable in the week's time budget
- Milestones use the pattern: "You can now [do X] — [why that matters]"
- Phase intro text explains what changes after completing it
- Week labels show estimated hours + relevant tags (`Cert domain`, `AEM`, `API`, etc.)

---

## Step 5 — Add progress tracking (always included)

The base template already includes the full progress tracking JS. It:
- Auto-injects a checkbox next to every resource link
- Adds a "Mark week complete" toggle at the bottom of each week
- Shows overall % completion bar + per-phase bars
- Syncs to a Cloudflare Worker via `fetch('/progress')` (same-origin, cookie auth)
- Falls back to localStorage when offline

No extra work needed — just use the base template and the tracking is live.

---

## Step 6 — Generate Cloudflare Worker (always offer this)

After delivering the HTML, always offer:

> "Want the Cloudflare Worker for cross-device progress sync? It's 3 commands to
> deploy and keeps your progress saved in the cloud."

If the user says yes, generate the Worker files using `templates/worker.js` and
`templates/wrangler.toml` as starting points. Package as a ZIP:

```
[topic]-learning-plan/
├── index.html          ← the learning plan
├── DEPLOY.md           ← deployment instructions
└── worker/
    ├── index.js        ← Cloudflare Worker (serves HTML + /progress API)
    └── wrangler.toml   ← Wrangler config
```

**Auth pattern (always use this — no API key in frontend):**
- Worker derives a session token server-side: `HMAC-SHA-256(API_KEY, "fusion-session-v1")`
- Sets it as `HttpOnly; SameSite=Strict; Secure` cookie on first page load
- `/progress` endpoints verify the cookie — no secret ever reaches the browser
- KV stores a single key `user-progress` → `{ checked: {}, lastUpdated: "..." }`

See `templates/worker.js` for the complete implementation.

Make sure to use a unique namespace for the KV (e.g. `learning_plan_progress`) and include instructions in `DEPLOY.md` for how to set the API key and deploy with Wrangler.
In the resources files the examples uses "fusion" as the namespace, but it should be something topic-specific to avoid collisions if multiple plans are deployed by the same user.

---

## Output checklist

Before presenting files, verify:

- [ ] All resource links were found via web search (no made-up URLs)
- [ ] Every week has: topics, resources (min 3), exercise, milestone
- [ ] At least 1–2 YouTube videos per week with correct `ri-yt` badge
- [ ] Certification resources included if a cert exists for the topic
- [ ] Phase count = 5, week count matches experience + time matrix
- [ ] HTML opens and renders without errors (no broken template tags)
- [ ] Progress tracking JS is present (from base template)
- [ ] ZIP includes DEPLOY.md if Worker files are included

---

## Delivering the output

1. Present the ZIP (or HTML alone if Worker not requested) via `present_files`
2. Give a short summary: phase overview, total weeks, cert target if applicable
3. Offer to go deeper on any phase or add topic-specific exercises
