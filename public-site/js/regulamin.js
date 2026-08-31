(function () {
  const box = document.getElementById("rules");
  if (!box) return;
  const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  const md = (v) => esc(v)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<span class=\"cmd\">$1</span>")
    .replace(/\n/g, "<br>");
  fetch("/api/regulamin")
    .then((r) => r.ok ? r.json() : Promise.reject(new Error("Nie udało się pobrać regulaminu.")))
    .then((data) => {
      const sections = data.sections || [];
      if (!sections.length) throw new Error("Regulamin jest pusty.");
      box.innerHTML = sections.map((s) => `
        <article class="forest-card">
          <p class="page-kicker">Eternal Forest</p>
          <h2 class="serif" style="margin:0 0 .7rem">${esc(s.title || "Regulamin")}</h2>
          <p class="moss" style="line-height:1.75;margin:0">${md(s.body || "")}</p>
        </article>
      `).join("");
    })
    .catch((err) => {
      box.innerHTML = `<article class="forest-card"><p style="color:var(--danger);margin:0">${esc(err.message)}</p></article>`;
    });
})();
