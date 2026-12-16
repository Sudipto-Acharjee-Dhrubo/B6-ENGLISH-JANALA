const API = "https://openapi.programming-hero.com/api";

const $ = (id) => document.getElementById(id);
const navbar = $("navbar");
const banner = $("banner");
const vocabulary = $("vocabulary");
const faq = $("faq");
const lessonButtons = $("lesson-buttons");
const wordContainer = $("word-container");
const spinner = $("spinner");
const modal = $("word-modal");
const modalBody = $("modal-body");

/* ---------- Helpers ---------- */

// Show a nice alert with SweetAlert2 (falls back to alert() if it fails to load).
function notify(icon, title, text = "") {
  if (window.Swal) return Swal.fire({ icon, title, text, confirmButtonColor: "#422ad5" });
  alert(text ? `${title}\n${text}` : title);
}

// Returns the value as a trimmed string, or the fallback for null/undefined/empty.
function clean(value, fallback) {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str && str !== "undefined" && str !== "null" ? str : fallback;
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function showSpinner(show) {
  spinner.classList.toggle("hidden", !show);
}

function pronounceWord(word) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "en-EN"; // English
  window.speechSynthesis.speak(utterance);
}

/* ---------- Login / Logout ---------- */

$("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("user-name-input").value.trim();
  const pass = $("user-pass-input").value.trim();

  if (!name) return notify("warning", "Please tell us your name first");
  if (pass !== "123456") return notify("error", "Wrong password", "Contact admin to get your login code.");

  notify("success", `Welcome, ${name}!`, "Let's start learning.");
  banner.classList.add("hidden");
  navbar.classList.remove("hidden");
  vocabulary.classList.remove("hidden");
  faq.classList.remove("hidden");
  document.body.style.paddingTop = "var(--nav-h)";
  $("login-form").reset();
  window.scrollTo({ top: 0 });
});

$("logout-btn").addEventListener("click", () => {
  navbar.classList.add("hidden");
  vocabulary.classList.add("hidden");
  faq.classList.add("hidden");
  banner.classList.remove("hidden");
  document.body.style.paddingTop = "";
  resetVocabulary();
  window.scrollTo({ top: 0 });
  notify("info", "Logged out", "See you again soon!");
});

/* ---------- Lessons ---------- */

function resetVocabulary() {
  document.querySelectorAll(".lesson-btn").forEach((b) => b.classList.remove("active"));
  wordContainer.innerHTML = `
    <div class="placeholder bn">
      <p>আপনি এখনো কোন Lesson Select করেননি</p>
      <h3>একটি Lesson Select করুন।</h3>
    </div>`;
}

async function loadLessons() {
  try {
    const res = await fetch(`${API}/levels/all`);
    const json = await res.json();
    const levels = Array.isArray(json.data) ? json.data : [];
    lessonButtons.innerHTML = "";
    levels.forEach((level) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-outline lesson-btn";
      btn.dataset.level = level.level_no;
      btn.innerHTML = `<i class="fa-solid fa-book-open"></i> Lesson - ${escapeHTML(String(clean(level.level_no, "?")))}`;
      btn.addEventListener("click", () => loadWords(level.level_no, btn));
      lessonButtons.appendChild(btn);
    });
  } catch (err) {
    console.error(err);
    lessonButtons.innerHTML = `<p class="bn">লেসন লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</p>`;
  }
}

async function loadWords(levelNo, btn) {
  document.querySelectorAll(".lesson-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  wordContainer.innerHTML = "";
  showSpinner(true);

  try {
    const res = await fetch(`${API}/level/${levelNo}`);
    const json = await res.json();
    displayWords(Array.isArray(json.data) ? json.data : [], levelNo);
  } catch (err) {
    console.error(err);
    wordContainer.innerHTML = `<div class="empty-state bn"><i class="fa-solid fa-triangle-exclamation"></i><h3>ডাটা লোড করা যায়নি</h3><p>আবার চেষ্টা করুন।</p></div>`;
  } finally {
    showSpinner(false);
  }
}

function displayWords(words, levelNo) {
  if (words.length === 0) {
    const next = Number(levelNo) + 1;
    const hasNext = !!document.querySelector(`.lesson-btn[data-level="${next}"]`);
    wordContainer.innerHTML = `
      <div class="empty-state bn">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <p>এই Lesson এ এখনো কোন Vocabulary যুক্ত করা হয়নি।</p>
        <h3>${hasNext ? "নেক্সট Lesson এ যান" : "No Word Found"}</h3>
      </div>`;
    return;
  }

  const grid = document.createElement("div");
  grid.className = "word-grid";

  words.forEach((w) => {
    const word = clean(w.word, "শব্দ পাওয়া যায়নি");
    const meaning = clean(w.meaning, "অর্থ পাওয়া যায়নি");
    const pron = clean(w.pronunciation, "উচ্চারণ পাওয়া যায়নি");

    const card = document.createElement("div");
    card.className = "word-card";
    card.innerHTML = `
      <h3>${escapeHTML(word)}</h3>
      <p class="label">Meaning /Pronounciation</p>
      <p class="meaning">${escapeHTML(meaning)} / ${escapeHTML(pron)}</p>
      <div class="card-actions">
        <button class="icon-btn info-btn" type="button" aria-label="Details"><i class="fa-solid fa-circle-info"></i></button>
        <button class="icon-btn sound-btn" type="button" aria-label="Pronounce"><i class="fa-solid fa-volume-high"></i></button>
      </div>`;
    card.querySelector(".info-btn").addEventListener("click", () => openDetails(w.id));
    card.querySelector(".sound-btn").addEventListener("click", () => pronounceWord(clean(w.word, "")));
    grid.appendChild(card);
  });

  wordContainer.appendChild(grid);
}

/* ---------- Word details modal ---------- */

async function openDetails(id) {
  showSpinner(true);
  try {
    const res = await fetch(`${API}/word/${id}`);
    const json = await res.json();
    const d = json.data || {};

    const word = clean(d.word, "শব্দ পাওয়া যায়নি");
    const pron = clean(d.pronunciation, "");
    const meaning = clean(d.meaning, "অর্থ পাওয়া যায়নি");
    const sentence = clean(d.sentence, "উদাহরণ পাওয়া যায়নি");
    const synonyms = Array.isArray(d.synonyms) ? d.synonyms.filter((s) => clean(s, "")) : [];

    modalBody.innerHTML = `
      <h2>${escapeHTML(word)} ${pron ? `<span class="bn">(<i class="fa-solid fa-microphone-lines"></i> : ${escapeHTML(pron)})</span>` : ""}</h2>
      <div><h4>Meaning</h4><p class="meaning-text bn">${escapeHTML(meaning)}</p></div>
      <div><h4>Example</h4><p class="example-text">${escapeHTML(sentence)}</p></div>
      <div>
        <h4 class="bn">সমার্থক শব্দ গুলো</h4>
        <div class="syn-list">
          ${synonyms.length
            ? synonyms.map((s) => `<span class="syn-chip">${escapeHTML(String(s))}</span>`).join("")
            : `<span class="bn">কোন সমার্থক শব্দ পাওয়া যায়নি</span>`}
        </div>
      </div>
      <div class="modal-footer"><button id="close-modal" class="btn btn-primary" type="button">Complete Learning</button></div>`;

    $("close-modal").addEventListener("click", () => modal.close());
    modal.showModal();
  } catch (err) {
    console.error(err);
    notify("error", "Could not load word details", "Please try again.");
  } finally {
    showSpinner(false);
  }
}

// Close modal when clicking on the backdrop
modal.addEventListener("click", (e) => {
  if (e.target === modal) modal.close();
});

/* ---------- Init ---------- */
loadLessons();
