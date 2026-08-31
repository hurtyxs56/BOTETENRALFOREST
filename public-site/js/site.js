(function () {
  const drawer = document.getElementById("drawer");
  const openBtn = document.getElementById("nav-open");
  const closeBtn = document.getElementById("nav-close");
  function open() {
    if (drawer) drawer.classList.add("is-open");
  }
  function close() {
    if (drawer) drawer.classList.remove("is-open");
  }
  openBtn?.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);
  drawer?.addEventListener("click", (e) => {
    if (e.target === drawer) close();
  });

  const search = document.getElementById("cmd-search");
  const list = document.getElementById("cmd-list");
  const chips = document.getElementById("cmd-chips");
  const meta = document.getElementById("cmd-meta");
  if (!list || !window.BOT_COMMANDS) return;

  const commands = window.BOT_COMMANDS;
  const groups = ["Wszystkie", ...[...new Set(commands.map((c) => c.group))]];
  let group = "Wszystkie";
  let openName = null;

  chips.innerHTML = groups
    .map(
      (g) =>
        `<button type="button" class="${g === group ? "btn btn-accent" : "btn btn-ghost"}" data-group="${g}">${g}</button>`
    )
    .join("");

  chips.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-group]");
    if (!btn) return;
    group = btn.getAttribute("data-group");
    chips.querySelectorAll("button").forEach((b) => {
      b.className = b.getAttribute("data-group") === group ? "btn btn-accent" : "btn btn-ghost";
    });
    render();
  });

  search?.addEventListener("input", render);

  list.addEventListener("click", (e) => {
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      const text = copy.getAttribute("data-copy");
      navigator.clipboard.writeText(text).then(() => {
        copy.textContent = "Skopiowano";
        setTimeout(() => {
          copy.textContent = "Kopiuj";
        }, 1200);
      });
      return;
    }
    const toggle = e.target.closest("[data-cmd]");
    if (!toggle) return;
    const name = toggle.getAttribute("data-cmd");
    openName = openName === name ? null : name;
    render();
  });

  function render() {
    const needle = (search?.value || "").trim().toLowerCase();
    const filtered = commands.filter((cmd) => {
      if (group !== "Wszystkie" && cmd.group !== group) return false;
      if (!needle) return true;
      return (
        cmd.name.includes(needle) ||
        cmd.usage.toLowerCase().includes(needle) ||
        cmd.description.toLowerCase().includes(needle) ||
        cmd.group.toLowerCase().includes(needle)
      );
    });
    if (meta) meta.textContent = `${filtered.length} / ${commands.length}`;
    list.innerHTML = filtered
      .map((cmd) => {
        const expanded = openName === cmd.name;
        const opts = cmd.options.length
          ? `<p>Opcje: ${cmd.options.map((o) => `<span class="cmd">${o}</span>`).join(" ")}</p>`
          : "";
        return `<article class="cmd-row">
          <button type="button" class="btn-ghost" style="flex:1;justify-content:flex-start;text-align:left;background:transparent;border:0;padding:0" data-cmd="${cmd.name}">
            <div><span class="cmd">${cmd.usage}</span> <span class="label" style="display:inline;margin:0">${cmd.group}</span></div>
            <p class="moss" style="margin:0.35rem 0 0">${cmd.description}</p>
            ${
              expanded
                ? `<div class="moss" style="margin-top:0.75rem"><p>Uprawnienie: ${cmd.permission}</p>${opts}<p>Na Discordzie wpisz <span class="cmd">${cmd.usage.split(" ")[0]}</span>.</p></div>`
                : ""
            }
          </button>
          <button type="button" class="btn btn-ghost" data-copy="${cmd.usage.split(" ")[0]}">Kopiuj</button>
        </article>`;
      })
      .join("");
  }

  render();
})();
