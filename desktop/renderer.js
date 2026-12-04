const catalogElement = document.querySelector("#catalog");
const catalogStatus = document.querySelector("#catalog-status");
const catalogSummary = document.querySelector("#catalog-summary");
const searchInput = document.querySelector("#search");
const selectedIds = new Set();
let cards = [];
let catalogLoaded = false;
let gameState;
let toastTimer;

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function reportError(error) {
  const message = error instanceof Error ? error.message : String(error);
  showToast(message);
  return message;
}

function setConnection(state, label) {
  document.querySelector("#connection-indicator").className =
    `connection-indicator ${state}`;
  document.querySelector("#connection-label").textContent = label;
}

function switchTab(name) {
  document.querySelectorAll(".section-tab").forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-current", active ? "page" : "false");
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.hidden = panel.id !== `${name}-panel`;
  });
}

document.querySelectorAll(".section-tab").forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

function createEmptyState(message) {
  const empty = document.createElement("p");
  empty.className = "empty-state";
  empty.textContent = message;
  return empty;
}

function renderCatalog() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const visibleCards = cards.filter((card) =>
    `${card.name} ${card.id} ${card.description}`
      .toLocaleLowerCase()
      .includes(query)
  );
  catalogElement.replaceChildren();

  if (visibleCards.length === 0) {
    catalogElement.append(
      createEmptyState(
        catalogLoaded
          ? "За цим запитом персонажів не знайдено."
          : "Щоб отримати персонажів із сервера, завантажте каталог."
      )
    );
    return;
  }

  for (const card of visibleCards) {
    const row = document.createElement("div");
    row.className = "character-row";

    if (card.error) {
      const error = document.createElement("span");
      error.className = "character-error";
      error.textContent = `${card.id}: ${card.error}`;
      row.append(error);
      catalogElement.append(row);
      continue;
    }

    const identity = document.createElement("div");
    identity.className = "identity";
    const portraitWrap = document.createElement("div");
    portraitWrap.className = "portrait-wrap";
    if (card.portraitUrl) {
      const portrait = document.createElement("img");
      portrait.className = "portrait";
      portrait.alt = `Портрет: ${card.name}`;
      portrait.src = card.portraitUrl;
      portrait.addEventListener("error", () => {
        portraitWrap.textContent = "Немає портрета";
      }, { once: true });
      portraitWrap.append(portrait);
    } else {
      portraitWrap.textContent = "Немає портрета";
    }

    const identityCopy = document.createElement("div");
    identityCopy.className = "identity-copy";
    const name = document.createElement("div");
    name.className = "character-name";
    name.textContent = card.name;
    const id = document.createElement("div");
    id.className = "character-id";
    id.textContent = card.id;
    identityCopy.append(name, id);
    identity.append(portraitWrap, identityCopy);

    const details = document.createElement("div");
    details.className = "character-details";
    const description = document.createElement("div");
    description.className = "character-description";
    description.textContent = card.description || "Опис відсутній.";
    const abilities = document.createElement("div");
    abilities.className = "character-abilities";
    abilities.textContent =
      card.abilities.map((ability) => ability.name).join(" · ") ||
      "Здібності не вказані";
    details.append(description, abilities);

    const selectLabel = document.createElement("label");
    selectLabel.className = "select-character";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedIds.has(card.id);
    checkbox.setAttribute("aria-label", `Додати ${card.name} до бою`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedIds.add(card.id);
      else selectedIds.delete(card.id);
      renderFighters();
    });
    const labelText = document.createElement("span");
    labelText.textContent = "До бою";
    selectLabel.append(checkbox, labelText);
    row.append(identity, details, selectLabel);
    catalogElement.append(row);
  }
}

function renderFighters() {
  const container = document.querySelector("#fighters");
  const chosen = cards.filter(
    (card) => selectedIds.has(card.id) && !card.error
  );
  document.querySelector("#fighter-count").textContent = String(chosen.length);
  container.replaceChildren();

  if (chosen.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-inline";
    empty.textContent = "Персонажів не вибрано. Додайте їх у каталозі.";
    container.append(empty);
  } else {
    for (const card of chosen) {
      const row = document.createElement("div");
      row.className = "fighter";
      const name = document.createElement("span");
      name.textContent = card.name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Прибрати";
      remove.setAttribute("aria-label", `Прибрати ${card.name} з команди`);
      remove.addEventListener("click", () => {
        selectedIds.delete(card.id);
        renderFighters();
        renderCatalog();
      });
      row.append(name, remove);
      container.append(row);
    }
  }
  document.querySelector("#start-game").disabled = chosen.length < 2;
}

document.querySelector("#refresh-catalog").addEventListener("click", async () => {
  const button = document.querySelector("#refresh-catalog");
  button.disabled = true;
  button.textContent = "Завантаження…";
  catalogLoaded = false;
  selectedIds.clear();
  catalogElement.replaceChildren(createEmptyState("Завантаження каталогу…"));
  catalogSummary.textContent = "Отримання персонажів та портретів.";
  catalogStatus.textContent = "";
  catalogStatus.classList.remove("error");
  setConnection("loading", "Завантаження каталогу");
  renderFighters();

  const removeProgressListener = window.desktop.onCatalogProgress(
    ({ complete, total }) => {
      catalogStatus.textContent = `Завантажено профілів: ${complete} з ${total}`;
    }
  );
  try {
    cards = await window.desktop.loadCatalog();
    catalogLoaded = true;
    const errors = cards.filter((card) => card.error).length;
    const loadedCount = cards.length - errors;
    catalogSummary.textContent =
      `${cards.length} персонажів · ${loadedCount} профілів завантажено`;
    catalogStatus.textContent = errors
      ? `Не вдалося завантажити ${errors} профілів. Перевірте з’єднання та повторіть спробу.`
      : "Каталог оновлено.";
    catalogStatus.classList.toggle("error", errors > 0);
    setConnection(errors ? "error" : "ready", errors ? "Є помилки API" : "API доступний");
    renderCatalog();
    renderFighters();
  } catch (error) {
    catalogLoaded = false;
    catalogSummary.textContent = "Каталог не завантажено.";
    catalogStatus.textContent = reportError(error);
    catalogStatus.classList.add("error");
    setConnection("error", "Помилка API");
    renderCatalog();
  } finally {
    removeProgressListener();
    button.disabled = false;
    button.textContent = catalogLoaded
      ? "Оновити каталог"
      : "Завантажити каталог";
  }
});

searchInput.addEventListener("input", renderCatalog);

function fillSelect(select, options, selectedValue) {
  select.replaceChildren();
  for (const value of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    option.selected = value === selectedValue;
    select.append(option);
  }
  select.disabled = options.length === 0;
}

function renderGameState(state) {
  gameState = state;
  const attacker = document.querySelector("#attacker");
  const previousAttacker = attacker.value;
  fillSelect(attacker, state.characters, previousAttacker);
  fillSelect(document.querySelector("#target"), state.characters);
  updateAbilities();

  const status = document.querySelector("#character-status");
  status.replaceChildren();
  for (const line of state.status) {
    const item = document.createElement("div");
    item.className = "status-item";
    item.textContent = line;
    status.append(item);
  }

  document.querySelector("#save-game").disabled = false;
  document.querySelector("#perform-turn").disabled = state.finished;
  document.querySelector("#game-state-label").textContent = state.finished
    ? "Битву завершено."
    : "Битва триває.";
}

function updateAbilities() {
  const attacker = document.querySelector("#attacker").value;
  const options = gameState?.abilities[attacker] ?? [];
  fillSelect(document.querySelector("#ability"), options);
  const target = document.querySelector("#target");
  if (target.options.length > 1 && target.value === attacker) {
    target.selectedIndex = (target.selectedIndex + 1) % target.options.length;
  }
  document.querySelector("#perform-turn").disabled =
    !gameState || gameState.finished || !attacker || !target.value || !options.length;
}

document.querySelector("#attacker").addEventListener("change", updateAbilities);
document.querySelector("#target").addEventListener("change", updateAbilities);

document.querySelector("#start-game").addEventListener("click", async () => {
  const log = document.querySelector("#battle-log");
  log.textContent = "Створення битви…";
  try {
    const state = await window.desktop.startGame(
      cards.filter((card) => selectedIds.has(card.id)).map((card) => card.id)
    );
    renderGameState(state);
    switchTab("game");
  } catch (error) {
    reportError(error);
  }
});

document.querySelector("#turn-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = document.querySelector("#perform-turn");
  button.disabled = true;
  try {
    const state = await window.desktop.performTurn({
      attacker: document.querySelector("#attacker").value,
      target: document.querySelector("#target").value,
      ability: document.querySelector("#ability").value,
    });
    renderGameState(state);
  } catch (error) {
    reportError(error);
    updateAbilities();
  }
});

document.querySelector("#save-game").addEventListener("click", async () => {
  try {
    showToast(await window.desktop.saveGame());
  } catch (error) {
    reportError(error);
  }
});

document.querySelector("#load-game").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  button.textContent = "Завантаження…";
  document.querySelector("#game-state-label").textContent =
    "Завантаження збереження.";
  try {
    const state = await window.desktop.loadGame();
    renderGameState(state);
    switchTab("game");
    showToast("Збереження завантажено.");
  } catch (error) {
    document.querySelector("#game-state-label").textContent =
      "Не вдалося завантажити гру.";
    reportError(error);
  } finally {
    button.disabled = false;
    button.textContent = "Завантажити сейв";
  }
});

if (window.desktop) {
  window.desktop.onGameEvent(({ type, message }) => {
    const log = document.querySelector("#battle-log");
    if (
      log.textContent.startsWith("Ходи та результати") ||
      log.textContent.startsWith("Створення битви…")
    ) {
      log.textContent = "";
    }
    const cleanMessage = message.replace(/\u{1F3C6}/gu, "").trim();
    const prefix = type === "error" ? "Помилка: " : type === "header" ? "\n" : "";
    log.textContent += `${log.textContent ? "\n" : ""}${prefix}${cleanMessage}`;
    log.scrollTop = log.scrollHeight;
  });
}

document.addEventListener("keydown", (event) => {
  if (!event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === "1") {
    event.preventDefault();
    switchTab("catalog");
  } else if (event.key === "2") {
    event.preventDefault();
    switchTab("game");
  } else if (event.key.toLocaleLowerCase() === "s" && !document.querySelector("#save-game").disabled) {
    event.preventDefault();
    document.querySelector("#save-game").click();
  } else if (event.key.toLocaleLowerCase() === "f" && !document.querySelector("#catalog-panel").hidden) {
    event.preventDefault();
    searchInput.focus();
  }
});
