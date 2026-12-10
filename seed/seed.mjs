// Fills a fresh IMG Forge with demo data. It only uses the gateway's public API,
// exactly like the frontend will, so it also proves the whole system works.
const API = process.env.API_URL ?? "http://localhost:8080";
const PASSWORD = process.env.SEED_PASSWORD ?? "forge-demo-123";

async function api(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${data?.error ?? text}`);
  return data;
}

// ---------- the demo content ----------

const PEOPLE = ["aarav", "diya", "riya", "aman", "sneha", "kabir"];

const PROJECTS = [
  {
    key: "CHK",
    name: "Chakra",
    description: "The IMG timetable and attendance app.",
    repo: "demo-org/chakra",
    lead: "aarav",
    mentors: ["diya"],
    devs: ["riya", "aman", "sneha"],
    tasks: [
      {
        title: "Fix login redirect loop", type: "BUG", priority: "URGENT",
        description: "Users bounce between the login page and the home page after signing in.",
        criteria: "- The state parameter is checked\n- The user returns to the page they started from\n- A test covers the redirect",
        assign: "riya", note: "Start with the state parameter, then check the redirect.",
        moves: [{ by: "riya", state: "IN_PROGRESS" }],
        comments: [
          { by: "riya", text: "Reproduced it on staging. The state cookie is dropped on the second redirect." },
          { by: "aarav", internal: true, text: "Riya is new here, keep the review gentle." },
        ],
      },
      {
        title: "Add OTP email verification", type: "FEATURE", priority: "HIGH",
        description: "New members verify their email with a six-digit code before they can sign in.",
        criteria: "- A code is emailed on sign-up\n- The code expires after 10 minutes\n- Five wrong guesses lock it",
        assign: "aman", note: "The email template is in the shared folder.",
        moves: [{ by: "aman", state: "IN_PROGRESS" }, { by: "aman", state: "IN_REVIEW" }],
        comments: [{ by: "aman", text: "Ready for review. PR is linked." }],
      },
      {
        title: "Timetable overflows on mobile", type: "BUG", priority: "MEDIUM",
        description: "On phones the timetable is cut off on the right.",
        criteria: "- The table scrolls sideways\n- Nothing is cut off",
        assign: "sneha", note: "Check the table container's CSS first.",
      },
      {
        title: "Rate limit OTP requests", type: "FEATURE", priority: "HIGH",
        description: "Stop people from requesting unlimited codes.",
        criteria: "- No more than 5 codes per hour per email",
        assign: "aman", note: "Wait for the verification task to merge before starting.",
        moves: [{ by: "aman", state: "BLOCKED" }],
        comments: [{ by: "aman", text: "Blocked until the OTP verification PR is merged." }],
      },
      {
        title: "Set up CI pipeline", type: "CHORE", priority: "MEDIUM",
        description: "Run tests, lint and build on every pull request.",
        criteria: "- Tests, lint and build run on every PR",
        assign: "riya", note: "Use GitHub Actions.",
        moves: [{ by: "riya", state: "IN_PROGRESS" }, { by: "aarav", state: "DONE" }],
      },
      { title: "Export attendance as CSV", type: "FEATURE", priority: "LOW",
        description: "Let mentors download attendance for a month.", criteria: "- A CSV downloads with one row per student" },
      { title: "Clean up unused API routes", type: "CHORE", priority: "LOW",
        description: "Remove routes nothing calls any more.", criteria: "- No dead routes remain" },
      { title: "Document the REST API", type: "DOCS", priority: "LOW",
        description: "Write down every route, with examples.", criteria: "- Every route has an example request" },
    ],
  },
  {
    key: "NB",
    name: "Noticeboard",
    description: "Notices and announcements for the whole campus.",
    repo: "demo-org/noticeboard",
    lead: "diya",
    mentors: [],
    devs: ["kabir", "sneha"],
    tasks: [
      {
        title: "Paginate notices feed", type: "FEATURE", priority: "MEDIUM",
        description: "The feed loads every notice at once and is slow.",
        criteria: "- 20 notices per page\n- Infinite scroll works",
        assign: "kabir", note: "Use cursor pagination, not offsets.",
        moves: [{ by: "kabir", state: "IN_PROGRESS" }],
        comments: [{ by: "kabir", text: "Started with the API side." }],
      },
      {
        title: "Fix attachment preview crash", type: "BUG", priority: "HIGH",
        description: "Opening a PDF attachment crashes the preview.",
        criteria: "- PDFs preview without crashing",
        assign: "sneha", note: "It only happens for files over 5 MB.",
      },
      { title: "Archive expired notices", type: "CHORE", priority: "LOW",
        description: "Hide notices once their end date passes.", criteria: "- Expired notices are hidden by default" },
    ],
  },
];

// ---------- the script ----------

const who = {};

async function main() {
  console.log(`Seeding ${API} ...`);
  for (const name of PEOPLE) {
    const r = await api("POST", "/api/auth/login", null, { email: `${name}@forge.demo`, password: PASSWORD });
    who[name] = { token: r.access_token, id: r.member.id };
  }
  const admin = who.aarav;

  const existing = await api("GET", "/api/projects", admin.token);
  if (existing.projects.some((p) => PROJECTS.some((d) => d.key === p.key))) {
    console.log("Demo projects already exist, so nothing was changed. (Clear Tracker's data to seed again.)");
    return;
  }

  let tasks = 0;
  for (const p of PROJECTS) {
    await api("POST", "/api/projects", admin.token, {
      key: p.key, name: p.name, description: p.description, github_repo: p.repo, lead_member_id: who[p.lead].id,
    });
    for (const m of p.mentors) await api("POST", `/api/projects/${p.key}/members`, admin.token, { member_id: who[m].id, role: "MENTOR" });
    for (const d of p.devs) await api("POST", `/api/projects/${p.key}/members`, admin.token, { member_id: who[d].id, role: "DEVELOPER" });

    const mentor = who[p.lead]; // the lead is a mentor of the project, so they may create and hand off
    for (const t of p.tasks) {
      const created = await api("POST", `/api/projects/${p.key}/tasks`, mentor.token, {
        title: t.title, type: t.type, priority: t.priority, description: t.description, acceptance_criteria: t.criteria,
      });
      const key = created.key;
      if (t.assign) await api("POST", `/api/tasks/${key}/handoff`, mentor.token, { developer_id: who[t.assign].id, note: t.note });
      for (const m of t.moves ?? []) await api("PATCH", `/api/tasks/${key}`, who[m.by].token, { state: m.state });
      for (const c of t.comments ?? []) {
        await api("POST", `/api/tasks/${key}/comments`, who[c.by].token, { text: c.text, visibility: c.internal ? "INTERNAL" : "PUBLIC" });
      }
      tasks++;
      console.log(`  ${key}  ${t.title}`);
    }
  }
  console.log(`Done: ${PROJECTS.length} projects, ${tasks} tasks. Sign in as any @forge.demo member with password "${PASSWORD}".`);
}

main().catch((err) => {
  if (err.cause?.code === "ECONNREFUSED") console.error(`Cannot reach the gateway at ${API}. Is it running?`);
  else console.error("Seed failed:", err.message);
  process.exit(1);
});