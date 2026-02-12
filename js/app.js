// js/app.js
"use strict";

const SOUND_PREF_KEY = "val_sound_enabled";
const DEFAULT_FADE_MS = 430;

function isSoundEnabled() {
  const v = localStorage.getItem(SOUND_PREF_KEY);
  return v === null ? true : v === "1";
}

function playSoundById(audioId) {
  if (!isSoundEnabled()) return;
  const audio = document.getElementById(audioId);
  if (!audio) return;

  try {
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch (_) {}
}

function playClick(soundId = "clickSound") {
  playSoundById(soundId);
}

function bindNavButton({ buttonId, nextPage, fadeMs = DEFAULT_FADE_MS, soundId = "clickSound" }) {
  const btn = document.getElementById(buttonId);
  if (!btn) return;

  btn.addEventListener("click", () => {
    playClick(soundId);

    document.body.classList.remove("page-fade-in");
    document.body.classList.add("page-fade-out");

    setTimeout(() => {
      window.location.href = nextPage;
    }, fadeMs);
  });
}

/* =========================
   PANEL
   ========================= */
function initPanelPage({
  nextButtonId,
  nextPage,
  progressFillId,
  progressTextId,
  statusLogId,
  subtitleId,
  tilesContainerId,

  warningOverlayId = "warningOverlay",
  warningOverlayTextId = "warningOverlayText",
  warningCountdownTextId = "warningCountdownText",
  warningIgnoreBtnId = "warningIgnoreBtn",

  maxPercent = 62,
  stepBaseDelayMs = 850,
  dotTickMs = 220,
  showWarning = true,

  warningDelayMs = 5000,

  soundId = "clickSound",
  warnSoundId = "warnSound"
} = {}) {
  const nextBtn = document.getElementById(nextButtonId);
  const fill = document.getElementById(progressFillId);
  const progTxt = document.getElementById(progressTextId);
  const log = document.getElementById(statusLogId);
  const subtitle = document.getElementById(subtitleId);
  const tilesWrap = document.getElementById(tilesContainerId);

  const warnOverlay = document.getElementById(warningOverlayId);
  const warnOverlayText = document.getElementById(warningOverlayTextId);
  const warnCountdownText = document.getElementById(warningCountdownTextId);
  const warnIgnoreBtn = document.getElementById(warningIgnoreBtnId);

  if (!nextBtn || !fill || !progTxt || !log) {
    if (nextBtn) {
      nextBtn.disabled = false;
      bindNavButton({ buttonId: nextButtonId, nextPage, soundId });
    }
    return;
  }

  let stopped = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function setProgress(p) {
    const clamped = Math.max(0, Math.min(100, Math.round(p)));
    fill.style.width = `${clamped}%`;
    progTxt.textContent = `Postęp: ${clamped}%`;
  }

  function revealTiles() {
    if (!tilesWrap) return;
    const tiles = Array.from(tilesWrap.querySelectorAll(".tile"));
    tiles.forEach((t, i) => setTimeout(() => t.classList.add("show"), 140 * i));
  }

  function unlockNext() {
    nextBtn.disabled = false;
    bindNavButton({ buttonId: nextButtonId, nextPage, soundId });
    if (subtitle) subtitle.textContent = "Gotowe. Możemy iść dalej 😌";
  }

  // ====== LOG + KURSOR (znika na końcu) ======
  let cursorOn = true;
  const CURSOR_CHAR = "▍";
  let cursorTimer = null;

  function startCursorBlink() {
    stopCursorBlink();
    cursorTimer = setInterval(() => {
      cursorOn = !cursorOn;
      renderCursor();
    }, 520);
  }

  function stopCursorBlink() {
    if (cursorTimer) clearInterval(cursorTimer);
    cursorTimer = null;
  }

  function stripCursorAlways() {
    log.textContent = log.textContent.replace(/\s?▍$/g, "");
  }

  function renderCursor() {
    const t = log.textContent.replace(/\s?▍$/g, "");
    log.textContent = cursorOn ? (t + " " + CURSOR_CHAR) : t;
  }

  function addNewLine(line) {
    stripCursorAlways();
    if (log.textContent.length > 0) log.textContent += "\n";
    log.textContent += line;
    renderCursor();
  }

  function setLastLine(line) {
    stripCursorAlways();
    const lines = log.textContent.split("\n");
    lines[lines.length - 1] = line;
    log.textContent = lines.join("\n");
    renderCursor();
  }

  // ====== WARNING overlay: blokuje do czasu "Ignoruj" ======
  function showWarningOverlay(text) {
    if (!warnOverlay) return;
    if (warnOverlayText) warnOverlayText.textContent = text;

    warnOverlay.classList.add("show");
    warnOverlay.setAttribute("aria-hidden", "false");
  }

  function hideWarningOverlay() {
    if (!warnOverlay) return;
    warnOverlay.classList.remove("show");
    warnOverlay.setAttribute("aria-hidden", "true");
  }

  async function waitForIgnoreAfterDelay(delayMs) {
    // jeśli czegoś brakuje, to fallback: po delayMs po prostu znika
    if (!warnIgnoreBtn) {
      await sleep(delayMs);
      hideWarningOverlay();
      return;
    }

    // blokada i odliczanie
    warnIgnoreBtn.disabled = true;

    let remaining = Math.ceil(delayMs / 1000);
    if (warnCountdownText) {
      warnCountdownText.textContent = `Ignoruj będzie dostępne za ${remaining}s…`;
    }

    const interval = setInterval(() => {
      remaining -= 1;
      if (warnCountdownText) {
        warnCountdownText.textContent =
          remaining > 0 ? `Ignoruj będzie dostępne za ${remaining}s…` : `Możesz zignorować 😌`;
      }
      if (remaining <= 0) clearInterval(interval);
    }, 1000);

    // po delayMs odblokuj
    await sleep(delayMs);
    warnIgnoreBtn.disabled = false;

    // czekaj na klik ignoruj
    await new Promise((resolve) => {
      const handler = () => {
        playClick(soundId);
        warnIgnoreBtn.removeEventListener("click", handler);
        resolve();
      };
      warnIgnoreBtn.addEventListener("click", handler);
    });

    hideWarningOverlay();
  }

  async function dotsThenOk(baseText, { okText = "OK", dotsCycles = 11 } = {}) {
    addNewLine(`[INFO] ${baseText}`);
    await sleep(220);

    for (let i = 0; i < dotsCycles; i++) {
      if (stopped) return;
      const dots = ".".repeat((i % 3) + 1);
      setLastLine(`[INFO] ${baseText}${dots}`);
      await sleep(dotTickMs);
    }

    if (stopped) return;
    setLastLine(`[OK] ${baseText} — ${okText}`);
    await sleep(260);
  }

  async function warnOnce(text) {
    if (!showWarning) return;

    // 1) log zostaje
    addNewLine(`[WARN] ${text}`);

    // 2) overlay + alarm
    playSoundById(warnSoundId);
    showWarningOverlay(text);

    // 3) po 5s pojawia się możliwość "Ignoruj" i dopiero wtedy znika
    await waitForIgnoreAfterDelay(warningDelayMs);

    await sleep(350);
  }

  async function run() {
    if (subtitle) subtitle.textContent = "Inicjalizacja…";
    log.textContent = "";
    cursorOn = true;
    startCursorBlink();
    renderCursor();

    setProgress(0);

    const target = Math.max(20, Math.min(90, maxPercent));
    let p = 0;

    const timer = setInterval(() => {
      if (stopped) return;
      if (p < target) {
        p += Math.random() < 0.75 ? 1 : 2;
        if (p > target) p = target;
        setProgress(p);
      }
    }, 190);

    await dotsThenOk("Uruchamianie modułu", { okText: "zrobione", dotsCycles: 12 });
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }
    await sleep(stepBaseDelayMs);

    await dotsThenOk("Kalibracja uczuć", { okText: "stabilne", dotsCycles: 13 });
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }
    await sleep(stepBaseDelayMs + 150);

    await warnOnce("Wykryto niebezpieczny poziom słodkości. (zalecane: uśmiech)");
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }

    await dotsThenOk("Pomiar poziomu uśmiechu", { okText: "rośnie", dotsCycles: 13 });
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }
    revealTiles();
    await sleep(stepBaseDelayMs + 200);

    await dotsThenOk("Skanowanie wspomnień", { okText: "gotowe", dotsCycles: 12 });
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }
    await sleep(stepBaseDelayMs);

    await dotsThenOk("Identyfikacja osoby wyjątkowej", { okText: "1/1 💘", dotsCycles: 11 });
    if (stopped) { clearInterval(timer); stopCursorBlink(); return; }

    clearInterval(timer);
    setProgress(target);

    addNewLine("[DONE] System gotowy.");
    await sleep(450);

    // kursor znika na końcu
    stopCursorBlink();
    cursorOn = false;
    stripCursorAlways();

    playClick(soundId);
    unlockNext();
  }

  run();
}

// ===== GLOBAL CLICK SFX (dla wszystkich przycisków .btn) =====
(function enableGlobalClickSfx(){
  function playClick(){
    const a = document.getElementById("clickSound");
    if (!a) return;
    try{
      a.pause();
      a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(()=>{});
    }catch(_){}
  }

  // odblokowanie audio po pierwszym geście użytkownika (wymóg przeglądarki)
  function unlockClickAudio(){
    const a = document.getElementById("clickSound");
    if (!a) return;
    try{
      a.muted = true;
      const p = a.play();
      if (p && p.then) {
        p.then(() => {
          a.pause();
          a.currentTime = 0;
          a.muted = false;
        }).catch(()=>{ a.muted = false; });
      } else {
        a.muted = false;
      }
    }catch(_){}
  }
  window.addEventListener("pointerdown", unlockClickAudio, { once:true });

  // klik na dowolny przycisk .btn (również dynamiczny)
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn");
    if (!btn) return;
    playClick();
  }, true);
})();
