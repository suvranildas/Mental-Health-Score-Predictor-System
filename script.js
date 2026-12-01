"use strict";

const API_URL = "http://127.0.0.1:8000/predict";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_SCORE = 10; // scale of the model's score; adjust if your target uses a different range

/* Field rules mirror the StudentData model. Keys must match the backend exactly. */
const FIELDS = [
  { name: "age",                     type: "int",    min: 10, max: 100,  label: "Age" },
  { name: "gender",                  type: "choice", label: "Gender" },
  { name: "country",                 type: "text",   label: "Country" },
  { name: "academic_Level",          type: "choice", label: "Academic level" },
  { name: "most_Used_Platform",      type: "choice", label: "Platform" },
  { name: "purpose_Of_Use",          type: "choice", label: "Purpose" },
  { name: "avg_Daily_Usage_Hours",   type: "float",  min: 0,   max: 24, label: "Daily usage" },
  { name: "daily_Unlocks",           type: "int",    min: 0,   label: "Phone unlocks" },
  { name: "study_Hours",             type: "float",  min: 1,   max: 24, label: "Study hours" },
  { name: "physical_Activity_Hours", type: "float",  min: 1,   max: 24, label: "Physical activity" },
  { name: "sleep_Hours_Per_Night",   type: "float",  min: 1,   max: 24, label: "Sleep hours" },
  { name: "stress_Level",            type: "choice", label: "Stress level" },
];

const form = document.getElementById("predictForm");
const submitBtn = document.getElementById("submitBtn");
const states = ["idle", "loading", "result", "error"].reduce((acc, s) => {
  acc[s] = document.getElementById(`state-${s}`);
  return acc;
}, {});

/* ---------- UI helpers ---------- */
function showState(name) {
  Object.entries(states).forEach(([key, el]) => { el.hidden = key !== name; });
}

function fieldWrapper(name) {
  return form.elements[name]?.closest?.(".field") ||
         document.getElementById(`err-${name}`)?.closest(".field");
}

function setFieldError(name, message) {
  const wrap = fieldWrapper(name);
  const out = document.getElementById(`err-${name}`);
  if (!wrap || !out) return false;
  wrap.classList.toggle("invalid", Boolean(message));
  out.textContent = message || "";
  return true;
}

function clearErrors() {
  FIELDS.forEach(f => setFieldError(f.name, ""));
}

function showError(title, text) {
  document.getElementById("errorTitle").textContent = title;
  document.getElementById("errorText").textContent = text;
  showState("error");
  states.error.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------- Validation ---------- */
function readValue(f) {
  const el = form.elements[f.name];
  const raw = (el.value ?? "").toString().trim();
  if (raw === "") return { raw, value: null };
  if (f.type === "int" || f.type === "float") return { raw, value: Number(raw) };
  return { raw, value: raw };
}

function validate() {
  clearErrors();
  const payload = {};
  let firstInvalid = null;

  for (const f of FIELDS) {
    const { raw, value } = readValue(f);
    let message = "";

    if (raw === "") {
      message = f.type === "choice" ? "Please choose an option." : "This field is required.";
    } else if (f.type === "int" || f.type === "float") {
      if (Number.isNaN(value)) message = "Enter a valid number.";
      else if (f.type === "int" && !Number.isInteger(value)) message = "Enter a whole number.";
      else if (f.min !== undefined && value < f.min) message = `Must be at least ${f.min}.`;
      else if (f.max !== undefined && value > f.max) message = `Must be at most ${f.max}.`;
    }

    if (message) {
      setFieldError(f.name, message);
      firstInvalid = firstInvalid || f.name;
    } else {
      payload[f.name] = value;
    }
  }

  if (firstInvalid) {
    const target = form.elements[firstInvalid];
    (target instanceof RadioNodeList ? target[0] : target).focus();
    return null;
  }
  return payload;
}

/* ---------- API ---------- */
async function requestPrediction(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let body = null;
    try { body = await res.json(); } catch { /* non-JSON body */ }
    return { ok: res.ok, status: res.status, body };
  } finally {
    clearTimeout(timer);
  }
}

/* FastAPI 422 → [{ loc: ["body", "age"], msg: "..." }] */
function applyValidationErrors(detail) {
  if (!Array.isArray(detail)) return false;
  let shown = 0;
  detail.forEach(item => {
    const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : null;
    if (field && setFieldError(field, item.msg)) shown++;
  });
  return shown > 0;
}

/* ---------- Result ---------- */
function verdictFor(score) {
  const ratio = score / MAX_SCORE;
  if (ratio >= 0.75) return ["Signal: strong", "Your habits point to a well-supported, resilient baseline. Keep it up.", ""];
  if (ratio >= 0.55) return ["Signal: steady", "Some patterns may be weighing on well-being. Sleep, activity and screen time are worth a look.", ""];
  return ["Signal: low", "The model predicts a lower score for this profile. Consider talking to a counsellor or someone you trust.", ""];
}

function showResult(score) {
  const [title, text] = verdictFor(score);
  document.getElementById("verdict").textContent = title;
  document.getElementById("verdictText").textContent = text;
  document.getElementById("maxScore").textContent = MAX_SCORE;

  const fill = document.getElementById("ringFill");
  fill.style.strokeDasharray = "0 100";

  showState("result");
  states.result.scrollIntoView({ behavior: "smooth", block: "nearest" });

  const ratio = Math.min(Math.max(score / MAX_SCORE, 0), 1);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fill.style.strokeDasharray = `${ratio * 100} 100`;
  }));

  // Count-up animation for the number
  const num = document.getElementById("scoreNum");
  const start = performance.now();
  const duration = 1000;
  (function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    num.textContent = (score * (1 - Math.pow(1 - t, 3))).toFixed(2);
    if (t < 1) requestAnimationFrame(tick);
  })(start);
}

/* ---------- Events ---------- */
form.addEventListener("submit", async event => {
  event.preventDefault();
  const payload = validate();
  if (!payload) return;

  submitBtn.disabled = true;
  submitBtn.textContent = "Reading…";
  showState("loading");
  states.loading.scrollIntoView({ behavior: "smooth", block: "nearest" });

  try {
    const { ok, status, body } = await requestPrediction(payload);

    if (ok && body && typeof body.predicted_mental_health_score === "number") {
      showResult(body.predicted_mental_health_score);
    } else if (status === 422) {
      const mapped = applyValidationErrors(body?.detail);
      showError("Check your inputs", mapped
        ? "The server rejected some values. Fix the highlighted fields and try again."
        : "The server rejected the submitted data.");
    } else if (status >= 500) {
      showError("Server error", "The model failed to process this request. Check the uvicorn terminal for the traceback.");
    } else {
      showError(`Request failed (${status})`, "The server returned an unexpected response.");
    }
  } catch (err) {
    if (err.name === "AbortError") {
      showError("Request timed out", "The server took too long to respond. Check that the backend is running and try again.");
    } else {
      showError("Can't reach the server", `Make sure the backend is running at ${API_URL.replace("/predict", "")} and try again.`);
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Read my signal";
  }
});

/* Clear a field's error as soon as the person edits it */
form.addEventListener("input", event => {
  const name = event.target.name;
  if (name) setFieldError(name, "");
});

form.addEventListener("reset", () => {
  clearErrors();
  showState("idle");
});

document.getElementById("againBtn").addEventListener("click", () => {
  form.reset();
  form.querySelector("input, select").focus();
});

document.getElementById("retryBtn").addEventListener("click", () => {
  showState("idle");
  form.querySelector("input, select").focus();
});
