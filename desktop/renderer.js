const catalogElement = document.querySelector("#catalog");
const catalogStatus = document.querySelector("#catalog-status");
const searchInput = document.querySelector("#search");
const selectedIds = new Set();
let cards = [];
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

function switchTab(name) {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === name);
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `${name}-panel`);
  });
}

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

function renderCatalog() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const visibleCards = cards.filter((card) =>
    `${card.name} ${card.id} ${card.description}`
      .toLocaleLowerCase()
      .includes(query)
  );
  catalogElement.replaceChildren();

  for (const card of visibleCards) {
    const article = document.createElement("article");
    article.className = "character-card";

    if (card.error) {
      article.innerHTML = `<div class="card-error">Не вдалося завантажити ${escapeHtml(card.id)}<br>${escapeHtml(card.error)}</div>`;
      catalogElement.append(article);
      continue;
    }

    const portrait = card.portraitUrl
      ? `<img class="portrait" src="${escapeHtml(card.portraitUrl)}" alt="Портрет ${escapeHtml(card.name)}">`
      : `<div class="portrait-placeholder">✦</div>`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedIds.has(card.id);
    checkbox.setAttribute("aria-label", `Додати ${card.name} до битви`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedIds.add(card.id);
      else selectedIds.delete(card.id);
      renderFighters();
    });

    article.innerHTML = `
      <div class="portrait-wrap">${portrait}<span class="card-id">${escapeHtml(card.id)}</span><label class="select-card"></label></div>
      <div class="card-copy">
        <div class="card-title"><h3 title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</h3><span>CHARACTER</span></div>
        <p class="card-description">${escapeHtml(card.description || "Опис відсутній.")}</p>
        <div class="card-abilities">${escapeHtml(card.abilities.map((ability) => ability.name).join(" · ") || "Здібності не вказані")}</div>
      </div>`;
    article.querySelector(".select-card").append(checkbox, document.createTextNode(" До битви"));
    catalogElement.append(article);
  }
  if (visibleCards.length === 0 && cards.length > 0) {
    catalogElement.innerHTML = '<p class="muted">За цим запитом персонажів не знайдено.</p>';
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function renderFighters() {
  const container = document.querySelector("#fighters");
  const chosen = cards.filter((card) => selectedIds.has(card.id) && !card.error);
  document.querySelector("#fighter-count").textContent = String(chosen.length);
  container.replaceChildren();
  if (chosen.length === 0) {
    container.innerHTML = '<p class="muted">Персонажів ще не обрано.</p>';
  } else {
    for (const card of chosen) {
      const row = document.createElement("div");
      row.className = "fighter";
      const name = document.createElement("span");
      name.textContent = card.name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Видалити ${card.name}`);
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
  selectedIds.clear();
  catalogElement.replaceChildren();
  catalogStatus.textContent = "Завантаження персонажів і портретів...";
  const removeProgressListener = window.desktop.onCatalogProgress(({ complete, total }) => {
    catalogStatus.textContent = `Завантажено профілів: ${complete} / ${total}`;
  });
  try {
    cards = await window.desktop.loadCatalog();
    const errors = cards.filter((card) => card.error).length;
    catalogStatus.textContent = errors
      ? `Усього персонажів: ${cards.length}. Не вдалося завантажити: ${errors}. Перевірте підключення та оновіть архів.`
      : `Усі персонажі завантажені: ${cards.length}.`;
    renderCatalog();
    renderFighters();
  } catch (error) {
    catalogStatus.textContent = reportError(error);
  } finally {
    removeProgressListener();
    button.disabled = false;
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
    ? "Битву завершено"
    : "Битва триває";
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

document.querySelector("#perform-turn").addEventListener("click", async () => {
  try {
    const state = await window.desktop.performTurn({
      attacker: document.querySelector("#attacker").value,
      target: document.querySelector("#target").value,
      ability: document.querySelector("#ability").value,
    });
    renderGameState(state);
  } catch (error) {
    reportError(error);
  }
});

document.querySelector("#save-game").addEventListener("click", async () => {
  try {
    showToast(await window.desktop.saveGame());
  } catch (error) {
    reportError(error);
  }
});

document.querySelector("#load-game").addEventListener("click", async () => {
  const button = document.querySelector("#load-game");
  button.disabled = true;
  try {
    const state = await window.desktop.loadGame();
    renderGameState(state);
    switchTab("game");
    showToast("Збережену гру завантажено.");
  } catch (error) {
    reportError(error);
  } finally {
    button.disabled = false;
  }
});

window.desktop.onGameEvent(({ type, message }) => {
  const log = document.querySelector("#battle-log");
  if (log.textContent.startsWith("Ласкаво просимо")) log.textContent = "";
  const prefix = type === "error" ? "ПОМИЛКА · " : type === "header" ? "\n" : "";
  log.textContent += `${log.textContent ? "\n" : ""}${prefix}${message}`;
  log.scrollTop = log.scrollHeight;
});
