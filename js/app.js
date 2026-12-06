import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

let LINK = (location.hash.match(/type=(\w+)/) || [])[1]; // signup, email_change, recovery...
LINK = ["email_change", "recovery", "invite"].includes(LINK) ? LINK : null;
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const app = document.querySelector("#app");
const $ = (s) => document.querySelector(s);
const SEAL = "assets/seal.jpeg";
// Source: CHMSU "1st Semester AY 2026-2027 Enrollment Schedule for Undergraduate Programs"
// UPDATE THESE EACH TERM when the Registrar posts a new schedule
const FEE = "PHP 125.00";
const NEW_TERM = "1st Semester, AY 2027-2028"; // term for incoming first-year students and transferees (update each year)
const CONT_TERM = "2nd Semester, AY 2026-2027"; // fallback if a student record has no semester / school year
const TBA = "To be announced by the Registrar";

const OTHER =
  "your campus enrollment area (check your campus announcements for the venue)";
const CAMPUSES = [
  {
    name: "Talisay (Main) Campus",
    short: "Talisay",
    place: "Talisay City",
    period: TBA,
    venue: "the One-Stop-Shop, Function Hall, 3rd Floor, ETG Building",
    programs: [
      ["BS Information Systems", "College of Computer Studies"],
      [
        "BS Hospitality Management",
        "College of Business Management and Accountancy",
      ],
      ["BS Entrepreneurship", ""],
      ["Bachelor of Elementary Education", "College of Education"],
      ["Bachelor of Early Childhood Education", "College of Education"],
      ["BA English Language", "College of Arts and Sciences"],
      ["BA Social Science", "College of Arts and Sciences"],
      ["Bachelor of Public Administration", "College of Arts and Sciences"],
      ["BS Applied Mathematics", "College of Arts and Sciences"],
      ["BS Psychology", "College of Arts and Sciences"],
      ["BS Civil Engineering", "College of Engineering"],
    ],
  },
  {
    name: "Alijis Campus",
    short: "Alijis",
    place: "Bacolod City",
    period: TBA,
    venue: OTHER,
    programs: [
      ["BS Information Systems", "College of Computer Studies"],
      ["BS Information Technology", "College of Computer Studies"],
      ["BS Computer Engineering", "College of Engineering"],
      ["BS Electronics Engineering", "College of Engineering"],
      [
        "Bachelor of Technical Vocational Teacher Education",
        "College of Education",
      ],
      ["BS Industrial Technology", "College of Industrial Technology"],
    ],
  },
  {
    name: "Binalbagan Campus",
    short: "Binalbagan",
    place: "Binalbagan, Negros Occidental",
    period: TBA,
    venue: OTHER,
    programs: [
      ["BS Information Technology", "College of Computer Studies"],
      ["Bachelor of Elementary Education", "College of Education"],
      [
        "BS Business Administration, Financial Management",
        "College of Business Management and Accountancy",
      ],
    ],
  },
  {
    name: "Fortune Towne Campus",
    short: "Fortune Towne",
    place: "Bacolod City",
    period: TBA,
    venue: OTHER,
    programs: [
      ["BS Information Systems", "College of Computer Studies"],
      [
        "BS Business Administration, Financial Management",
        "College of Business Management and Accountancy",
      ],
    ],
  },
];
const cp = () => {
  const x = (st.enr?.campus || st.profile?.campus || "").toLowerCase();
  return CAMPUSES.find((c) => x.includes(c.short.toLowerCase())) || CAMPUSES[0];
};
const FLOW = {
  apply: ["campus", "type", "info", "photo", "confirm"],
  enroll: ["reg", "gui", "med", "review"],
  continuing: ["reg", "med", "review"],
};
const LABEL = {
  campus: "Campus",
  type: "Admission",
  info: "Info",
  photo: "Photo",
  confirm: "Confirm",
  reg: "Registrar",
  gui: "Guidance",
  med: "Medical",
  review: "Review",
};
const TYPES = {
  freshman: "Incoming First-Year",
  transferee: "Transferee",
  continuing: "Continuing Student",
};
const OFFICE = {
  photo: "Application Photo",
  reg: "Registrar's Office",
  gui: "Guidance Services",
  med: "Medical Services",
};

const st = {
  screen: "boot",
  user: null,
  profile: null,
  enr: null,
  docs: [],
  anon: false,
  pending: "",
  recovery: false,
  linked: false,
  slots: null,
  booking: null,
  enrBooking: null,
  slotsErr: false,
};
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
// A student last in "2nd Year, 1st Semester" enrolls for "2nd Year, 2nd Semester"; after a 2nd semester they move up a year.
function nextTerm(p) {
  const y = parseInt(p?.year_level),
    a = parseInt(String(p?.school_year || "")),
    second = /2/.test(p?.semester || "");
  if (!y || !a || !p?.semester) return null;
  const ny = second ? y + 1 : y,
    ns = second ? "1st" : "2nd",
    na = second ? a + 1 : a;
  return {
    year: `${ORD[ny - 1] || ny + "th"} Year`,
    term: `${ns} Semester, AY ${na}-${na + 1}`,
  };
}
const nt = () => (st.linked ? nextTerm(st.profile) : null);
const termNow = () => (st.linked ? nt()?.term || CONT_TERM : NEW_TERM);
const termShow = () => st.enr?.term || termNow();
const yearShow = () =>
  st.linked || st.enr?.type === "continuing"
    ? st.enr?.info?.year_level || nt()?.year || st.profile?.year_level || "-"
    : st.enr?.type === "transferee"
      ? "To be assigned"
      : "1st Year";
const stage = () => st.enr?.stage || "applying";
const flow = () =>
  st.enr?.type === "continuing"
    ? FLOW.continuing
    : stage() === "qualified"
      ? FLOW.enroll
      : FLOW.apply;
const groups = () => flow().filter((k) => OFFICE[k]);
const has = (k) => st.docs.some((d) => d.kind === k);

/* what each office asks for (CHMSU AY 2026-2027 requirements) */
function items(g) {
  const i = st.enr.info || {},
    c = st.enr.type === "continuing",
    t = st.enr.type === "transferee";
  const ls = i.irregular
    ? [["ls", "Loading Slip", "From your Program Chair (irregular students)"]]
    : [];
  return {
    reg: c
      ? [
          [
            "clr",
            "Accomplished Clearance Form",
            "Clearance form is issued at the Registrar's Office",
          ],
          ["sid", "Student ID or last term's Enrollment Form", "Photo or scan"],
          ...ls,
        ]
      : [
          [
            "rc",
            t
              ? "Transfer Credential and Transcript of Records"
              : "Report Card (SHS) or Certificate of Rating (ALS)",
            t ? "Photocopy of TOR" : "Original to be submitted",
          ],
          [
            "gm",
            "Certificate of Good Moral Character",
            "Original to be submitted",
          ],
          ["bc", "PSA/NSO Birth Certificate", "Two photocopies required"],
          ...(i.married
            ? [
                [
                  "mc",
                  "PSA/NSO Marriage Certificate",
                  "Two photocopies, married female applicants",
                ],
              ]
            : []),
          ["p2", "2x2 ID Picture", "Name written at the back"],
          ...ls,
        ],
    photo: [
      ["p2", "2x2 ID Picture", "Clear photo of your face, plain background"],
    ],
    gui: [
      ["g2", "2x2 ID Picture", "One copy for Guidance"],
      ["sii", "Student Individual Inventory (SII)", "Filled-out form"],
    ],
    med: [
      ["xr", "Chest X-Ray Result", "Taken within the last 6 months"],
      ["mcert", "Medical Certificate", "Signed by a licensed physician"],
      ...(c ? [] : [["p1", "1x1 ID Picture", "Recent photo"]]),
    ],
  }[g];
}
const missing = () =>
  groups().flatMap((g) =>
    items(g)
      .filter((x) => !has(x[0]))
      .map((x) => x[1]),
  );
const bring = () =>
  st.enr.type === "continuing"
    ? [`${FEE} insurance fee`, "Original documents listed above"]
    : [
        "One long brown envelope",
        "One long cream/white folder",
        ...(cp().short === "Binalbagan"
          ? ["One long plastic folder (Binalbagan Campus only)"]
          : []),
        `${FEE} insurance fee`,
        "Medical Health Form (issued at the Medical Clinic)",
        "Your own photocopies of the first three Registrar documents",
      ];

/* ---------- data layer ---------- */
async function loadEnrollment() {
  let q = sb
    .from("enrollments")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1);
  if (st.linked) q = q.eq("term", termNow());
  const { data } = await q;
  st.enr = data?.[0] || null;
  st.docs = [];
  if (st.enr) {
    const r = await sb
      .from("documents")
      .select("*")
      .eq("enrollment_id", st.enr.id);
    st.docs = r.data || [];
  }
  await loadBooking();
}
async function createEnrollment() {
  for (let n = 0; n < 3; n++) {
    const reference = `CHMSU-${new Date().getFullYear()}-${Math.floor(Math.random() * 90000 + 10000)}`;
    const { data, error } = await sb
      .from("enrollments")
      .insert({
        reference,
        term: termNow(),
        info: st.anon
          ? {}
          : { year_level: nt()?.year || st.profile?.year_level || null },
        campus: st.anon ? null : cp().name,
        type: st.anon ? "freshman" : "continuing",
        program: st.anon ? null : st.profile?.program,
      })
      .select()
      .single();
    if (!error) {
      st.enr = data;
      st.docs = [];
      return;
    }
    if (error.code === "23503") {
      await sb.auth.signOut();
      st.user = st.profile = st.enr = null;
      st.anon = false;
      go("login");
      toast("Your session expired. Please start again.");
      throw error;
    }
    if (error.code !== "23505") throw error;
  }
  throw new Error("Could not generate a reference number");
}
async function save(patch) {
  const { data, error } = await sb
    .from("enrollments")
    .update(patch)
    .eq("id", st.enr.id)
    .select()
    .single();
  if (error) {
    toast("Could not save. Check your connection.");
    throw error;
  }
  st.enr = data;
}
const saveInfo = (p) => save({ info: { ...(st.enr.info || {}), ...p } });

/* ---------- admission test booking ---------- */
const STAGES = [
  ["reserved", "Slot reserved"],
  ["exam_taken", "Exam taken"],
  ["screening", "Program screening"],
  ["qualified", "Qualified to enroll"],
];
// Source: CHMSU Admission Test Guide. Edit each year.
const EXAM_BRING = [
  "Printed copy or screenshot of this receipt (show it to the proctor)",
  "Your Learner's Reference Number (LRN)",
  "Two (2) 2x2 ID pictures and glue",
  "Black ballpen, pencil and eraser",
  "Water tumbler",
];
const EXAM_NOTES = [
  "The application form is handed out and filled out at the venue. Wait for the proctor's instructions before answering.",
  "Your room is posted on this receipt page. Check it again before your exam date.",
  "Your schedule is assigned automatically and is final. It cannot be changed.",
];
const fmtDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
const fmtTime = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
function qrImg(text) {
  try {
    const q = window.qrcode(0, "M");
    q.addData(text);
    q.make();
    return `<img src="${q.createDataURL(4, 0)}" alt="QR code for ${esc(text)}" />`;
  } catch {
    return "";
  }
}
async function loadSlots(kind = "exam") {
  const { data, error } = await sb.rpc("exam_slots_open", {
    p_campus: st.enr?.campus,
    p_kind: kind,
  });
  st.slotsErr = !!error;
  st.slots = error ? [] : data || [];
}
async function loadBooking() {
  st.booking = st.enrBooking = null;
  if (!st.enr) return;
  const { data } = await sb
    .from("exam_bookings")
    .select("*, exam_slots(*)")
    .eq("enrollment_id", st.enr.id)
    .eq("status", "reserved");
  const rows = data || [];
  st.booking = rows.find((r) => (r.kind || "exam") === "exam") || null;
  st.enrBooking = rows.find((r) => r.kind === "enrollment") || null;
}
async function bookSlot(kind = "exam") {
  const { error } = await sb.rpc("book_next_exam_slot", {
    p_enrollment: st.enr.id,
    p_kind: kind,
  });
  if (error) {
    const none = /no_slots/.test(error.message || "");
    if (kind === "exam" && none) {
      st.slots = null;
      toast("No open schedule is available right now. Please check back later.");
      go("confirm");
    } else if (none) toast("No enrollment day is open yet. Please check back later.");
    else toast("Could not get your schedule. Check your connection and try again.");
    throw error;
  }
  await loadEnrollment();
}
function schedBlock(b, roomNote) {
  const x = b?.exam_slots;
  if (!x) return "";
  const room = b.room || x.room || roomNote;
  return `<div class="exam"><dl><dt>Date</dt><dd>${fmtDate(x.slot_date)}</dd><dt>Time</dt><dd>${fmtTime(x.start_time)} - ${fmtTime(x.end_time)}</dd><dt>Venue</dt><dd>${esc(x.venue)}</dd><dt>Room</dt><dd>${esc(room)}</dd></dl><div class="qr">${qrImg(st.enr.reference)}<small>${esc(st.enr.reference)}</small></div></div>`;
}
async function advance(to) {
  await save({ step: Math.max(st.enr.step, flow().indexOf(to)) });
  go(to);
}

/* ---------- ui helpers ---------- */
const I = {
  back: "m15 18-6-6 6-6",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  check: "m5 12 4 4L19 6",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h6",
};
const ic = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>`;
const esc = (s = "") =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function toast(m) {
  const t = $("#toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), 3500);
}
function busy(b, on, label) {
  if (!b) return;
  b.disabled = on;
  if (label) b.textContent = on ? "Please wait..." : label;
}
const top = (t, back) =>
  `<header class="top">${back ? `<button class="back" data-go="${back}" aria-label="Go back">${ic("back")}</button>` : ""}<h1>${t}</h1></header>`;
const stepper = (n) =>
  `<nav class="steps" aria-label="Progress">${flow()
    .map(
      (k, i) =>
        `<div class="step ${i < n ? "done" : i === n ? "on" : ""}"><i>${i < n ? ic("check") : i + 1}</i>${LABEL[k]}</div>`,
    )
    .join("")}</nav>`;
const field = (id, label, type = "text", ph = "", val = "") =>
  `<label class="field" id="f-${id}"><span>${label}</span><input id="${id}" type="${type}" placeholder="${ph}" value="${esc(val)}" /></label>`;
const chk = (id, label, on, act = "") =>
  `<label class="chk"><input type="checkbox" id="${id}" ${act ? `data-act="${act}"` : ""} ${on ? "checked" : ""} />${label}</label>`;
function flag(id, msg) {
  const f = $("#f-" + id);
  if (!f) return;
  f.classList.add("bad");
  f.querySelector("small")?.remove();
  f.insertAdjacentHTML("beforeend", `<small>${msg}</small>`);
}
const clear = () =>
  document.querySelectorAll(".field.bad").forEach((f) => {
    f.classList.remove("bad");
    f.querySelector("small")?.remove();
  });
const who = () =>
  st.enr?.info?.first
    ? `${st.enr.info.first} ${st.enr.info.last}`
    : st.profile?.full_name || "Student";
const head = (g) => {
  const n = flow().indexOf(g);
  return `${top(LABEL[g] === "Admission" ? "Admission Details" : LABEL[g], n ? flow()[n - 1] : st.anon ? "welcome" : "dashboard")}${stepper(n)}`;
};
const summaryCard = () =>
  `<div class="card kv"><div><span>Applicant</span><strong>${esc(who())}</strong></div><div><span>Type</span><strong>${TYPES[st.enr.type]}</strong></div><div><span>Year level</span><strong>${esc(yearShow())}</strong></div><div><span>Program</span><strong>${esc(st.enr.program || "-")}</strong></div><div><span>Campus</span><strong>${esc(cp().name)}</strong></div><div><span>Term</span><strong>${esc(termShow())}</strong></div></div>`;
const bullets = (a) =>
  `<ul style="margin:8px 0 0;padding-left:18px">${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const officeStatus = (g) =>
  items(g).every(
    (x) => st.docs.find((d) => d.kind === x[0])?.status === "verified",
  )
    ? ["ok", "Verified"]
    : ["", "For verification"];

function docRow(k, label, hint) {
  const d = st.docs.find((x) => x.kind === k);
  return `<div class="doc"><span class="ic">${ic("file")}</span><div><strong>${label}</strong><small>${d ? "Uploaded, awaiting verification" : hint}</small></div>${d ? `<span class="tag ${d.status === "verified" ? "ok" : ""}">${ic("check")}${d.status === "verified" ? "Verified" : "Uploaded"}</span>` : ""}<label class="up tag" style="${d ? "background:none;border:1px solid var(--line);color:var(--muted)" : ""}">${d ? "Replace" : "Upload"}<input type="file" accept=".pdf,.jpg,.jpeg,.png" data-act="file" data-kind="${k}" data-label="${esc(label)}" /></label></div>`;
}
function docScreen(g) {
  const fl = flow(),
    n = fl.indexOf(g),
    list = items(g),
    c = st.enr.type === "continuing";
  const extra =
    g === "reg"
      ? [`${FEE} insurance fee is paid on your enrollment day`]
      : g === "med"
        ? [
            c ? "" : "Get the Medical Health Form at the Medical Clinic",
            "Diagnosed with PTB? Present a certificate of treatment completion (TB-DOTS or your pulmonologist)",
          ].filter(Boolean)
        : [];
  return `${head(g)}<main class="wrap"><h2>${OFFICE[g]}</h2><p class="muted">${g === "photo" ? "Upload a clear 2x2 ID photo (JPG or PNG, up to 5 MB). It goes on your exam receipt. You still bring two printed 2x2 photos on exam day." : "Upload a clear photo or scan (PDF, JPG or PNG, up to 5 MB). This pre-checks your documents. You still bring the originals on your schedule."}</p>
  ${c && g === "reg" ? chk("irr", "I am an irregular student", st.enr.info?.irregular, "irr") : ""}<div class="list">${list.map((x) => docRow(...x)).join("")}</div>
  ${extra.length ? `<div class="notice"><strong>Good to know</strong>${bullets(extra)}</div>` : ""}<button class="btn" data-act="next" data-to="${fl[n + 1]}" ${list.every((x) => has(x[0])) ? "" : "disabled"}>CONTINUE</button></main>`;
}

function enrNotice() {
  const x = st.enrBooking?.exam_slots;
  if (x)
    return `<div class="notice" style="margin-top:14px"><strong>Your enrollment day</strong>${fmtDate(x.slot_date)}, ${fmtTime(x.start_time)} at ${esc(x.venue)}.</div>`;
  return st.linked || stage() === "qualified"
    ? `<div class="notice" style="margin-top:14px"><strong>Enrollment period: ${cp().period}</strong>Visit only on your assigned schedule at ${cp().venue}.</div>`
    : "";
}
function enrollCard(label) {
  const e = st.enr;
  if (st.linked)
    return `<h2 class="sec">Enrollment</h2><div class="card"><h3>Continuing student enrollment</h3><p class="muted" style="margin:4px 0 14px">${e ? `Reference ${esc(e.reference)} &middot; Status: <b>${esc(e.status)}</b>` : "Upload your clearance and medical requirements, then visit the One-Stop-Shop on your assigned schedule."}</p><button class="btn sm" data-act="resume">${label}</button></div>`;
  const sg = stage();
  const text = !e || sg === "applying"
    ? "Apply to get your admission test schedule, venue and what to bring."
    : sg === "qualified"
      ? "You are qualified. Upload your Registrar, Guidance and Medical requirements to finish enrollment."
      : sg === "not_qualified"
        ? "Your admission result is out. Open your receipt for details."
        : "Your exam schedule is ready. Open your receipt for the date, venue and what to bring.";
  const btn = !e ? "START APPLICATION" : sg === "applying" ? "CONTINUE APPLICATION" : sg === "qualified" ? (e.status === "draft" ? "CONTINUE ENROLLMENT" : "VIEW ENROLLMENT") : "VIEW EXAM RECEIPT";
  return `<h2 class="sec">Admission &amp; enrollment</h2><div class="card"><h3>${sg === "qualified" ? "Enrollment" : "Admission test"}</h3><p class="muted" style="margin:4px 0 14px">${e ? `Reference ${esc(e.reference)} &middot; ` : ""}${text}</p><button class="btn sm" data-act="resume">${btn}</button></div>`;
}

/* ---------- screens ---------- */
const S = {
  boot: () => `<div class="load">Loading...</div>`,
  login:
    () => `<main class="auth"><section class="brand"><img class="seal" src="${SEAL}" alt="CHMSU seal" /><h1>CARLOS HILADO MEMORIAL<br>STATE UNIVERSITY</h1><p>Talisay &middot; Alijis &middot; Binalbagan &middot; Fortune Towne</p><p>Online Enrollment</p></section>
    <section class="auth-body"><form class="card" id="login" novalidate><h2>Welcome back</h2><p class="muted">Continuing students: log in with your Student ID or email.</p>
      ${field("who", "Student ID or Email", "text", "e.g. 2023-0045")}
      <label class="field"><span>Password</span><span class="pw"><input id="pw" type="password" placeholder="Enter your password" autocomplete="current-password" /><button type="button" data-act="eye" aria-label="Show password">${ic("eye")}</button></span></label>
      <p class="err" id="err" role="alert"></p><button class="btn" type="submit">LOG IN</button><p class="center" style="margin-top:14px"><button type="button" class="link" data-go="forgot">Forgot password?</button></p><p class="center muted" style="margin-top:10px">First time logging in? <button type="button" class="link" data-go="activate">Activate your account</button></p></form>
      <div class="divider"><span>or</span></div>
      <div class="promo"><h3>New to CHMSU?</h3><p>Incoming first-year students and transferees can apply here and get an admission test schedule. No student account is needed yet.</p><button class="btn orange" data-act="freshman">APPLY AS FIRST-YEAR / TRANSFEREE</button></div>
      <p class="muted center" style="margin-top:22px;font-size:11px">&copy; 2026 CHMSU Student Information System</p></section></main>`,
  forgot: () =>
    `${top("Forgot Password", "login")}<main class="wrap"><form class="card" id="forgot" novalidate><h2>Reset password</h2><p class="muted lead">Enter your registered email and we will send a reset link.</p>${field("mail", "Email Address", "email", "yourname@email.com")}<p class="err" id="err"></p><button class="btn" type="submit">SEND RESET LINK</button></form></main>`,

  activate: () =>
    `${top("Activate Account", "login")}<main class="wrap"><form class="card" id="activate" novalidate><h2>Activate your account</h2><p class="muted lead">For currently enrolled students. Your details must match the Registrar's student record.</p>${field("sid", "Student ID", "text", "e.g. 2024-0001")}${field("sdob", "Date of Birth", "date")}${field("semail", "Email Address", "email", "name@email.com")}${field("spw", "Password (8+ characters)", "password")}${field("spw2", "Confirm Password", "password")}<p class="err" id="err" role="alert"></p><button class="btn" type="submit">ACTIVATE ACCOUNT</button></form></main>`,

  setpw: () =>
    `<main class="auth"><section class="brand"><img class="seal" src="${SEAL}" alt="CHMSU seal" /><h1>CARLOS HILADO MEMORIAL<br>STATE UNIVERSITY</h1><p>Online Enrollment</p></section><section class="auth-body"><form class="card" id="setpw" novalidate><h2>Set your password</h2><p class="muted lead">${st.recovery ? "Choose a new password for your account." : "Your email is confirmed. Choose a password so you can log in later."}</p>${field("np", "Password (8+ characters)", "password")}${field("np2", "Confirm Password", "password")}<p class="err" id="err" role="alert"></p><button class="btn" type="submit">SAVE PASSWORD</button></form></section></main>`,

  dashboard: () => {
    const p = st.profile || {},
      e = st.enr;
    const label = !e
      ? "START ENROLLMENT"
      : e.status === "draft"
        ? "CONTINUE ENROLLMENT"
        : "VIEW ENROLLMENT";
    return `<section class="hero"><div class="hero-in"><div class="bar"><div><img src="${SEAL}" alt="" />CHMSU SIS</div><button data-act="logout">Log out</button></div><p>Good day,</p><h1>${esc(p.full_name)}</h1><p>${esc(p.student_no || "")} ${p.program ? "&middot; " + esc(p.program) : ""}</p></div></section>
    <main class="wrap wide" style="margin-top:-20px"><div class="card term"><div><span>ENROLLING FOR</span><strong>${esc(yearShow())} &middot; ${esc(termShow())}</strong></div><span class="tag ok">${cp().short}</span></div>
      ${enrollCard(label)}
      ${enrNotice()}
      <h2 class="sec">Student record</h2><div class="grid">${[
        [
          "Current standing",
          [p.year_level, p.semester].filter(Boolean).join(" · ") || "-",
        ],
        ["Campus", cp().short],
        ["Standing", p.standing || "-"],
        ["Program", p.program || "-"],
      ]
        .map(
          ([a, b]) =>
            `<div class="card"><span>${a}</span><strong>${esc(b)}</strong></div>`,
        )
        .join("")}</div></main>`;
  },

  welcome:
    () => `${top("First-Year & Transferee", "login")}<main class="wrap center"><img class="seal" style="box-shadow:0 0 0 3px var(--line)" src="${SEAL}" alt="" /><p class="eyebrow">WELCOME TO CHMSU</p><h2>Apply and get your admission test schedule</h2><p class="muted lead">Your progress saves automatically, so you can leave and come back.</p>
    <div class="card kv" style="text-align:left;margin-bottom:20px">${["Choose your campus, applicant type and program", "Fill out your Student Information Sheet and upload your photo", "Get your admission test schedule (assigned automatically)", "Save your receipt: it has your schedule, venue and what to bring", "If you qualify, come back to upload your enrollment requirements"].map((t, i) => `<div><span class="num o">${i + 1}</span><strong style="flex:1;text-align:left;margin-left:12px">${t}</strong></div>`).join("")}</div>
    <div class="notice" style="text-align:left"><strong>How it works</strong>Enrollment comes after the admission test and screening. Once you qualify, you return here to finish your requirements.</div><button class="btn" data-act="resume">${st.enr ? "CONTINUE APPLICATION" : "GET STARTED"}</button></main>`,

  campus: () =>
    `${head("campus")}<main class="wrap"><h2>Choose your campus</h2><p class="muted">Pick the campus where you want to take the admission test.</p><div class="list">${CAMPUSES.map((c, i) => `<button class="pick ${st.enr.campus === c.name ? "sel" : ""}" data-act="campus" data-i="${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><strong>${c.name}</strong><small>${c.place}</small></span>${ic("check")}</button>`).join("")}</div><button class="btn" data-act="next" data-to="type" ${st.enr.campus ? "" : "disabled"}>CONTINUE</button></main>`,

  type: () => {
    const e = st.enr;
    return `${head("type")}<main class="wrap"><h2>Admission details</h2><p class="muted">Tell us who you are and the program you are applying for.</p>
    <h3 style="margin-top:20px">I am an</h3><div class="list" style="margin:10px 0">${[
      [
        "freshman",
        "Incoming First-Year",
        "Senior High School graduate or ALS completer",
      ],
      ["transferee", "Transferee", "Coming from another school"],
    ]
      .map(
        ([v, a, b]) =>
          `<button class="pick ${e.type === v ? "sel" : ""}" data-act="ptype" data-v="${v}"><span><strong>${a}</strong><small>${b}</small></span>${ic("check")}</button>`,
      )
      .join("")}</div>
    <h3 style="margin-top:20px">Program you are applying for at ${esc(cp().short)}</h3><input class="search" placeholder="Search programs" aria-label="Search programs" /><div class="list" style="margin:10px 0">${cp()
      .programs.map(
        ([n, c], i) =>
          `<button class="pick ${e.program === n ? "sel" : ""}" data-act="program" data-i="${i}"><span><strong>${n}</strong>${c ? `<small>${c}</small>` : ""}</span>${ic("check")}</button>`,
      )
      .join("")}</div>
    <button class="btn" data-act="next" data-to="info" ${e.program ? "" : "disabled"}>CONTINUE</button></main>`;
  },

  info: () => {
    const v = st.enr.info || {},
      fr = st.enr.type === "freshman";
    return `${head("info")}<main class="wrap"><h2>Student Information Sheet</h2><p class="muted lead">Use your legal name exactly as it appears on your records.</p><form class="card" id="info" novalidate>
    <div class="row">${field("first", "First Name", "text", "", v.first)}${field("middle", "Middle Name", "text", "", v.middle)}</div>${field("last", "Last Name", "text", "", v.last)}
    ${field("lrn", "Learner's Reference Number (LRN)", "text", fr ? "12 digits" : "12 digits, or N/A", v.lrn)}
    <div class="row">${field("dob", "Date of Birth", "date", "", v.dob)}${field("mobile", "Mobile Number", "tel", "09XX XXX XXXX", v.mobile)}</div>${field("email", "Email Address", "email", "name@email.com", v.email)}${field("address", "Home Address", "text", "Complete address", v.address)}
    ${chk("married", "I am a married female applicant", v.married)}${chk("irregular", "I am an irregular student (I need a loading slip)", v.irregular)}
    <button class="btn" type="submit" style="margin-top:8px">SAVE &amp; CONTINUE</button></form></main>`;
  },

  confirm: () => {
    if (!st.slots) {
      loadSlots().then(() => st.screen === "confirm" && go("confirm"));
      return `${head("confirm")}<main class="wrap"><h2>Confirm your application</h2><p class="muted">Checking available schedules...</p></main>`;
    }
    const next = st.slots.find((x) => x.seats_left > 0),
      miss = missing(),
      bad = !next || miss.length;
    return `${head("confirm")}<main class="wrap"><h2>Confirm your application</h2><p class="muted lead">Check your details. When you confirm, your admission test schedule is assigned automatically, first come, first served.</p>${summaryCard()}
    <h2 class="sec">Admission test</h2>
    ${
      next
        ? `<div class="card kv"><div><span>Earliest open batch</span><strong>${fmtDate(next.slot_date)}, ${fmtTime(next.start_time)}</strong></div><div><span>Venue</span><strong>${esc(next.venue)}</strong></div></div><p class="muted" style="margin:8px 0 0;font-size:12px">Your final schedule and room appear on your receipt. You may get a later batch if this one fills up first.</p>`
        : `<div class="notice"><strong>No open schedules</strong>${st.slotsErr ? "We could not load the schedules. Check your connection and try again." : "There are no open exam slots for this campus right now. Check back later or choose another campus."}</div><button class="btn ghost" data-go="campus">CHANGE CAMPUS</button>`
    }
    ${miss.length ? `<div class="notice"><strong>Still needed</strong>${bullets(miss)}</div>` : ""}
    <div class="card" style="margin:16px 0"><h3>Bring on exam day</h3>${bullets(EXAM_BRING)}</div>
    ${
      st.anon
        ? `<form class="card" id="acct" novalidate><h3>Save your application</h3><p class="muted">Create your account so you can log in later to see your receipt, room and results. We will email you a link to confirm your address.</p>${field("aemail", "Email Address", "email", "name@email.com", st.enr.info?.email || "")}${field("apw", "Password (8+ characters)", "password")}${field("apw2", "Confirm Password", "password")}<p class="err" id="err" role="alert"></p><button class="btn" type="submit" ${bad ? "disabled" : ""}>CREATE ACCOUNT &amp; GET MY SCHEDULE</button></form>`
        : `<button class="btn" data-act="book" ${bad ? "disabled" : ""}>GET MY SCHEDULE</button>`
    }</main>`;
  },

  admission: () => {
    const b = st.booking,
      x = b?.exam_slots,
      sg = stage(),
      ref = st.enr.reference,
      idx = STAGES.findIndex((a) => a[0] === sg),
      room = b?.room || x?.room || "To be posted on this page",
      msg =
        {
          reserved: "Your exam schedule is set. Come on your schedule with the items listed below.",
          exam_taken: "Your exam is recorded. The admissions office will release the results.",
          screening: "You moved on to program screening. Follow the instructions posted by your college.",
          qualified: "You are qualified to enroll. Upload your enrollment requirements to continue.",
          not_qualified: "Your admission result is out. Please contact the admissions office of your campus.",
        }[sg] || "";
    const track =
      idx < 0
        ? ""
        : `<ol class="track">${STAGES.map(([k, l], i) => {
            const d = i < idx || sg === "qualified";
            return `<li class="${d ? "done" : i === idx ? "on" : ""}"><i>${d ? ic("check") : i + 1}</i>${l}</li>`;
          }).join("")}</ol>`;
    return `${top("Admission Test Receipt", st.anon ? "" : "dashboard")}<main class="wrap wide">
    ${st.pending ? `<div class="notice"><strong>Confirm your email</strong>We sent a link to ${esc(st.pending)}. Open it to activate your account, then log in with that email and your password.</div>` : ""}
    <div class="no-print">${track}<div class="notice" style="${sg === "qualified" ? "border-color:var(--green);background:var(--green-light);color:var(--green-dark)" : ""}"><strong>Status</strong>${msg}</div></div>
    <article class="com"><div class="com-h"><img class="seal" src="${SEAL}" alt="" /><div><span>REPUBLIC OF THE PHILIPPINES</span><h2>CARLOS HILADO MEMORIAL STATE UNIVERSITY</h2><span>${esc(cp().name)}</span></div></div>
    <div class="com-t"><strong>ADMISSION TEST RESERVATION</strong><span class="muted">${esc(termShow())}</span></div>
    <div class="meta"><div><span>Applicant</span><strong>${esc(who())}</strong></div><div><span>Type</span><strong>${TYPES[st.enr.type]}</strong></div><div><span>Program</span><strong>${esc(st.enr.program || "-")}</strong></div><div><span>Reference</span><strong>${esc(ref)}</strong></div></div>
    ${
      x
        ? `<div class="exam"><dl><dt>Date</dt><dd>${fmtDate(x.slot_date)}</dd><dt>Time</dt><dd>${fmtTime(x.start_time)} - ${fmtTime(x.end_time)}</dd><dt>Venue</dt><dd>${esc(x.venue)}</dd><dt>Room</dt><dd>${esc(room)}</dd></dl><div class="qr">${qrImg(ref)}<small>${esc(ref)}</small></div></div>`
        : `<div class="notice"><strong>Schedule not loaded</strong>We could not load your booking details. Tap Refresh status, or check your connection.</div>`
    }
    <p style="margin-top:16px"><strong>Bring:</strong></p>${bullets(EXAM_BRING)}
    <p style="margin-top:14px"><strong>Reminders:</strong></p>${bullets(EXAM_NOTES)}
    <div class="sign"><span>Show this receipt to the proctor. It is not an Enrollment Form.</span><br><span class="stamp">${sg === "reserved" ? "RESERVED" : "ON FILE"}</span></div></article>
    <div class="no-print" style="margin-top:16px"><button class="btn" onclick="print()">PRINT / SAVE AS PDF</button>
    ${sg === "qualified" ? `<button class="btn orange" data-act="resume">CONTINUE TO ENROLLMENT</button>` : ""}
    <button class="btn ghost" data-act="refresh">REFRESH STATUS</button>
    <button class="btn ghost" ${st.anon ? 'data-act="logout"' : 'data-go="dashboard"'}>${st.anon ? "FINISH" : "GO TO DASHBOARD"}</button></div></main>`;
  },

  photo: () => docScreen("photo"),
  reg: () => docScreen("reg"),
  gui: () => docScreen("gui"),
  med: () => docScreen("med"),

  review: () => {
    const miss = missing(),
      n = flow().indexOf("review");
    return `${head("review")}<main class="wrap"><h2>Review and submit</h2><p class="muted lead">Check your details. Submitting sends your pre-enrollment to the offices for verification.</p>${summaryCard()}
    ${miss.length ? `<div class="notice"><strong>Still needed</strong>${bullets(miss)}</div>` : `<div class="notice" style="border-color:var(--green);background:var(--green-light);color:var(--green-dark)"><strong>All requirements uploaded</strong>You are ready to submit.</div>`}
    <div class="card" style="margin-bottom:16px"><h3>Bring on your enrollment day</h3>${bullets(bring())}</div>
    ${
      st.anon
        ? `<form class="card" id="acct" novalidate><h3>Save your enrollment</h3><p class="muted">Create your account so you can log in later and track your status. We will email you a link to confirm your address.</p>${field("aemail", "Email Address", "email", "name@email.com", st.enr.info?.email || "")}${field("apw", "Password (8+ characters)", "password")}${field("apw2", "Confirm Password", "password")}<p class="err" id="err" role="alert"></p><button class="btn" type="submit" ${miss.length ? "disabled" : ""}>CREATE ACCOUNT &amp; SUBMIT</button></form>`
        : `<button class="btn" data-act="submit" ${miss.length ? "disabled" : ""}>SUBMIT ENROLLMENT</button>`
    }</main>`;
  },

  summary: () => {
    const b = st.enrBooking,
      x = b?.exam_slots;
    return `${top("Enrollment Schedule")}<main class="wrap"><div class="ok-mark">${ic("check")}</div><p class="eyebrow center">REQUIREMENTS SUBMITTED</p><h2 class="center">${x ? "Your enrollment day is set" : "Your requirements are in"}</h2><p class="muted center">You are not enrolled yet. ${x ? "Visit the university on your schedule to finish." : "Your schedule appears here once an enrollment day is open."}</p>
    ${st.pending ? `<div class="notice"><strong>Confirm your email</strong>We sent a link to ${esc(st.pending)}. Open it to activate your account, then log in with that email and your password.</div>` : ""}
    <div class="ref"><span>ENROLLMENT REFERENCE</span><strong>${esc(st.enr.reference)}</strong></div>${summaryCard()}
    <h2 class="sec">Enrollment day</h2>
    ${
      x
        ? schedBlock(b, "To be posted on this page")
        : `<div class="notice"><strong>No schedule yet</strong>There is no open enrollment day for ${esc(cp().short)} right now.</div><button class="btn ghost" data-act="enrbook">GET MY SCHEDULE</button>`
    }
    <h2 class="sec">Office verification</h2><div class="card kv">${groups()
      .map((g) => {
        const [c, t] = officeStatus(g);
        return `<div><span>${OFFICE[g]}</span><span class="tag ${c}">${t}</span></div>`;
      })
      .join("")}</div>
    <h2 class="sec">Bring on your enrollment day</h2><div class="card">${bullets(bring())}<p class="muted" style="margin-top:10px">The Registrar releases your Enrollment Form there.</p></div>
    <button class="btn" style="margin-top:18px" data-go="slip">VIEW PRE-ENROLLMENT SLIP</button><button class="btn ghost" ${st.anon ? 'data-act="logout"' : 'data-go="dashboard"'}>${st.anon ? "FINISH" : "GO TO DASHBOARD"}</button></main>`;
  },

  slip: () => `${top("Pre-Enrollment Slip", "summary")}<main class="wrap wide"><article class="com"><div class="com-h"><img class="seal" src="${SEAL}" alt="" /><div><span>REPUBLIC OF THE PHILIPPINES</span><h2>CARLOS HILADO MEMORIAL STATE UNIVERSITY</h2><span>${esc(cp().name)}</span></div></div>
    <div class="com-t"><strong>PRE-ENROLLMENT SLIP</strong><span class="muted">${esc(termShow())}</span></div>
    <div class="meta"><div><span>Applicant</span><strong>${esc(who())}</strong></div><div><span>Type</span><strong>${TYPES[st.enr.type]}</strong></div><div><span>Year level</span><strong>${esc(yearShow())}</strong></div><div><span>Program</span><strong>${esc(st.enr.program || "-")}</strong></div><div><span>Reference</span><strong>${esc(st.enr.reference)}</strong></div></div>
    <table><thead><tr><th>Office</th><th>Status</th></tr></thead><tbody>${groups()
      .map(
        (g) => `<tr><td>${OFFICE[g]}</td><td>${officeStatus(g)[1]}</td></tr>`,
      )
      .join("")}</tbody></table>
    ${schedBlock(st.enrBooking, "To be posted")}<p style="margin-top:16px"><strong>Bring:</strong></p>${bullets(bring())}<p class="muted" style="margin-top:14px">Present this slip at ${st.enrBooking?.exam_slots?.venue || cp().venue} on ${st.enrBooking?.exam_slots ? fmtDate(st.enrBooking.exam_slots.slot_date) + ", " + fmtTime(st.enrBooking.exam_slots.start_time) : "your assigned schedule"}.</p>
    <div class="sign"><span>This is not an Enrollment Form. The Enrollment Form is released by</span><strong>Office of the University Registrar</strong><br><span class="stamp">${st.enr.status === "approved" ? "VERIFIED" : "FOR VERIFICATION"}</span></div></article>
    <div class="no-print" style="margin-top:16px"><button class="btn" onclick="print()">PRINT SLIP</button></div></main>`,
};

/* ---------- navigation ---------- */
function go(screen) {
  st.screen = screen;
  app.innerHTML = (S[screen] || S.login)();
  scrollTo(0, 0);
  const n = st.enr ? flow().indexOf(screen) : -1,
    m = app.querySelector("main.wrap");
  if (n >= 0 && m)
    m.insertAdjacentHTML(
      "afterbegin",
      `<p class="eyebrow">STEP ${n + 1} OF ${flow().length}</p>`,
    );
}
async function enter() {
  const {
    data: { session },
  } = await sb.auth.getSession();
  st.user = session?.user || null;
  st.anon = !!st.user?.is_anonymous;
  if (!st.user) return go("login");
  if (LINK) {
    st.recovery = LINK === "recovery";
    LINK = null;
    return go("setpw");
  }
  if (st.anon) {
    await loadEnrollment();
    return go("login");
  }
  const { data } = await sb
    .from("profiles")
    .select("*")
    .eq("id", st.user.id)
    .maybeSingle();
  st.linked = !!data;
  st.profile = data || null;
  await loadEnrollment();
  const i = st.enr?.info || {};
  st.profile = data || {
    full_name: i.first ? `${i.first} ${i.last}` : st.user.email,
    student_no: "",
    program: st.enr?.program,
    year_level: "1st Year",
    standing: "New",
  };
  go("dashboard");
}
async function resume() {
  if (!st.anon && !st.enr && !st.linked)
    return toast(
      "Your account is not linked to a student record. Activate it with your Student ID first.",
    );
  try {
    if (!st.enr) await createEnrollment();
  } catch (e) {
    if (e?.code !== "23503")
      toast("Could not start enrollment: " + (e?.message || "try again"));
    return;
  }
  const e = st.enr;
  if (e.type !== "continuing") {
    const sg = stage();
    if (sg !== "applying" && sg !== "qualified") return go("admission");
    if (sg === "qualified") {
      if (e.status !== "draft") return go("summary");
      return go(groups().find((g) => items(g).some((x) => !has(x[0]))) || "review");
    }
  }
  go(
    e.status !== "draft"
      ? "summary"
      : flow()[Math.min(e.step, flow().length - 1)],
  );
}

/* ---------- events ---------- */
app.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-act],[data-go]");
  if (!t || t.disabled) return;
  const a = t.dataset.act;
  if (t.dataset.go && a !== "logout") return go(t.dataset.go);
  if (a === "eye") {
    const p = $("#pw");
    p.type = p.type === "password" ? "text" : "password";
  }
  if (a === "logout") {
    await sb.auth.signOut();
    st.user = st.profile = st.enr = null;
    st.anon = false;
    st.docs = [];
    st.pending = "";
    go("login");
  }
  if (a === "freshman") {
    busy(t, true);
    if (!st.user) {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error || !data?.user) {
        busy(t, false);
        return toast("Enrollment is unavailable right now.");
      }
      st.user = data.user;
    }
    st.anon = true;
    await loadEnrollment();
    busy(t, false);
    go("welcome");
  }
  if (a === "resume") await resume();
  if (a === "campus") {
    const c = CAMPUSES[+t.dataset.i];
    if (c.name !== st.enr.campus) {
      await save({ campus: c.name, program: null, college: null });
      st.slots = null;
    }
    go("campus");
  }
  if (a === "ptype") {
    await save({ type: t.dataset.v });
    go("type");
  }
  if (a === "program") {
    const [n, c] = cp().programs[+t.dataset.i];
    await save({ program: n, college: c });
    go("type");
  }
  if (a === "book") {
    busy(t, true, "GET MY SCHEDULE");
    try {
      await bookSlot();
      go("admission");
    } catch {
      busy(t, false, "GET MY SCHEDULE");
    }
  }
  if (a === "refresh") {
    await loadEnrollment();
    go("admission");
    toast("Status updated");
  }
  if (a === "next") {
    t.disabled = true;
    if (t.dataset.to === "confirm") st.slots = null;
    await advance(t.dataset.to);
  }
  if (a === "submit") {
    busy(t, true, "SUBMIT ENROLLMENT");
    try {
      await save({ status: "submitted", step: flow().length });
      try {
        await bookSlot("enrollment");
      } catch {
        /* no open enrollment day yet: the summary offers a retry */
      }
      go("summary");
    } catch {
      busy(t, false, "SUBMIT ENROLLMENT");
    }
  }
  if (a === "enrbook") {
    busy(t, true, "GET MY SCHEDULE");
    try {
      await bookSlot("enrollment");
      go("summary");
    } catch {
      busy(t, false, "GET MY SCHEDULE");
    }
  }
});

app.addEventListener("change", async (ev) => {
  const t = ev.target,
    a = t.dataset?.act;
  if (a === "irr") {
    await saveInfo({ irregular: t.checked });
    return go(st.screen);
  }
  if (a === "qual") {
    await saveInfo({ qualified: t.checked });
    return go("type");
  }
  if (a !== "file") return;
  const f = t.files[0];
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) return toast("File is larger than 5 MB.");
  if (!/\.(pdf|jpe?g|png)$/i.test(f.name))
    return toast("Use a PDF, JPG or PNG file.");
  if (!st.user || !st.enr) {
    t.value = "";
    return toast("Session expired. Please refresh the page.");
  }
  toast("Uploading, please wait...");
  try {
    const path = `${st.user.id}/${st.enr.id}/${t.dataset.kind}-${Date.now()}-${f.name.replace(/[^\w.-]/g, "_")}`;
    const up = await sb.storage
      .from("requirements")
      .upload(path, f, { contentType: f.type || undefined });
    if (up.error) throw up.error;
    const { error } = await sb.from("documents").upsert(
      {
        enrollment_id: st.enr.id,
        kind: t.dataset.kind,
        label: t.dataset.label,
        file_path: path,
        status: "pending",
      },
      { onConflict: "enrollment_id,kind" },
    );
    if (error) throw error;
    const r = await sb
      .from("documents")
      .select("*")
      .eq("enrollment_id", st.enr.id);
    st.docs = r.data || [];
  } catch (e) {
    t.value = "";
    return toast("Upload failed: " + (e.message || "try again"));
  }
  toast("Uploaded");
  go(st.screen);
});

app.addEventListener("input", (ev) => {
  if (!ev.target.matches(".search")) return;
  const q = ev.target.value.toLowerCase();
  document
    .querySelectorAll('.pick[data-act="program"]')
    .forEach((p) => (p.hidden = !p.textContent.toLowerCase().includes(q)));
});

app.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const id = ev.target.id,
    btn = ev.target.querySelector("[type=submit]");
  clear();
  if (id === "login") {
    let w = $("#who").value.trim();
    const pw = $("#pw").value,
      err = $("#err");
    err.textContent = "";
    if (!w || !pw)
      return (err.textContent = "Enter your Student ID or email and password.");
    busy(btn, true, "LOG IN");
    if (!w.includes("@")) {
      const r = await sb.rpc("email_for_student_id", { sid: w });
      w = r.data || "";
    }
    const { error } = w
      ? await sb.auth.signInWithPassword({ email: w, password: pw })
      : { error: true };
    busy(btn, false, "LOG IN");
    if (error)
      return (err.textContent = /not confirmed/i.test(error.message || "")
        ? "Please confirm your email first. Check your inbox and spam folder."
        : "Incorrect Student ID, email or password. First-year students log in with their email.");
    await enter();
  }
  if (id === "forgot") {
    const m = $("#mail").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(m))
      return flag("mail", "Enter a valid email address.");
    busy(btn, true, "SEND RESET LINK");
    await sb.auth.resetPasswordForEmail(m, {
      redirectTo: location.origin + location.pathname,
    });
    ev.target.innerHTML = `<div class="ok-mark" style="margin-left:0">${ic("check")}</div><h2>Check your email</h2><p class="muted lead">If that address is registered, a reset link is on its way.</p><button type="button" class="btn" data-go="login">BACK TO LOG IN</button>`;
  }
  if (id === "activate") {
    const sid = $("#sid").value.trim(),
      dob = $("#sdob").value,
      em = $("#semail").value.trim(),
      pw = $("#spw").value,
      pw2 = $("#spw2").value,
      err = $("#err");
    err.textContent = "";
    let ok = true;
    if (!sid) {
      flag("sid", "Required");
      ok = false;
    }
    if (!dob) {
      flag("sdob", "Required");
      ok = false;
    }
    if (!/^\S+@\S+\.\S+$/.test(em)) {
      flag("semail", "Enter a valid email");
      ok = false;
    }
    if (pw.length < 8) {
      flag("spw", "At least 8 characters");
      ok = false;
    }
    if (pw !== pw2) {
      flag("spw2", "Passwords do not match");
      ok = false;
    }
    if (!ok) return;
    busy(btn, true, "ACTIVATE ACCOUNT");
    const c = await sb.rpc("check_student", { sid, dob });
    if (c.error || c.data !== "ok") {
      busy(btn, false, "ACTIVATE ACCOUNT");
      return (err.textContent =
        c.data === "activated"
          ? "This student record is already activated. Please log in instead."
          : "We could not match that Student ID and birthdate. Check them or visit the Registrar.");
    }
    const { data, error } = await sb.auth.signUp({
      email: em,
      password: pw,
      options: {
        data: { student_no: sid, dob },
        emailRedirectTo: location.origin + location.pathname,
      },
    });
    busy(btn, false, "ACTIVATE ACCOUNT");
    if (error) return (err.textContent = error.message);
    if (data.session) return enter();
    ev.target.innerHTML = `<div class="ok-mark" style="margin-left:0">${ic("check")}</div><h2>Check your email</h2><p class="muted lead">We sent a confirmation link to ${esc(em)}. Open it, then log in with your Student ID or email.</p><button type="button" class="btn" data-go="login">BACK TO LOG IN</button>`;
  }
  if (id === "setpw") {
    const a = $("#np").value,
      b = $("#np2").value;
    let ok = true;
    if (a.length < 8) {
      flag("np", "At least 8 characters");
      ok = false;
    }
    if (a !== b) {
      flag("np2", "Passwords do not match");
      ok = false;
    }
    if (!ok) return;
    busy(btn, true, "SAVE PASSWORD");
    const { error } = await sb.auth.updateUser({ password: a });
    busy(btn, false, "SAVE PASSWORD");
    if (error) return ($("#err").textContent = error.message);
    toast("Password saved");
    return enter();
  }
  if (id === "acct") {
    const em = $("#aemail").value.trim(),
      pw = $("#apw").value,
      pw2 = $("#apw2").value,
      err = $("#err");
    err.textContent = "";
    let ok = true;
    if (!/^\S+@\S+\.\S+$/.test(em)) {
      flag("aemail", "Enter a valid email");
      ok = false;
    }
    if (pw.length < 8) {
      flag("apw", "At least 8 characters");
      ok = false;
    }
    if (pw !== pw2) {
      flag("apw2", "Passwords do not match");
      ok = false;
    }
    if (!ok) return;
    const LBL = "CREATE ACCOUNT & GET MY SCHEDULE";
    busy(btn, true, LBL);
    try {
      await bookSlot();
    } catch {
      return busy(btn, false, LBL);
    }
    const { error } = await sb.auth.updateUser(
      { email: em, password: pw },
      { emailRedirectTo: location.origin + location.pathname },
    );
    if (error) {
      busy(btn, false, LBL);
      err.textContent =
        "Your slot is reserved, but we could not create the account: " +
        error.message +
        " Fix it and try again.";
      return;
    }
    st.pending = em;
    go("admission");
  }
  if (id === "info") {
    const v = Object.fromEntries(
      [
        "first",
        "middle",
        "last",
        "lrn",
        "dob",
        "mobile",
        "email",
        "address",
      ].map((k) => [k, $("#" + k).value.trim()]),
    );
    let ok = true;
    ["first", "last", "dob", "address"].forEach((k) => {
      if (!v[k]) {
        flag(k, "Required");
        ok = false;
      }
    });
    const lrnOk =
      st.enr.type === "freshman"
        ? /^\d{12}$/.test(v.lrn)
        : /^(\d{12}|n\/?a)$/i.test(v.lrn);
    if (!lrnOk) {
      flag(
        "lrn",
        st.enr.type === "freshman" ? "LRN is 12 digits" : "12 digits, or N/A",
      );
      ok = false;
    }
    if (!/^(09|\+639)\d{9}$/.test(v.mobile.replace(/\s/g, ""))) {
      flag("mobile", "Use a PH number, e.g. 09171234567");
      ok = false;
    }
    if (!/^\S+@\S+\.\S+$/.test(v.email)) {
      flag("email", "Enter a valid email");
      ok = false;
    }
    if (!ok) return;
    v.married = $("#married").checked;
    v.irregular = $("#irregular").checked;
    busy(btn, true, "SAVE & CONTINUE");
    await saveInfo(v);
    await advance(flow()[flow().indexOf("info") + 1]);
  }
});

enter().catch(() => {
  go("login");
  toast("Cannot reach Supabase. Check js/config.js.");
});
