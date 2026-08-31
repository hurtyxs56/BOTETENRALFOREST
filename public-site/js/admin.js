(function () {
  const VIEWS = ["dashboard", "commands", "shop", "tickets", "autorole", "voice-time", "top-time", "settings", "players"];
  const PATHS = {
    "/panel": "dashboard",
    "/panel/": "dashboard",
    "/panel/commands": "commands",
    "/panel/shop": "shop",
    "/panel/tickets": "tickets",
    "/panel/autorole": "autorole",
    "/panel/voice-time": "voice-time",
    "/panel/top-time": "top-time",
    "/panel/settings": "settings",
    "/panel/players": "players"
  };

  function esc(v) {
    return String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function toast(text, kind) {
    const host = document.getElementById("toasts");
    const el = document.createElement("div");
    el.className = `toast ${kind || "info"}`;
    el.textContent = text;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
  async function api(path, opts) {
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Błąd API");
    return data;
  }
  function money(n, symbol, pos) {
    const v = Number(n) || 0;
    return pos === "after" ? `${v} ${symbol}` : `${symbol}${v}`;
  }
  function fmtTime(ms) {
    const s = Math.floor((Number(ms) || 0) / 1000);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h) return `${h} godz. ${m} min`;
    return `${m} min`;
  }
  function currentView() {
    const hash = (location.hash || "").replace(/^#\/?/, "");
    if (VIEWS.includes(hash)) return hash;
    const raw = location.pathname.replace(/\/$/, "") || "/panel";
    return PATHS[raw] || PATHS[location.pathname] || "dashboard";
  }

  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("admin-backdrop");
  document.getElementById("admin-open")?.addEventListener("click", () => {
    sidebar.classList.add("is-open");
    backdrop.classList.add("is-open");
  });
  backdrop?.addEventListener("click", () => {
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-open");
  });

  function setNav(name) {
    document.querySelectorAll(".side-link").forEach((a) => a.classList.toggle("is-active", a.getAttribute("data-view") === name));
    document.querySelectorAll(".admin-view").forEach((el) => {
      el.hidden = el.getAttribute("data-view") !== name;
    });
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-open");
  }

  function modal(html) {
    const box = document.getElementById("modal");
    box.innerHTML = `<article class="forest-card modal-card">${html}</article>`;
    box.classList.add("is-open");
    box.onclick = (e) => {
      if (e.target === box) box.classList.remove("is-open");
    };
  }
  function closeModal() {
    document.getElementById("modal").classList.remove("is-open");
  }

  async function loadDashboard() {
    try {
      const data = await api("/api/admin/overview");
      const c = data.counts || {};
      const cmds = (window.BOT_COMMANDS || []).length;
      const botOn = Boolean(data.bot && data.bot.ready);
      document.getElementById("sys-dot").classList.toggle("on", botOn);
      document.getElementById("sys-label").textContent = botOn ? "System online" : "Bot offline";
      document.getElementById("dash-online").textContent = botOn ? "● System online" : "● Bot offline";
      document.getElementById("st-api").textContent = "online";
      document.getElementById("st-cmd").textContent = String(cmds);
      document.getElementById("st-shop").textContent = String(c.shopItems != null ? c.shopItems : 0);
      document.getElementById("st-players").textContent = String(c.players != null ? c.players : c.keys != null ? c.keys : "—");
      document.getElementById("st-dc").textContent = botOn ? "online" : "offline";
      document.getElementById("st-db").textContent = data.storage || "pliki JSON";
      const setup = data.setup || {};
      document.getElementById("activity").innerHTML = [
        ["Tickety", setup.tickets],
        ["Weryfikacja", setup.verify],
        ["Regulamin", setup.rules],
        ["Logi", setup.logs],
        ["Rekrutacja", setup.recruitment]
      ]
        .map(([n, ok]) => `<div class="am-row"><span>${esc(n)}</span><span class="status-pill ${ok ? "accepted" : "pending"}">${ok ? "OK" : "brak /setup"}</span></div>`)
        .join("");
    } catch (e) {
      document.getElementById("dash-online").textContent = e.message;
    }
  }

  let cmdSettings = {};
  let cmdGroup = "Wszystkie";
  function paintCommands() {
    const catalog = window.BOT_COMMANDS || [];
    const needle = (document.getElementById("q").value || "").toLowerCase();
    const list = catalog.filter(
      (c) => (cmdGroup === "Wszystkie" || c.group === cmdGroup) && (!needle || c.name.includes(needle) || c.description.toLowerCase().includes(needle))
    );
    document.getElementById("grid").innerHTML = list
      .map((c) => {
        const s = cmdSettings[c.name] || { enabled: true, cooldown: 0 };
        const fields = c.fields || ["enabled", "cooldown"];
        const extra = [
          fields.includes("chance")
            ? `<label class="label">Szansa %</label><input class="field" data-f="chance" type="number" min="0" max="100" value="${esc(s.chance ?? "")}" />`
            : "",
          fields.includes("min") ? `<label class="label">Minimum</label><input class="field" data-f="min" type="number" value="${esc(s.min ?? "")}" />` : "",
          fields.includes("max") ? `<label class="label">Maksimum</label><input class="field" data-f="max" type="number" value="${esc(s.max ?? "")}" />` : ""
        ].join("");
        return `<article class="forest-card cmd-card" data-cmd="${esc(c.name)}">
          <span class="cmd">${esc(c.usage)}</span>
          <p class="moss" style="margin:.4rem 0">${esc(c.description)}</p>
          <label class="switch-row"><span>Włączona</span><input class="switch" data-f="enabled" type="checkbox" ${s.enabled !== false ? "checked" : ""} /></label>
          ${fields.includes("cooldown") ? `<label class="label" style="margin-top:.6rem">Cooldown (s)</label><input class="field" data-f="cooldown" type="number" min="0" value="${esc(s.cooldown || 0)}" />` : ""}
          ${extra}
          <button type="button" class="btn btn-accent" data-save style="margin-top:.8rem">Zapisz</button>
        </article>`;
      })
      .join("");
  }
  async function loadCommands() {
    const catalog = window.BOT_COMMANDS || [];
    try {
      cmdSettings = (await api("/api/admin/commands")).commands || {};
    } catch (e) {
      toast(e.message, "err");
    }
    const groups = ["Wszystkie", ...new Set(catalog.map((c) => c.group))];
    const chips = document.getElementById("chips");
    chips.innerHTML = groups
      .map((g) => `<button type="button" class="${g === cmdGroup ? "btn btn-accent" : "btn btn-ghost"}" data-g="${esc(g)}">${esc(g)}</button>`)
      .join("");
    paintCommands();
  }

  let shopItems = [];
  async function loadShop() {
    try {
      shopItems = (await api("/api/admin/shop")).items || [];
      document.getElementById("shop-list").innerHTML = shopItems.length
        ? shopItems
            .map(
              (it) => `<article class="forest-card" style="margin-top:.8rem;padding:1rem">
          <strong>${esc(it.name)}</strong> · ${esc(it.price)} · ${esc(it.category)}
          <p class="moss" style="margin:.4rem 0">${esc(it.description)}</p>
          <p class="moss">Efekt: ${esc(it.effect)} ${esc(it.effectValue)}</p>
          <div class="row" style="margin-top:.6rem">
            <button type="button" class="btn btn-ghost" data-edit="${esc(it.id)}">Edytuj</button>
            <button type="button" class="btn btn-danger" data-del="${esc(it.id)}">Usuń</button>
          </div></article>`
            )
            .join("")
        : '<p class="moss">Brak przedmiotów.</p>';
    } catch (e) {
      document.getElementById("shop-list").innerHTML = `<p class="moss" style="color:var(--danger)">${esc(e.message)}</p>`;
    }
  }
  function openShopForm(it) {
    document.getElementById("shop-form").hidden = false;
    document.getElementById("shop-form-title").textContent = it ? "Edytuj przedmiot" : "Nowy przedmiot";
    document.getElementById("f-id").value = it ? it.id : "";
    document.getElementById("f-name").value = it ? it.name : "";
    document.getElementById("f-price").value = it ? it.price : 0;
    document.getElementById("f-cat").value = it ? it.category : "ranga";
    document.getElementById("f-desc").value = it ? it.description : "";
    document.getElementById("f-eff").value = it ? it.effect : "ranga";
    document.getElementById("f-val").value = it ? it.effectValue : "";
  }

  async function loadTickets() {
    try {
      const t = (await api("/api/admin/tickets")).tickets || {};
      document.getElementById("t-on").checked = t.enabled !== false;
      document.getElementById("t-cat").value = t.ticketsCategoryId || "";
      document.getElementById("t-role").value = t.ticketStaffRoleId || "";
      document.getElementById("t-logs").value = t.logsChannelId || "";
      document.getElementById("t-panel").value = t.ticketPanelChannelId || "";
      document.getElementById("t-title").value = t.ticketPanelTitle || "Ticket Easy HC";
      document.getElementById("t-btn").value = t.ticketButtonText || "Otwórz ticket";
      document.getElementById("t-color").value = t.ticketButtonColor || "success";
      document.getElementById("t-desc").value = t.ticketPanelDescription || "";
    } catch (e) {
      toast(e.message, "err");
    }
  }

  async function loadAutorole() {
    try {
      const a = (await api("/api/admin/autorole")).autorole || {};
      document.getElementById("a-on").checked = Boolean(a.enabled);
      document.getElementById("a-role").value = a.roleId || "";
    } catch (e) {
      toast(e.message, "err");
    }
  }

  async function loadVoice() {
    try {
      const s = (await api("/api/admin/voice-time")).settings || {};
      const rw = s.rewards || {};
      document.getElementById("v-on").checked = s.enabled !== false;
      document.getElementById("v-ch").value = s.reportChannelId || "";
      document.getElementById("v-jl").checked = Boolean(s.notifyJoinLeave);
      document.getElementById("v-sv").checked = Boolean(s.notifyServer);
      document.getElementById("v-w").checked = s.weeklyRanking !== false;
      document.getElementById("v-m").checked = s.monthlyRanking !== false;
      document.querySelector('[data-rw="1"]').value = rw[1] || "";
      document.querySelector('[data-rw="2"]').value = rw[2] || "";
      document.querySelector('[data-rw="3"]').value = rw[3] || "";
    } catch (e) {
      toast(e.message, "err");
    }
  }

  let topPeriod = "week";
  async function loadTop() {
    try {
      const data = await api(`/api/admin/top-time?period=${topPeriod}`);
      const rows = data.ranking || [];
      document.getElementById("ranks").innerHTML = rows.length
        ? rows
            .map((row, i) => {
              const cls = i === 0 ? "rank-1" : i === 1 ? "rank-2" : i === 2 ? "rank-3" : "";
              return `<article class="forest-card ${cls}" style="margin-top:.55rem;padding:.85rem 1rem;display:flex;gap:.85rem;align-items:center">
              <strong style="width:2rem">${i + 1}</strong>
              <img src="${esc(row.avatar || "")}" alt="" width="36" height="36" style="border-radius:99px;background:#06140E" />
              <span style="flex:1"><strong>${esc(row.displayName)}</strong><br><span class="moss">${esc(row.username)}</span></span>
              <span>${esc(fmtTime(row.time))}</span>
            </article>`;
            })
            .join("")
        : '<p class="moss">Brak danych — nikt jeszcze nie siedział na VC od włączenia trackera.</p>';
    } catch (e) {
      document.getElementById("ranks").innerHTML = `<p class="moss" style="color:var(--danger)">${esc(e.message)}</p>`;
    }
  }

  async function loadSettings() {
    try {
      const s = (await api("/api/admin/settings")).settings || {};
      document.getElementById("s-sym").value = s.symbol || "$";
      document.getElementById("s-pos").value = s.symbolPosition || "before";
      document.getElementById("s-w").value = s.startWallet ?? 0;
      document.getElementById("s-b").value = s.startBank ?? 0;
      document.getElementById("s-t").value = s.tax ?? 0;
    } catch (e) {
      toast(e.message, "err");
    }
  }

  let pack = { players: [], symbol: "$", symbolPosition: "before" };
  function paintPlayers() {
    const n = (document.getElementById("pq").value || "").toLowerCase();
    const rows = (pack.players || []).filter(
      (p) => !n || (p.discordTag || "").toLowerCase().includes(n) || (p.nick || "").toLowerCase().includes(n)
    );
    document.getElementById("plist").innerHTML = rows.length
      ? rows
          .map(
            (p) => `<div class="player-row" data-id="${esc(p.discordId)}">
          <img src="${esc(p.avatar)}" width="32" height="32" alt="" style="border-radius:99px" />
          <span><strong>${esc(p.discordTag)}</strong><br><span class="moss">${esc(p.nick || "—")}</span></span>
          <span class="hide-sm">${esc(money(p.wallet, pack.symbol, pack.symbolPosition))}</span>
          <span class="hide-sm">${esc(money(p.bank, pack.symbol, pack.symbolPosition))}</span>
          <button type="button" class="btn btn-ghost" data-ed="${esc(p.discordId)}">Edytuj</button>
        </div>`
          )
          .join("")
      : '<p class="moss">Brak graczy (klucze / salda).</p>';
  }
  async function loadPlayers() {
    try {
      pack = await api("/api/admin/players");
      paintPlayers();
    } catch (e) {
      document.getElementById("plist").innerHTML = `<p class="moss" style="color:var(--danger)">${esc(e.message)}</p>`;
    }
  }

  const loaders = {
    dashboard: loadDashboard,
    commands: loadCommands,
    shop: loadShop,
    tickets: loadTickets,
    autorole: loadAutorole,
    "voice-time": loadVoice,
    "top-time": loadTop,
    settings: loadSettings,
    players: loadPlayers
  };

  function show(name) {
    if (!VIEWS.includes(name)) name = "dashboard";
    setNav(name);
    loaders[name]();
  }

  document.getElementById("chips").onclick = (e) => {
    const b = e.target.closest("[data-g]");
    if (!b) return;
    cmdGroup = b.getAttribute("data-g");
    document.querySelectorAll("#chips button").forEach((x) => (x.className = x.getAttribute("data-g") === cmdGroup ? "btn btn-accent" : "btn btn-ghost"));
    paintCommands();
  };
  document.getElementById("q").oninput = paintCommands;
  document.getElementById("grid").onclick = async (e) => {
    const btn = e.target.closest("[data-save]");
    if (!btn) return;
    const card = btn.closest("[data-cmd]");
    const name = card.getAttribute("data-cmd");
    const body = {
      enabled: card.querySelector("[data-f=enabled]").checked,
      cooldown: Number(card.querySelector("[data-f=cooldown]")?.value || 0)
    };
    const chance = card.querySelector("[data-f=chance]");
    const min = card.querySelector("[data-f=min]");
    const max = card.querySelector("[data-f=max]");
    if (chance && chance.value !== "") body.chance = Number(chance.value);
    if (min && min.value !== "") body.min = Number(min.value);
    if (max && max.value !== "") body.max = Number(max.value);
    btn.disabled = true;
    btn.textContent = "Zapisywanie…";
    try {
      const out = await api(`/api/admin/commands/${name}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      cmdSettings[name] = out.command;
      toast("✓ Zapisano", "ok");
    } catch (err) {
      toast("✕ " + err.message, "err");
    }
    btn.disabled = false;
    btn.textContent = "Zapisz";
  };

  document.getElementById("shop-add").onclick = () => openShopForm(null);
  document.getElementById("f-cancel").onclick = () => {
    document.getElementById("shop-form").hidden = true;
  };
  document.getElementById("f-ok").onclick = async () => {
    const payload = {
      name: document.getElementById("f-name").value,
      price: Number(document.getElementById("f-price").value),
      category: document.getElementById("f-cat").value,
      description: document.getElementById("f-desc").value,
      effect: document.getElementById("f-eff").value,
      effectValue: document.getElementById("f-val").value
    };
    if (!payload.name.trim()) {
      toast("Podaj nazwę", "err");
      return;
    }
    const id = document.getElementById("f-id").value;
    try {
      if (id) await api(`/api/admin/shop/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      else await api("/api/admin/shop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      toast("✓ Zapisano", "ok");
      document.getElementById("shop-form").hidden = true;
      await loadShop();
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
  };
  document.getElementById("shop-list").onclick = (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) openShopForm(shopItems.find((x) => x.id === edit.getAttribute("data-edit")));
    if (del) {
      modal(`<h2 class="serif">Usunąć przedmiot?</h2><p class="moss">Tej operacji nie można cofnąć z poziomu panelu.</p>
        <div class="row"><button type="button" class="btn btn-danger" id="yes">Usuń</button><button type="button" class="btn btn-ghost" id="no">Anuluj</button></div>`);
      document.getElementById("no").onclick = closeModal;
      document.getElementById("yes").onclick = async () => {
        try {
          await api(`/api/admin/shop/${del.getAttribute("data-del")}`, { method: "DELETE" });
          toast("✓ Usunięto", "ok");
          closeModal();
          await loadShop();
        } catch (err) {
          toast("✕ " + err.message, "err");
        }
      };
    }
  };

  document.getElementById("t-save").onclick = async () => {
    const btn = document.getElementById("t-save");
    btn.disabled = true;
    btn.textContent = "Zapisywanie…";
    try {
      await api("/api/admin/tickets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: document.getElementById("t-on").checked,
          ticketsCategoryId: document.getElementById("t-cat").value,
          ticketStaffRoleId: document.getElementById("t-role").value,
          logsChannelId: document.getElementById("t-logs").value,
          ticketPanelChannelId: document.getElementById("t-panel").value,
          ticketPanelTitle: document.getElementById("t-title").value,
          ticketButtonText: document.getElementById("t-btn").value,
          ticketButtonColor: document.getElementById("t-color").value,
          ticketPanelDescription: document.getElementById("t-desc").value
        })
      });
      toast("✓ Zapisano", "ok");
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
    btn.disabled = false;
    btn.textContent = "Zapisz ustawienia";
  };
  document.getElementById("t-send").onclick = async () => {
    try {
      await api("/api/admin/tickets/send", { method: "POST" });
      toast("✓ Zlecono wysłanie panelu", "ok");
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
  };

  document.getElementById("a-save").onclick = async () => {
    const btn = document.getElementById("a-save");
    btn.disabled = true;
    btn.textContent = "Zapisywanie…";
    try {
      await api("/api/admin/autorole", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: document.getElementById("a-on").checked, roleId: document.getElementById("a-role").value })
      });
      toast("✓ Zapisano", "ok");
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
    btn.disabled = false;
    btn.textContent = "Zapisz";
  };

  document.getElementById("v-save").onclick = async () => {
    const btn = document.getElementById("v-save");
    btn.disabled = true;
    btn.textContent = "Zapisywanie…";
    try {
      await api("/api/admin/voice-time", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: document.getElementById("v-on").checked,
          reportChannelId: document.getElementById("v-ch").value,
          notifyJoinLeave: document.getElementById("v-jl").checked,
          notifyServer: document.getElementById("v-sv").checked,
          weeklyRanking: document.getElementById("v-w").checked,
          monthlyRanking: document.getElementById("v-m").checked,
          rewards: {
            1: document.querySelector('[data-rw="1"]').value,
            2: document.querySelector('[data-rw="2"]').value,
            3: document.querySelector('[data-rw="3"]').value
          }
        })
      });
      toast("✓ Zapisano", "ok");
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
    btn.disabled = false;
    btn.textContent = "Zapisz";
  };

  document.getElementById("per").onclick = (e) => {
    const b = e.target.closest("[data-p]");
    if (!b) return;
    topPeriod = b.getAttribute("data-p");
    document.querySelectorAll("#per button").forEach((x) => (x.className = x === b ? "btn btn-accent" : "btn btn-ghost"));
    loadTop();
  };

  document.getElementById("s-save").onclick = async () => {
    const btn = document.getElementById("s-save");
    btn.disabled = true;
    btn.textContent = "Zapisywanie…";
    try {
      await api("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol: document.getElementById("s-sym").value,
          symbolPosition: document.getElementById("s-pos").value,
          startWallet: Number(document.getElementById("s-w").value),
          startBank: Number(document.getElementById("s-b").value),
          tax: Number(document.getElementById("s-t").value)
        })
      });
      toast("✓ Zapisano", "ok");
    } catch (e) {
      toast("✕ " + e.message, "err");
    }
    btn.disabled = false;
    btn.textContent = "Zapisz ustawienia";
  };

  document.getElementById("pq").oninput = paintPlayers;
  document.getElementById("plist").onclick = (e) => {
    const b = e.target.closest("[data-ed]");
    if (!b) return;
    const p = pack.players.find((x) => x.discordId === b.getAttribute("data-ed"));
    if (!p) return;
    modal(`<h2 class="serif">Edycja gracza</h2>
      <p class="moss">${esc(p.discordTag)}</p>
      <label class="label">Portfel</label><input class="field" id="pw" type="number" min="0" value="${esc(p.wallet)}" />
      <label class="label">Bank</label><input class="field" id="pb" type="number" min="0" value="${esc(p.bank)}" />
      <div class="row"><button type="button" class="btn btn-accent" id="ps">Zapisz gracza</button><button type="button" class="btn btn-ghost" id="pc">Anuluj</button></div>`);
    document.getElementById("pc").onclick = closeModal;
    document.getElementById("ps").onclick = async () => {
      try {
        const out = await api(`/api/admin/players/${p.discordId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wallet: Number(document.getElementById("pw").value), bank: Number(document.getElementById("pb").value), discordTag: p.discordTag, nick: p.nick })
        });
        Object.assign(p, out.player);
        toast("✓ Zapisano", "ok");
        closeModal();
        paintPlayers();
      } catch (err) {
        toast("✕ " + err.message, "err");
      }
    };
  };
  document.getElementById("wipe").onclick = () => {
    modal(`<h2 class="serif">Czy na pewno chcesz wyczyścić całą ekonomię?</h2>
      <p class="moss">Tej operacji nie można cofnąć. Zostaną wyzerowane portfele i banki w panelu.</p>
      <div class="row"><button type="button" class="btn btn-danger" id="yes">Wyczyść</button><button type="button" class="btn btn-ghost" id="no">Anuluj</button></div>`);
    document.getElementById("no").onclick = closeModal;
    document.getElementById("yes").onclick = async () => {
      try {
        await api("/api/admin/players/reset", { method: "POST" });
        pack.players.forEach((p) => {
          p.wallet = 0;
          p.bank = 0;
        });
        toast("✓ Wyczyszczono", "ok");
        closeModal();
        paintPlayers();
      } catch (err) {
        toast("✕ " + err.message, "err");
      }
    };
  };

  async function boot() {
    const img = document.getElementById("me-avatar");
    try {
      const me = await fetch("/api/me").then((r) => r.json());
      if (me && me.name) document.getElementById("me-name").textContent = me.name;
      if (me && me.avatar && img) {
        img.src = me.avatar;
        img.style.display = "";
      }
    } catch {
      /* inject */
    }
    if (img && !img.getAttribute("src")) img.style.display = "none";
    show(currentView());
  }
  window.addEventListener("hashchange", () => show(currentView()));
  boot();
})();
