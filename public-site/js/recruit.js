(function () {
  const reqList = document.getElementById("req-list");
  const hint = document.getElementById("apps-hint");
  const list = document.getElementById("apps-list");
  if (!reqList || !list) return;

  function statusLabel(status) {
    if (status === "accepted") return "Przyjęte";
    if (status === "rejected") return "Odrzucone";
    return "Oczekuje";
  }

function esc(value) {
    return String(value || "").replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char]));
  }

  function card(app, staff) {
    const actions =
      staff && app.status === "pending"
        ? `<div class="row" style="margin-top:0.8rem">
            <button type="button" class="btn btn-accent" data-decide="accept" data-id="${esc(app.id)}">Przyjmij</button>
            <button type="button" class="btn btn-ghost" data-decide="reject" data-id="${esc(app.id)}">Odrzuć</button>
          </div>`
        : "";
    const a = app.answers || {};
    return `<article class="app-card">
      <div class="row" style="justify-content:space-between;align-items:center">
        <h3 class="serif" style="margin:0">${esc(app.userTag || "Gracz")}</h3>
        <span class="status-pill ${esc(app.status)}">${statusLabel(app.status)}</span>
      </div>
      <p class="moss" style="margin:0.6rem 0 0"><strong>Nick MC:</strong> ${esc(a.nick)} · <strong>Wiek:</strong> ${esc(a.age)} · <strong>Ranga:</strong> ${esc(a.rank)}</p>
      <p class="moss" style="margin:0.4rem 0 0"><strong>Doświadczenie:</strong> ${esc(a.experience)}</p>
      <p class="moss" style="margin:0.4rem 0 0"><strong>Dlaczego:</strong> ${esc(a.why)}</p>
      ${actions}
    </article>`;
  }

  async function decide(id, action) {
    const res = await fetch(`/api/rekrutacja/${id}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      hint.textContent = data.error || "Nie udało się zapisać decyzji.";
      return;
    }
    await load();
  }

  async function load() {
    const res = await fetch("/api/rekrutacja");
    const data = await res.json().catch(() => ({}));
    reqList.innerHTML = (data.requirements || []).map((line) => `<li>${esc(line)}</li>`).join("");
    const apps = data.applications || [];
    if (!data.me || !data.me.id) {
      hint.innerHTML = 'Zaloguj się Discordem w <a href="/login">panelu</a>, żeby zobaczyć swoje podanie. Administracja potwierdza tu i na Discordzie.';
    } else if (data.staff) {
      hint.textContent = apps.length ? "Kolejka podań — przyjmij albo odrzuć. Bot dopisze decyzję na Discordzie." : "Brak podań.";
    } else {
      hint.textContent = apps.length ? "Twoje podania:" : "Nie masz jeszcze podania. Złóż je przyciskiem Rekrutacja na Discordzie.";
    }
    list.innerHTML = apps.map((app) => card(app, Boolean(data.staff))).join("");
  }

  list.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-decide]");
    if (!btn) return;
    void decide(btn.getAttribute("data-id"), btn.getAttribute("data-decide"));
  });

  void load();
})();
