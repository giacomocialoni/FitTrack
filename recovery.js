const storageKey = "fittrack.recoveryCheckins";
const form = document.querySelector("#recovery-form");
const energyInput = document.querySelector("#recovery-energy");
const sorenessInput = document.querySelector("#recovery-soreness");
const status = document.querySelector("#recovery-status");
const summary = document.querySelector("#recovery-summary");
const historyList = document.querySelector("#recovery-history");

const scaleGroups = document.querySelectorAll("[data-scale-for]");

let entries = [];
let readFailed = false;

function getLocalDateKey(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isValidDateKey(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function isValidEntry(entry) {
  return (
    entry !== null &&
    typeof entry === "object" &&
    typeof entry.id === "string" &&
    typeof entry.date === "string" &&
    isValidDateKey(entry.date) &&
    (entry.sleepHours === undefined ||
      (Number.isFinite(entry.sleepHours) &&
        entry.sleepHours >= 0 &&
        entry.sleepHours <= 16)) &&
    Number.isInteger(entry.energy) &&
    entry.energy >= 1 &&
    entry.energy <= 5 &&
    Number.isInteger(entry.soreness) &&
    entry.soreness >= 1 &&
    entry.soreness <= 5 &&
    typeof entry.savedAt === "string" &&
    Number.isFinite(Date.parse(entry.savedAt))
  );
}

function loadEntries() {
  const stored = window.localStorage.getItem(storageKey);
  if (stored === null) {
    return [];
  }
  const parsed = JSON.parse(stored);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.entries) ||
    new Set(parsed.entries.map((entry) => entry?.id)).size !== parsed.entries.length ||
    new Set(parsed.entries.map((entry) => entry?.date)).size !== parsed.entries.length ||
    !parsed.entries.every(isValidEntry)
  ) {
    throw new Error("I check-in salvati non hanno un formato valido.");
  }
  return parsed.entries;
}

function getTodayEntry() {
  const todayKey = getLocalDateKey(new Date());
  return entries.find((entry) => entry.date === todayKey) ?? null;
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.dataset.state = isError ? "error" : "success";
}

function syncScales() {
  for (const group of scaleGroups) {
    const select = document.getElementById(group.dataset.scaleFor);
    const output = document.getElementById(`${group.dataset.scaleFor}-text`);
    for (const button of group.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.value === select.value));
      button.disabled = select.disabled;
    }
    output.textContent = select.selectedOptions[0]?.textContent ?? "";
  }
}

function buildScales() {
  for (const group of scaleGroups) {
    const select = document.getElementById(group.dataset.scaleFor);
    group.replaceChildren(
      ...[...select.options].map((option) => {
        const button = document.createElement("button");
        button.type = "button";
        button.value = option.value;
        button.textContent = option.value;
        button.setAttribute("aria-label", option.textContent);
        button.addEventListener("click", () => {
          select.value = option.value;
          syncScales();
        });
        return button;
      }),
    );
  }
}

function render() {
  const todayEntry = getTodayEntry();
  if (todayEntry) {
    energyInput.value = String(todayEntry.energy);
    sorenessInput.value = String(todayEntry.soreness);
  } else {
    energyInput.value = "3";
    sorenessInput.value = "3";
  }

  const disabled = readFailed;
  form.querySelectorAll("input, select, button").forEach((control) => {
    control.disabled = disabled;
  });
  if (disabled) {
    summary.textContent =
      "I check-in esistenti non sono leggibili; non verranno sovrascritti.";
  } else if (todayEntry) {
    const energyText = energyInput.selectedOptions[0].textContent.toLocaleLowerCase("it-IT");
    const sorenessText = sorenessInput.selectedOptions[0].textContent.toLocaleLowerCase("it-IT");
    summary.textContent =
      `Oggi: energia ${energyText} · indolenzimento ${sorenessText}. È un promemoria personale, non una valutazione clinica.`;
  } else {
    summary.textContent = "Puoi aggiornare il check-in di oggi in qualsiasi momento.";
  }

  const recentEntries = [...entries]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 7);
  historyList.replaceChildren(
    ...recentEntries.map((entry) => {
      const item = document.createElement("li");
      const date = document.createElement("span");
      date.textContent = new Intl.DateTimeFormat("it-IT", {
        day: "numeric",
        month: "short",
      }).format(new Date(`${entry.date}T12:00:00`));
      const metrics = document.createElement("strong");
      metrics.textContent = `E ${entry.energy} · I ${entry.soreness}`;
      item.setAttribute(
        "aria-label",
        `${date.textContent}: energia ${entry.energy} su 5, indolenzimento ${entry.soreness} su 5`,
      );
      item.append(date, metrics);
      return item;
    }),
  );
  syncScales();
}

function saveCheckin(event) {
  event.preventDefault();
  const energy = Number(energyInput.value);
  const soreness = Number(sorenessInput.value);
  if (
    !Number.isInteger(energy) ||
    energy < 1 ||
    energy > 5 ||
    !Number.isInteger(soreness) ||
    soreness < 1 ||
    soreness > 5
  ) {
    setStatus("Seleziona un valore di energia e indolenzimento da 1 a 5.", true);
    return;
  }

  const today = getLocalDateKey(new Date());
  const existing = entries.find((entry) => entry.date === today);
  const nextEntry = {
    ...existing,
    id: existing?.id ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
    date: today,
    energy,
    soreness,
    savedAt: new Date().toISOString(),
  };
  const nextEntries = existing
    ? entries.map((entry) => (entry.date === today ? nextEntry : entry))
    : [...entries, nextEntry];
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({ version: 1, entries: nextEntries }),
    );
  } catch (error) {
    console.error("Salvataggio del check-in non riuscito.", error);
    setStatus("Salvataggio non riuscito; i dati precedenti sono rimasti intatti.", true);
    return;
  }

  entries = nextEntries;
  setStatus(existing ? "Check-in di oggi aggiornato." : "Check-in di oggi salvato.");
  render();
}

export function initializeRecovery() {
  try {
    entries = loadEntries();
  } catch (error) {
    console.error("Caricamento dei check-in non riuscito.", error);
    readFailed = true;
    setStatus("I check-in salvati non sono leggibili e non verranno sovrascritti.", true);
  }
  form.addEventListener("submit", saveCheckin);
  buildScales();
  render();
}
