/* =============================================================================
   DATA — breed database
   ============================================================================= */

const breedDatabase = [
  {
    name: "Golden Retriever",
    size: "large",
    r: 5,
    lifespanMin: 10,
    lifespanMax: 12,
    seniorAge: 8,
    note: "High cancer risk (~60% per Morris Animal Foundation). Ages faster due to body size."
  },
  {
    name: "German Shepherd",
    size: "large",
    r: 5,
    lifespanMin: 9,
    lifespanMax: 13,
    seniorAge: 7,
    note: "Prone to hip and elbow dysplasia. Senior years begin around 7."
  },
  {
    name: "French Bulldog",
    size: "medium",
    r: 4.5,
    lifespanMin: 10,
    lifespanMax: 12,
    seniorAge: 6,
    note: "Brachycephalic breed — short lifespan, senior stage begins earlier (6+ years)."
  },
  {
    name: "Chihuahua",
    size: "small",
    r: 4,
    lifespanMin: 10,
    lifespanMax: 12,
    seniorAge: 10,
    note: "One of the longest-living small breeds thanks to a slower metabolism."
  }
];

/** Default max lifespan (years) when no specific breed is selected */
const SIZE_DEFAULT_LIFESPAN = {
  small: 15,
  medium: 13,
  large: 11,
  giant: 9
};

/** R multiplier by breed size */
const SIZE_R = {
  small: 4,
  medium: 4.5,
  large: 5,
  giant: 6
};

const SIZE_LABELS = {
  small: "Small",
  medium: "Medium",
  large: "Large",
  giant: "Giant"
};

/* =============================================================================
   PURE CALCULATION FUNCTIONS
   ============================================================================= */

/**
 * Human-equivalent age for a whole number of dog years.
 * Year 1 = 15, Year 2 = +9 (cumulative 24), Year 3+ = 24 + (years - 2) × R
 */
function humanAgeAtWholeYears(years, r) {
  if (years <= 0) return 0;
  if (years === 1) return 15;
  if (years === 2) return 24;
  return 24 + (years - 2) * r;
}

/**
 * Calculate human age from dog age in years (can be fractional).
 * Partial years are linearly interpolated between nearest whole-year results.
 */
function calculateHumanAge(dogAgeYears, r) {
  if (dogAgeYears <= 0) return 0;

  const lower = Math.floor(dogAgeYears);
  const upper = Math.ceil(dogAgeYears);

  if (lower === upper) {
    return humanAgeAtWholeYears(lower, r);
  }

  const frac = dogAgeYears - lower;
  const ageLower = humanAgeAtWholeYears(lower, r);
  const ageUpper = humanAgeAtWholeYears(upper, r);
  return ageLower + (ageUpper - ageLower) * frac;
}

/**
 * Life stage from dog age in years.
 * Puppy 0–1 | Young 1–3 | Adult 3–6 | Mature 6–9 | Senior 9+
 */
function getLifeStage(dogAgeYears) {
  if (dogAgeYears < 1) return "puppy";
  if (dogAgeYears < 3) return "young";
  if (dogAgeYears < 6) return "adult";
  if (dogAgeYears < 9) return "mature";
  return "senior";
}

/**
 * % through typical lifespan for Life Journey bar (capped at 100).
 */
function getLifeJourneyPercent(dogAgeYears, maxLifespanYears) {
  if (!maxLifespanYears || maxLifespanYears <= 0) return 0;
  return Math.min(100, Math.max(0, (dogAgeYears / maxLifespanYears) * 100));
}

/**
 * Typical max lifespan: breed average if selected, else size default.
 */
function getMaxLifespan(breed, sizeKey) {
  if (breed) {
    return (breed.lifespanMin + breed.lifespanMax) / 2;
  }
  return SIZE_DEFAULT_LIFESPAN[sizeKey] ?? 13;
}

/**
 * Format months total as "X yrs Y mo".
 */
function formatDogAgeDisplay(totalMonths) {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return `${years} yrs ${months} mo`;
}

/**
 * Clamp total months to 0–240.
 */
function clampMonths(n) {
  return Math.min(240, Math.max(0, Math.round(n)));
}

/**
 * Normalize years + months with rollover.
 * When months reach 12+: year increases and months become 1
 * (e.g. 7 yrs + 12 mo → 8 yrs 1 mo).
 */
function normalizeYearsMonths(years, months) {
  let y = Number(years);
  let m = Number(months);
  if (Number.isNaN(y)) y = 0;
  if (Number.isNaN(m)) m = 0;
  y = Math.max(0, Math.floor(y));
  m = Math.floor(m);
  if (m < 0) m = 0;

  if (m >= 12) {
    y += Math.floor(m / 12);
    const rem = m % 12;
    m = rem === 0 ? 1 : rem;
  }

  y = Math.min(20, y);
  const total = clampMonths(y * 12 + m);
  return {
    years: Math.floor(total / 12),
    months: total % 12,
    totalMonths: total
  };
}

/* =============================================================================
   DOM / UI
   ============================================================================= */

(function initCalculator() {
  const sizeCards = document.querySelectorAll(".size-card");
  const breedSelect = document.getElementById("breed-select");
  const breedInfo = document.getElementById("breed-info");
  const breedLifespan = document.getElementById("breed-lifespan");
  const breedSenior = document.getElementById("breed-senior");
  const breedNote = document.getElementById("breed-note");

  const ageSlider = document.getElementById("age-slider");
  const yearsInput = document.getElementById("years-input");
  const monthsInput = document.getElementById("months-input");
  const ageDisplay = document.getElementById("age-display");

  const btnCalculate = document.getElementById("btn-calculate");
  const btnReset = document.getElementById("btn-reset");
  const btnPdf = document.getElementById("btn-pdf");
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  const btnEmail = document.getElementById("btn-email");

  const resultsPanel = document.getElementById("results-panel");
  const emptyState = document.getElementById("empty-state");
  const resultsContent = document.getElementById("results-content");

  const badgeSize = document.getElementById("badge-size");
  const badgeBreed = document.getElementById("badge-breed");
  const badgeStage = document.getElementById("badge-stage");

  const ringProgress = document.getElementById("ring-progress");
  const ringValue = document.getElementById("ring-value");

  const journeyFill = document.getElementById("journey-fill");
  const journeyMarker = document.getElementById("journey-marker");
  const journeyPct = document.getElementById("journey-pct");
  const journeyCheckpoints = document.getElementById("journey-checkpoints");

  const RING_CIRCUMFERENCE = 2 * Math.PI * 68;

  let selectedSize = "medium";
  let selectedR = SIZE_R.medium;
  let selectedBreed = null;
  let syncingAge = false;
  let lastResult = null;

  breedDatabase.forEach((breed, index) => {
    const opt = document.createElement("option");
    opt.value = String(index);
    opt.textContent = breed.name;
    breedSelect.appendChild(opt);
  });

  function setSizeActive(sizeKey, r, fromBreed) {
    selectedSize = sizeKey;
    selectedR = r;

    sizeCards.forEach((card) => {
      const isActive = card.dataset.size === sizeKey;
      card.classList.toggle("active", isActive);
      card.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    if (!fromBreed) {
      if (selectedBreed && selectedBreed.size !== sizeKey) {
        selectedBreed = null;
        breedSelect.value = "";
        hideBreedInfo();
      }
    }
  }

  sizeCards.forEach((card) => {
    card.addEventListener("click", () => {
      setSizeActive(card.dataset.size, Number(card.dataset.r), false);
    });
  });

  function hideBreedInfo() {
    breedInfo.hidden = true;
  }

  function showBreedInfo(breed) {
    breedLifespan.textContent = `${breed.lifespanMin}–${breed.lifespanMax} years`;
    breedSenior.textContent = `${breed.seniorAge}+ years`;
    breedNote.textContent = breed.note;
    breedInfo.hidden = false;
  }

  breedSelect.addEventListener("change", () => {
    const value = breedSelect.value;
    if (value === "") {
      selectedBreed = null;
      hideBreedInfo();
      return;
    }

    selectedBreed = breedDatabase[Number(value)];
    selectedR = selectedBreed.r;
    setSizeActive(selectedBreed.size, selectedBreed.r, true);
    showBreedInfo(selectedBreed);
  });

  function applyAgeMonths(totalMonths, source) {
    if (syncingAge) return;
    syncingAge = true;

    const clamped = clampMonths(totalMonths);
    const years = Math.floor(clamped / 12);
    const months = clamped % 12;

    if (source !== "slider") ageSlider.value = String(clamped);

    // "fields" = force both number inputs (used after month→year rollover)
    if (source === "fields" || source !== "years") {
      yearsInput.value = String(years);
    }
    if (source === "fields" || source !== "months") {
      monthsInput.value = String(months);
    }

    ageDisplay.textContent = formatDogAgeDisplay(clamped);
    ageSlider.setAttribute("aria-valuenow", String(clamped));
    ageSlider.setAttribute(
      "aria-valuetext",
      `${years} year${years === 1 ? "" : "s"} ${months} month${months === 1 ? "" : "s"}`
    );

    syncingAge = false;
  }

  function getTotalMonths() {
    return clampMonths(Number(ageSlider.value) || 0);
  }

  /** Keep only digits and hard-cap at 2 characters. */
  function limitTwoDigits(inputEl) {
    const digits = String(inputEl.value).replace(/\D/g, "").slice(0, 2);
    if (inputEl.value !== digits) {
      inputEl.value = digits;
    }
    return digits;
  }

  function applyFromYearMonthFields(source) {
    limitTwoDigits(yearsInput);
    limitTwoDigits(monthsInput);

    const rawMonths = Number(monthsInput.value);
    const normalized = normalizeYearsMonths(yearsInput.value || "0", monthsInput.value || "0");
    const rolledOver = !Number.isNaN(rawMonths) && rawMonths >= 12;
    applyAgeMonths(normalized.totalMonths, rolledOver ? "fields" : source);
  }

  ageSlider.addEventListener("input", () => {
    applyAgeMonths(Number(ageSlider.value), "slider");
  });

  function onAgeKeyDown(event) {
    // Allow control keys, block non-digit typing
    const allowed = [
      "Backspace", "Delete", "Tab", "Escape", "Enter",
      "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"
    ];
    if (allowed.includes(event.key) || event.ctrlKey || event.metaKey) return;
    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
      return;
    }
    // If already 2 digits and nothing selected, block extra typing
    const el = event.target;
    const selectionLen = (el.selectionEnd ?? 0) - (el.selectionStart ?? 0);
    if (String(el.value).length >= 2 && selectionLen === 0) {
      event.preventDefault();
    }
  }

  function onAgePaste(event) {
    event.preventDefault();
    const text = (event.clipboardData || window.clipboardData).getData("text");
    const digits = String(text).replace(/\D/g, "").slice(0, 2);
    event.target.value = digits;
    applyFromYearMonthFields(event.target === yearsInput ? "years" : "months");
  }

  yearsInput.addEventListener("keydown", onAgeKeyDown);
  monthsInput.addEventListener("keydown", onAgeKeyDown);
  yearsInput.addEventListener("paste", onAgePaste);
  monthsInput.addEventListener("paste", onAgePaste);

  yearsInput.addEventListener("input", () => {
    applyFromYearMonthFields("years");
  });

  monthsInput.addEventListener("input", () => {
    applyFromYearMonthFields("months");
  });

  yearsInput.addEventListener("blur", () => {
    if (yearsInput.value === "") yearsInput.value = "0";
    applyFromYearMonthFields("fields");
  });

  monthsInput.addEventListener("blur", () => {
    if (monthsInput.value === "") monthsInput.value = "0";
    applyFromYearMonthFields("fields");
  });

  function stepAgeField(target, dir) {
    const inputEl = target === "years" ? yearsInput : monthsInput;
    let value = Number(inputEl.value);
    if (Number.isNaN(value) || inputEl.value === "") value = 0;

    if (target === "years") {
      value = dir === "up" ? Math.min(20, value + 1) : Math.max(0, value - 1);
      yearsInput.value = String(value);
      applyFromYearMonthFields("fields");
      return;
    }

    // Months: 0–11; at 11 + up → year+1 / month 0? User wanted 12→year+1 month 1.
    // Stepper UX: up from 11 → year++, months = 0 (clean month cycle).
    if (dir === "up") {
      if (value >= 11) {
        const y = Math.min(20, (Number(yearsInput.value) || 0) + 1);
        yearsInput.value = String(y);
        monthsInput.value = "0";
      } else {
        monthsInput.value = String(value + 1);
      }
    } else if (value <= 0) {
      const y = Number(yearsInput.value) || 0;
      if (y > 0) {
        yearsInput.value = String(y - 1);
        monthsInput.value = "11";
      } else {
        monthsInput.value = "0";
      }
    } else {
      monthsInput.value = String(value - 1);
    }
    applyFromYearMonthFields("fields");
  }

  document.querySelectorAll(".age-step").forEach((btn) => {
    btn.addEventListener("click", () => {
      stepAgeField(btn.dataset.target, btn.dataset.dir);
    });
  });

  function setRingProgress(humanYears) {
    const maxDisplay = 120;
    const fraction = Math.min(1, Math.max(0, humanYears / maxDisplay));
    const offset = RING_CIRCUMFERENCE * (1 - fraction);
    ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ringProgress.style.strokeDashoffset = String(offset);
  }

  function buildShareText(result) {
    const breedLine = result.breedName ? `Breed: ${result.breedName}\n` : "";
    return (
      `Dog Age Calculator Results\n\n` +
      `Dog age: ${result.dogAgeLabel}\n` +
      `Size: ${result.sizeLabel}\n` +
      breedLine +
      `Life stage: ${result.stageLabel}\n` +
      `Human age equivalent: ${result.humanAgeLabel} years\n` +
      `Life journey: ${result.journeyPct}%\n\n` +
      `Based on veterinary epigenetic-age research — not the outdated ×7 rule.`
    );
  }

  function renderResults() {
    const totalMonths = getTotalMonths();
    const dogAgeYears = totalMonths / 12;
    const r = selectedBreed ? selectedBreed.r : selectedR;
    const humanAge = calculateHumanAge(dogAgeYears, r);
    const stage = getLifeStage(dogAgeYears);
    const maxLife = getMaxLifespan(selectedBreed, selectedSize);
    const journeyPercent = getLifeJourneyPercent(dogAgeYears, maxLife);
    const stageLabel = stage.charAt(0).toUpperCase() + stage.slice(1);
    const displayHuman = Math.round(humanAge * 10) / 10;
    const humanAgeLabel =
      Number.isInteger(displayHuman) ? String(displayHuman) : displayHuman.toFixed(1);

    emptyState.hidden = true;
    resultsContent.hidden = false;
    resultsPanel.classList.add("has-results");
    resultsPanel.classList.remove("empty-state");

    badgeSize.textContent = SIZE_LABELS[selectedSize] || selectedSize;
    if (selectedBreed) {
      badgeBreed.textContent = selectedBreed.name;
      badgeBreed.hidden = false;
    } else {
      badgeBreed.hidden = true;
    }
    badgeStage.textContent = stageLabel;
    badgeStage.dataset.stage = stage;

    ringValue.textContent = humanAgeLabel;
    void ringProgress.offsetWidth;
    setRingProgress(humanAge);

    const pctRounded = Math.round(journeyPercent);
    journeyPct.textContent = `${pctRounded}%`;
    journeyFill.style.width = `${journeyPercent}%`;
    journeyMarker.style.left = `${journeyPercent}%`;

    journeyCheckpoints.querySelectorAll("span").forEach((el) => {
      el.classList.toggle("active", el.dataset.stage === stage);
    });

    lastResult = {
      dogAgeLabel: formatDogAgeDisplay(totalMonths),
      sizeLabel: SIZE_LABELS[selectedSize] || selectedSize,
      breedName: selectedBreed ? selectedBreed.name : "",
      stageLabel,
      humanAgeLabel,
      journeyPct: pctRounded
    };
  }

  function showEmptyState() {
    resultsPanel.classList.remove("has-results");
    emptyState.hidden = false;
    resultsContent.hidden = true;
    ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    journeyFill.style.width = "0%";
    journeyMarker.style.left = "0%";
    lastResult = null;
  }

  function resetAll() {
    selectedBreed = null;
    breedSelect.value = "";
    hideBreedInfo();
    setSizeActive("medium", SIZE_R.medium, true);
    applyAgeMonths(0, "slider");
    yearsInput.value = "0";
    monthsInput.value = "0";
    showEmptyState();
  }

  function downloadPdf() {
    if (!lastResult) {
      window.alert("Please calculate first, then download your results as PDF.");
      return;
    }

    const breedRow = lastResult.breedName
      ? `<tr><th>Breed</th><td>${lastResult.breedName}</td></tr>`
      : "";

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Dog Age Results</title>
  <style>
    @page { margin: 18mm; }
    body { font-family: system-ui, sans-serif; color: #2D2418; padding: 24px; max-width: 720px; margin: 0 auto; }
    h1 { font-size: 22px; margin: 0 0 8px; }
    p.sub { color: #7A7266; font-size: 13px; margin: 0 0 28px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid #EAE0D5; font-size: 15px; }
    th { color: #7A7266; font-weight: 600; width: 40%; }
    .human { font-size: 36px; font-weight: 700; color: #E8734A; margin: 24px 0 8px; }
    .human span { display: block; font-size: 12px; letter-spacing: 0.08em; color: #7A7266; font-weight: 600; }
    .note { margin-top: 32px; font-size: 12px; color: #7A7266; }
    .print-btn { margin-top: 20px; padding: 10px 18px; background: #E8734A; color: #fff; border: 0; border-radius: 10px; font-weight: 600; cursor: pointer; }
    @media print { .print-btn { display: none; } }
  </style>
</head>
<body>
  <h1>Dog Age Calculator Results</h1>
  <p class="sub">Veterinary epigenetic-age research — not the outdated ×7 rule.</p>
  <div class="human">${lastResult.humanAgeLabel}<span>HUMAN YEARS</span></div>
  <table>
    <tr><th>Dog age</th><td>${lastResult.dogAgeLabel}</td></tr>
    <tr><th>Size</th><td>${lastResult.sizeLabel}</td></tr>
    ${breedRow}
    <tr><th>Life stage</th><td>${lastResult.stageLabel}</td></tr>
    <tr><th>Life journey</th><td>${lastResult.journeyPct}%</td></tr>
  </table>
  <p class="note">Generated with Dog Age Calculator</p>
  <button class="print-btn" type="button" onclick="window.print()">Save / Print as PDF</button>
</body>
</html>`;

    // Prefer iframe print (works on file:// without blocked popups)
    const existing = document.getElementById("pdf-print-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "pdf-print-frame";
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow.document;
    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (err) {
        // Fallback: open blob in new tab if iframe print fails
        const blob = new Blob([html], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const win = window.open(url, "_blank");
        if (!win) {
          window.alert("Could not open the print dialog. Please allow pop-ups, then try again.");
        } else {
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
      }
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1000);
    };

    // Give the iframe a tick to render before printing
    setTimeout(triggerPrint, 250);
  }

  function shareWhatsApp() {
    if (!lastResult) return;
    const text = buildShareText(lastResult);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  function shareEmail() {
    if (!lastResult) return;
    const subject = "Dog Age Calculator Results";
    const body = buildShareText(lastResult);
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  btnCalculate.addEventListener("click", renderResults);
  btnReset.addEventListener("click", resetAll);
  btnPdf.addEventListener("click", downloadPdf);
  btnWhatsapp.addEventListener("click", shareWhatsApp);
  btnEmail.addEventListener("click", shareEmail);

  ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
  ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
  applyAgeMonths(0, "slider");
})();
