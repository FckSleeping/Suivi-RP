// Affichage : une fonction par page. Tout le texte venant du forum est insere via textContent (jamais en HTML).
(function () {
  const C = window.RP_CONFIG;
  const RP = window.RP;
  const S = RP.state;
  const norm = RP.norm;

  // ------------------------------------------------------------------ petits outils DOM
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "value") value = v;
      else if (["checked", "disabled", "hidden", "open", "multiple", "required", "selected"].includes(k)) el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    kids.flat(Infinity).forEach((c) => {
      if (c === null || c === undefined || c === false) return;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
    if (value !== undefined) el.value = value;
    return el;
  }
  // Icones (traits arrondis, couleur = celle du texte). Ajoutez-en ici si besoin.
  const ICONS = {
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
    branch: '<circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 7.2v9.6"/><path d="M18 10.2c0 4-5 3.5-10.5 7"/>',
    undo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    tools: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><path d="M16.75 13.5v6.5M13.5 16.75h6.5"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  };
  function icon(name) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "icon"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONS[name] || ""; // textes fixes ci-dessus : aucun contenu du forum
    return s;
  }
  RP.icon = icon;
  const btn = (label, onclick, cls = "", ic = "") => h("button", { type: "button", class: `btn ${cls}`.trim(), onclick }, ic ? icon(ic) : null, ic ? h("span", {}, label) : label);
  const iconBtn = (ic, label, onclick, cls = "") => h("button", { type: "button", class: `btn btn-icon ${cls}`.trim(), onclick, title: label, "aria-label": label }, icon(ic));
  const badge = (text, cls = "", title = "") => h("span", { class: `badge ${cls}`.trim(), title }, text);
  const empty = (text) => h("p", { class: "empty" }, text);
  const section = (title, ...kids) => h("section", { class: "card" }, h("h2", { class: "card-title" }, title), ...kids);
  const goto = (page) => { location.hash = `#/${page}`; };

  const ui = (RP.ui = { rp: { q: "", char: "", turn: "", nsfw: false, sort: "order", dir: 1 }, tropes: { q: "", status: "", sort: "order", dir: 1 } });

  // ------------------------------------------------------------------ dialogue
  const dlg = () => document.getElementById("dialog");
  function openDialog(title, body) {
    const d = dlg();
    d.replaceChildren(h("h2", { class: "dialog-title" }, title), body);
    if (!d.open) d.showModal();
  }
  const closeDialog = () => { const d = dlg(); if (d.open) d.close(); };
  RP.closeDialog = closeDialog;

  // ------------------------------------------------------------------ composants
  function pill(c) {
    if (!c) return h("span", { class: "pill pill-empty" }, "—");
    const bg = c.color || "#999999";
    // fond + bordure = couleur du perso + alpha 3c (ex. #b95bb3 -> #b95bb33c)
    const tint = /^#[0-9a-f]{6}$/i.test(bg) ? `;--pill-tint:${bg}3c` : "";
    return h("span", {
      class: "pill pill-char" + (c.auto ? " pill-auto" : ""),
      style: `--pill-bg:${bg}${tint}`,
      title: c.auto ? "Reconnu d’après les messages du sujet" : "",
    }, c.name);
  }
  const turnPill = (key) => (key ? h("span", { class: `pill pill-turn player-${key}` }, RP.playerLabel(key)) : h("span", { class: "pill pill-empty" }, "-"));
  const titleLink = (x) => (x.url ? h("a", { class: "topic-link", href: x.url, target: "_blank", rel: "noopener noreferrer" }, x.title) : h("span", {}, x.title));

  function lastLine(x) {
    if (!x.last && !x.lastAuthor && !x.lastPlayer) return "Pas encore lu";
    const who = x.lastAuthor ? x.lastAuthor.name : x.lastPlayer ? RP.playerLabel(x.lastPlayer) : "";
    const when = x.last ? RP.fmtAgo(x.last) || RP.fmtDate(x.last) : "";
    return ["Dernière réponse" + (who ? ` de ${who}` : ""), when].filter(Boolean).join(" · ");
  }

  // ------------------------------------------------------------------ TABLEAU DE BORD = pastilles + liste des RP
    function dashboard() {
    const f = ui.rp;
    const wrap = h("div", {});
    const box = h("div", { class: "table-wrap" });

    const sortKey = {
      order: (x) => x.order, title: (x) => norm(x.title), turn: (x) => x.turn || "~", last: (x) => RP.ms(x.last) || 0,
      ...Object.fromEntries(RP.players.map((p) => [p.key, (x) => norm((x.chars[p.key] || {}).name || "~")])),
    };

    function drawTable() {
      const items = RP.rows().filter((x) => {
        if (f.q && !norm([x.title, ...RP.players.map((p) => (x.chars[p.key] || {}).name)].join(" ")).includes(norm(f.q))) return false;
        if (f.char && !RP.players.some((p) => x.chars[p.key] && x.chars[p.key].id === f.char)) return false;
        if (f.turn && x.turn !== f.turn) return false;
        if (f.nsfw && !x.nsfw) return false;
        return true;
      });
      const key = sortKey[f.sort] || sortKey.order;
      items.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * f.dir);

      const th = (label, k) => h("th", { class: "sortable" + (f.sort === k ? " sorted" : "") },
        h("button", { type: "button", class: "th-btn", onclick: () => { f.dir = f.sort === k ? -f.dir : 1; f.sort = k; drawTable(); } }, label, f.sort === k ? (f.dir > 0 ? " ▲" : " ▼") : ""));

      box.replaceChildren(
        items.length
          ? h("table", { class: "table tracker" },
              h("thead", {}, h("tr", {}, th("#", "order"), th("Titre", "title"), RP.players.map((p) => th(`Personnage ${p.label}`, p.key)), h("th", {}, "Lien"), th("État", "turn"), h("th", {}, "NSFW"), h("th", {}, ""))),
              h("tbody", {}, items.map((x, i) => h("tr", { class: x.isNew ? "row-new" : "" },
                h("td", { class: "cell-num" }, i + 1),
                h("td", { class: "cell-title" }, h("strong", {}, x.title), x.isNew ? badge("Nouvelle réponse", "new") : null,
                  x.note ? h("div", { class: "note" }, x.note) : null, h("div", { class: "sub" }, x.last || x.lastAuthor || x.lastPlayer ? lastLine(x) : "")),
                RP.players.map((p) => h("td", {}, pill(x.chars[p.key]))),
                h("td", { class: "cell-link" }, x.url ? h("a", { class: "icon-link", href: x.url, target: "_blank", rel: "noopener noreferrer", title: "Ouvrir le sujet", "aria-label": "Ouvrir le sujet" }, icon("link")) : ""),
                h("td", {}, turnPill(x.turn)),
                h("td", { class: "cell-nsfw" }, x.nsfw ? "♥" : ""),
                h("td", { class: "cell-actions" },
                  iconBtn("archive", "Archiver", () => archiveDialog(x.id), "btn-small"),
                  iconBtn("pencil", "Modifier", () => topicDialog(x.id), "btn-small"),
                  iconBtn("trash", "Supprimer", () => confirmDelete(x.id), "btn-small btn-danger")))))
            )
          : h("div", { class: "empty-box" },
              empty(RP.rows().length ? "Aucun RP ne correspond à ces filtres." : "Aucun RP pour l’instant : cliquez sur « Ajouter un RP »."),
              RP.rows().length ? btn("Effacer les filtres", () => { Object.assign(f, { q: "", char: "", turn: "", nsfw: false }); build(); }, "btn-small") : null),
        h("p", { class: "count" }, `${items.length} RP`));
    }

    // Pastilles (simples compteurs) + barre de filtres
    function build() {
      const rows = RP.rows();
      const tile = (n, label) => h("div", { class: "tile tile-static" }, h("span", { class: "tile-n" }, n), h("span", { class: "tile-l" }, label));

      const welcome = !RP.allRows().length && !RP.characters().length
        ? section("Pour commencer",
            h("p", {}, "Ajoutez d’abord vos personnages (Paramètres › Personnages), puis les RP à suivre."),
            h("div", { class: "dialog-actions" }, btn("Ajouter des personnages", () => goto("characters"), "", "users"), btn("Ajouter un RP", () => topicDialog(), "btn-primary", "plus")))
        : null;

      const tiles = h("div", { class: "tiles" },
        RP.players.map((p) => tile(rows.filter((x) => x.turn === p.key).length, `Au tour ${RP.de(p.label)}`)));

      const bar = h("div", { class: "filters" },
        h("input", { class: "field-input", type: "search", placeholder: "Rechercher un titre ou un personnage…", value: f.q, oninput: (e) => { f.q = e.target.value; drawTable(); } }),
        h("select", { class: "field-input", value: f.char, onchange: (e) => { f.char = e.target.value; drawTable(); } },
          h("option", { value: "" }, "Tous les personnages"), RP.characters().map((c) => h("option", { value: c.id }, c.name))),
        h("select", { class: "field-input", value: f.turn, onchange: (e) => { f.turn = e.target.value; drawTable(); } },
          h("option", { value: "" }, "Tous les états"), RP.players.map((p) => h("option", { value: p.key }, `Au tour ${RP.de(p.label)}`))),
        h("label", { class: "field-check" }, h("input", { type: "checkbox", checked: f.nsfw, onchange: (e) => { f.nsfw = e.target.checked; drawTable(); } }), h("span", {}, "NSFW")),
        btn("Ajouter un RP", () => topicDialog(), "btn-primary", "plus"));

      wrap.replaceChildren(...[welcome, tiles, bar, box].filter(Boolean));
      drawTable();
    }
    build();
    return [wrap];
  }

  // Archiver : fenetre qui propose de remplacer le RP par le nouveau
  function archiveDialog(id) {
    const x = RP.enrich(id);
    const url = h("input", { class: "field-input", type: "text", placeholder: "https://…/t177-nouveau-sujet" });
    const title = h("input", { class: "field-input", type: "text", placeholder: "Facultatif : repris du lien sinon" });
    const side = h("input", { type: "checkbox", checked: x.side });
    const err = h("p", { class: "error", hidden: true });
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    openDialog("Archiver ce RP", h("div", { class: "form" },
      h("p", {}, h("strong", {}, x.title)),
      h("p", { class: "hint" }, `Il rejoindra les archives de la ship « ${RP.shipName(RP.shipKey(x))} », classées par date du dernier message.`),
      h("p", {}, "Un nouveau RP prend-il sa place ?"),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Lien du nouveau sujet"), url),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Titre du nouveau RP"), title),
      h("p", { class: "hint" }, "Le nouveau RP garde les mêmes personnages et la même place dans la liste."),
      h("label", { class: "field field-check" }, side, h("span", {}, "Pas un RP de ship : il fait partie de l’histoire de chacun des deux personnages")),
      err,
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Archiver seulement", () => { const m = RP.archive(id, null, { side: side.checked }); if (m) fail(m); else closeDialog(); }),
        btn("Archiver et remplacer", () => {
          if (!url.value.trim() && !title.value.trim()) return fail("Indiquez le lien ou le titre du nouveau RP.");
          const m = RP.archive(id, { url: url.value, title: title.value }, { side: side.checked });
          if (m) fail(m); else closeDialog();
        }, "btn-primary"))));
  }

  // ------------------------------------------------------------------ TROPES (nom, description, état, ship)
  const shipPill = (s) => (s ? h("span", { class: "ship-pill", style: `--ship-from:${s.from};--ship-to:${s.to}` + (s.text ? `;--ship-text:${s.text}` : "") }, s.name) : null);

  // Menu d'etat directement dans le tableau : le changement s'enregistre tout de suite
  function stateSelect(t) {
    const known = RP.tropeStatuses.some((s) => s.key === t.status);
    const sel = h("select", {
      class: "trope-state", "data-state": t.status, "aria-label": `État : ${t.name}`, value: t.status,
      onchange: (e) => { sel.setAttribute("data-state", e.target.value); RP.setTrope(t.id, { status: e.target.value }, false); },
    }, h("option", { value: "" }, "-"), RP.tropeStatuses.map((s) => h("option", { value: s.key }, s.label)),
    t.status && !known ? h("option", { value: t.status }, t.status) : null);
    return sel;
  }

  function tropes() {
    const f = ui.tropes;
    const wrap = h("div", {});
    const box = h("div", { class: "table-wrap" });
    const rank = (s) => { const i = RP.tropeStatuses.findIndex((x) => x.key === s); return s ? (i < 0 ? 98 : i) : 99; };
    const sortKey = { order: (t) => t.order, name: (t) => norm(t.name), status: (t) => rank(t.status), ship: (t) => (t.ship ? norm(t.ship.name) : "~") };

    function drawTable() {
      const all = RP.tropes();
      const items = all.filter((t) => {
        if (f.q && !norm([t.name, t.desc, t.ship ? t.ship.name : ""].join(" ")).includes(norm(f.q))) return false;
        if (f.status === "none") return !t.status;
        if (f.status && t.status !== f.status) return false;
        return true;
      });
      const key = sortKey[f.sort] || sortKey.order;
      items.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * f.dir);
      const th = (label, k) => h("th", { class: "sortable" + (f.sort === k ? " sorted" : "") },
        h("button", { type: "button", class: "th-btn", onclick: () => { f.dir = f.sort === k ? -f.dir : 1; f.sort = k; drawTable(); } }, label, f.sort === k ? (f.dir > 0 ? " ▲" : " ▼") : ""));

      box.replaceChildren(items.length
        ? h("table", { class: "table tracker tropes-table" },
            h("thead", {}, h("tr", {}, th("Nom", "name"), h("th", {}, "Description courte"), th("État", "status"), th("Ship", "ship"), h("th", {}, ""))),
            h("tbody", {}, items.map((t) => h("tr", {},
              h("td", { class: "cell-title" }, h("strong", {}, t.name)),
              h("td", { class: "cell-desc" }, t.desc),
              h("td", { class: "cell-state" }, stateSelect(t)),
              h("td", { class: "cell-ship" }, shipPill(t.ship)),
              h("td", { class: "cell-actions" },
                iconBtn("pencil", "Modifier", () => tropeDialog(t.id), "btn-small"),
                iconBtn("trash", "Supprimer", () => confirmDeleteTrope(t), "btn-small btn-danger"))))))
        : h("div", { class: "empty-box" },
            empty(all.length ? "Aucun trope ne correspond à ces filtres." : "Aucun trope pour l’instant : ajoutez-en un, ou collez toute votre liste d’un coup."),
            all.length ? btn("Effacer les filtres", () => { Object.assign(f, { q: "", status: "" }); build(); }, "btn-small") : null));
    }

    function build() {
      const bar = h("div", { class: "filters" },
        h("input", { class: "field-input", type: "search", placeholder: "Rechercher un trope, une description ou un ship…", value: f.q, oninput: (e) => { f.q = e.target.value; drawTable(); } }),
        h("select", { class: "field-input", value: f.status, onchange: (e) => { f.status = e.target.value; drawTable(); } },
          h("option", { value: "" }, "Tous les états"), RP.tropeStatuses.map((s) => h("option", { value: s.key }, s.label)), h("option", { value: "none" }, "Sans état")),
        btn("Ajouter un trope", () => tropeDialog(), "btn-primary", "plus"),
        btn("Ajouter plusieurs", bulkTropesDialog, "", "list"));
      wrap.replaceChildren(bar, box);
      drawTable();
    }
    build();
    return [wrap];
  }

  // Ships proposes dans le formulaire : ceux des archives, des RP en cours et deja personnalises (deux personnages connus)
  function knownShipKeys() {
    const keys = new Set([...RP.ships().map((g) => g.key), ...RP.rows().map(RP.shipKey), ...Object.keys(S.manual.ships)]);
    return [...keys].filter((k) => { const ids = k.split("|"); return ids.length === RP.players.length && ids.every((id) => id && S.manual.characters[id]); })
      .sort((a, b) => norm(RP.shipName(a)).localeCompare(norm(RP.shipName(b))));
  }

  function tropeDialog(id) {
    const e = id ? S.manual.tropes[id] || {} : {};
    const name = h("input", { class: "field-input", type: "text", value: e.name || "", placeholder: "Ex. Office Romance" });
    const desc = h("textarea", { class: "field-input", rows: 2, placeholder: "Facultatif : l’idée du trope en une phrase" }, e.desc || "");
    const status = h("select", { class: "field-input", value: e.status || "" }, h("option", { value: "" }, "-"), RP.tropeStatuses.map((s) => h("option", { value: s.key }, s.label)));
    const sel = {};
    const startIds = (e.ship || "").split("|");
    const shipKey = () => RP.players.map((p) => sel[p.key].value).join("|");
    const known = h("select", { class: "field-input" }, h("option", { value: "" }, "—"), knownShipKeys().map((k) => h("option", { value: k }, RP.shipName(k))));
    const touched = (fromKnown) => {
      const k = shipKey();
      if (!fromKnown) known.value = [...known.options].some((o) => o.value === k) ? k : "";
      if (k.replace(/\|/g, "") && !status.value && RP.tropeStatuses.some((s) => s.key === "used")) status.value = "used"; // un trope avec une ship est « utilisé » (modifiable)
    };
    const charFields = RP.players.map((p, i) => {
      sel[p.key] = h("select", { class: "field-input", value: S.manual.characters[startIds[i]] ? startIds[i] : "", onchange: () => touched(false) },
        h("option", { value: "" }, "—"), RP.charsOf(p.key).map((c) => h("option", { value: c.id }, c.name)));
      return h("label", { class: "field" }, h("span", { class: "field-label" }, `Personnage ${RP.de(p.label)}`), sel[p.key]);
    });
    known.addEventListener("change", () => {
      if (known.value) { const ids = known.value.split("|"); RP.players.forEach((p, i) => { sel[p.key].value = ids[i] || ""; }); }
      touched(true);
    });
    known.value = [...known.options].some((o) => o.value === e.ship) ? e.ship : "";

    // Couleur du texte de la pastille (propre a la ship ; blanc par defaut, voir --trope-ship-text dans theme.css)
    const cur = RP.shipCustom(e.ship || "").text_color;
    let textColor = /^#[0-9a-f]{6}$/i.test(cur || "") ? cur : "", textTouched = false;
    const tsw = colorPicker({ value: textColor || "#ffffff", inline: true, onChange: (hx) => { textColor = hx; textTouched = true; } });
    const tReset = btn("Blanc par défaut", () => { closePicker(); textColor = ""; textTouched = true; tsw.style.setProperty("--c", "#ffffff"); }, "btn-small");
    const err = h("p", { class: "error", hidden: true });

    openDialog(id ? "Modifier ce trope" : "Ajouter un trope", h("div", { class: "form" },
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Nom"), name),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Description courte"), desc),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "État"), status),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Ship (si le trope est utilisé)"), known),
      charFields,
      h("p", { class: "hint" }, `Choisissez un ship existant, ou un personnage de chacune. La pastille est un dégradé de la couleur du personnage ${RP.de(RP.players[0].label)} vers celle du personnage ${RP.de(RP.players[1].label)}.`),
      h("div", { class: "field" }, h("span", { class: "field-label" }, "Couleur du texte du ship"), h("div", { class: "picker-host" }, tsw, tReset)),
      err,
      h("div", { class: "dialog-actions" },
        id ? btn("Supprimer", () => confirmDeleteTrope({ id, name: e.name || "" }), "btn-danger") : null,
        btn("Annuler", closeDialog),
        btn(id ? "Enregistrer" : "Ajouter", () => {
          const key = shipKey().replace(/\|/g, "") ? shipKey() : "";
          const msg = RP.saveTrope(id, { name: name.value, desc: desc.value, status: status.value, ship: key });
          if (msg) { err.textContent = msg; err.hidden = false; return; }
          if (key && textTouched) RP.setShip(key, { text_color: textColor });
          closeDialog();
        }, "btn-primary"))));
  }

  // Ajout en masse : un trope par ligne, « Nom | description » (ou deux colonnes collees depuis un tableur)
  function bulkTropesDialog() {
    const text = h("textarea", { class: "field-input", rows: 10, placeholder: "Office Romance | L’un des deux personnages est le boss de l’autre.\nRoyalty x Guard | L’un des personnages est le garde royal de l’autre.\nSnowed In" });
    const err = h("p", { class: "error", hidden: true });
    openDialog("Ajouter plusieurs tropes", h("div", { class: "form" },
      h("p", { class: "hint" }, "Un trope par ligne. Pour ajouter la description : Nom | description. Vous pouvez aussi coller deux colonnes (nom, description) copiées depuis un tableur. L’état et la ship se règlent ensuite dans le tableau."),
      text, err,
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Ajouter", () => {
          const list = text.value.split(/\r?\n/).map((l) => {
            const parts = (l.includes("\t") ? l.split("\t") : l.split("|")).map((s) => s.trim());
            return { name: parts[0] || "", desc: parts[1] || "" };
          }).filter((t) => t.name);
          if (!list.length) { err.textContent = "Écrivez au moins un nom de trope."; err.hidden = false; return; }
          closeDialog();
          RP.addTropes(list);
        }, "btn-primary"))));
  }

  function confirmDeleteTrope(t) {
    openDialog("Supprimer ce trope ?", h("div", {},
      h("p", {}, h("strong", {}, t.name)),
      h("p", { class: "hint" }, "Il disparaît simplement de cette liste. Les ships et les RP ne sont pas touchés."),
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Supprimer", () => { closeDialog(); RP.deleteTrope(t.id); }, "btn-primary btn-danger"))));
  }

  // ------------------------------------------------------------------ OUTILS (liens vers d'autres pages)
  function tools() {
    const all = RP.tools();
    const bar = h("div", { class: "filters tools-bar" }, btn("Ajouter un outil", () => toolDialog(), "btn-primary", "plus"));
    if (!all.length) return [bar, h("section", { class: "card empty-box" }, empty("Aucun outil pour l’instant : ajoutez par exemple le lien de la cartographie."))];
    return [bar, h("div", { class: "tools-grid" }, all.map((t) => h("article", { class: "card tool-card" },
      h("div", { class: "tool-head" },
        h("h2", { class: "card-title" }, t.url
          ? h("a", { class: "tool-link", href: t.url, target: "_blank", rel: "noopener noreferrer" }, t.name || t.url)
          : t.name || "(sans nom)"),
        h("span", { class: "tool-actions" },
          iconBtn("pencil", `Modifier ${t.name}`, () => toolDialog(t.id), "btn-small"),
          iconBtn("trash", `Supprimer ${t.name}`, () => confirmDeleteTool(t), "btn-small btn-danger"))),
      t.desc ? h("p", { class: "tool-desc" }, t.desc) : null,
      h("p", { class: t.url ? "tool-host" : "error" }, t.url ? new URL(t.url).hostname.replace(/^www\./, "") : "Adresse à corriger"))))];
  }

  function toolDialog(id) {
    const e = id ? S.manual.tools[id] || {} : {};
    const name = h("input", { class: "field-input", type: "text", value: e.name || "", placeholder: "Cartographie RP" });
    const url = h("input", { class: "field-input", type: "url", value: e.url || "", placeholder: "https://…" });
    const desc = h("input", { class: "field-input", type: "text", value: e.desc || "", placeholder: "Facultatif : à quoi il sert" });
    const err = h("p", { class: "error", hidden: true });
    const submit = (ev) => {
      ev.preventDefault();
      const msg = RP.saveTool(id, { name: name.value, url: url.value, desc: desc.value });
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      closeDialog();
    };
    openDialog(id ? "Modifier cet outil" : "Ajouter un outil", h("form", { class: "form", novalidate: true, onsubmit: submit },
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Nom"), name),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Lien"), url),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Description courte"), desc),
      err,
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        h("button", { type: "submit", class: "btn btn-primary" }, id ? "Enregistrer" : "Ajouter"))));
  }

  function confirmDeleteTool(t) {
    openDialog("Supprimer cet outil ?", h("div", {},
      h("p", {}, h("strong", {}, t.name)),
      h("p", { class: "hint" }, "Seul le lien est retiré de cette liste. La page elle-même n’est pas touchée."),
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Supprimer", () => { closeDialog(); RP.deleteTool(t.id); }, "btn-primary btn-danger"))));
  }

  // ------------------------------------------------------------------ ARCHIVES (par ship, du plus ancien au plus recent)
  const dayOf = (iso) => RP.fmtDate(iso).replace(/,.*$/, "");
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || "");
  const isUrl = (v) => /^https?:\/\/\S+$/i.test(v || "");
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  function archiveItem({ x, direct }) {
    const meta = [];
    if (!direct) meta.push(RP.players.map((p) => (x.chars[p.key] || {}).name).filter(Boolean).join(" × "));
    if (x.ended) meta.push(`terminé le ${dayOf(x.endDate)}`);
    else if (x.created && x.last) meta.push(`du ${dayOf(x.created)} au ${dayOf(x.last)}`);
    else if (x.last) meta.push(`dernier message le ${dayOf(x.last)}`);
    else if (x.archivedAt) meta.push(`archivé le ${new Date(x.archivedAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" })}`);
    if (x.count) meta.push(`${x.count} messages`);
    return h("li", { class: "item archive-item" },
      h("div", { class: "item-main" },
        h("div", { class: "item-title" }, titleLink(x),
          direct ? null : h("span", { class: "side-mark", title: "Pas un RP du ship : il fait partie de l’histoire de ces personnages" }, icon("branch")),
          x.nsfw ? h("span", { class: "nsfw-mark", title: "NSFW" }, "♥") : null),
        h("div", { class: "item-meta" }, meta.join(" · ")),
        x.note ? h("div", { class: "note" }, x.note) : null),
      h("div", { class: "item-actions" },
        iconBtn("undo", "Remettre dans le tableau de bord", () => RP.restore(x.id), "btn-small"),
        iconBtn("pencil", "Modifier", () => topicDialog(x.id), "btn-small"),
        iconBtn("trash", "Supprimer", () => confirmDelete(x.id), "btn-small btn-danger")));
  }

  // Cadrage de la banniere : « x,y,zoom » (x et y en %, zoom de 1 a 3). L'image est centree sur le point (x, y) et agrandie autour de lui.
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const parseCrop = (s) => {
    const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/.exec(s || "");
    return m ? { x: clamp(+m[1], 0, 100), y: clamp(+m[2], 0, 100), z: clamp(+m[3], 1, 3) } : { x: 50, y: 50, z: 1 };
  };
  const cropStyle = (k) => `object-position:${k.x}% ${k.y}%;transform-origin:${k.x}% ${k.y}%;transform:scale(${k.z})`;
  const cropString = (k) => (k.x === 50 && k.y === 50 && k.z === 1 ? "" : [k.x, k.y, k.z].map((n) => Math.round(n * 10) / 10).join(","));

  // Nom, couleur, banniere (recadrable a la souris) et deux images carrees (gifs) d'une ship
  function shipDialog(g) {
    const c = g.custom;
    let color = isHex(c.color) ? c.color : "";
    const crop = parseCrop(c.banner_crop);
    const NEUTRAL = "#9a96ad";
    const name = h("input", { class: "field-input", type: "text", value: g.name, placeholder: g.defaultName });
    const banner = h("input", { class: "field-input", type: "text", value: c.banner || "", placeholder: "https://…/banniere.png" });
    const gif1 = h("input", { class: "field-input", type: "text", value: c.gif1 || "", placeholder: "https://…/image.gif" });
    const gif2 = h("input", { class: "field-input", type: "text", value: c.gif2 || "", placeholder: "https://…/image.gif" });
    const err = h("p", { class: "error", hidden: true });
    const sw = colorPicker({ value: color || NEUTRAL, inline: true, onChange: (hx) => { color = hx; } });
    const noColor = btn("Aucune couleur", () => { color = ""; closePicker(); sw.style.setProperty("--c", NEUTRAL); }, "btn-small");
    const field = (label, input) => h("label", { class: "field" }, h("span", { class: "field-label" }, label), input);

    // Apercu recadrable : on fait glisser l'image, le curseur regle le zoom
    const previewImg = h("img", { alt: "", draggable: "false", referrerpolicy: "no-referrer" });
    const box = h("div", { class: "banner-crop", hidden: true }, previewImg);
    const zoom = h("input", { type: "range", class: "picker-range crop-zoom", min: 100, max: 300, value: Math.round(crop.z * 100), "aria-label": "Zoom de la bannière" });
    const cropMsg = h("p", { class: "hint", hidden: true }, "Glissez l’image pour la recadrer ; le curseur règle le zoom.");
    const applyCrop = () => previewImg.setAttribute("style", cropStyle(crop));
    let shown = "";
    const syncPreview = () => {
      const v = banner.value.trim();
      const ok = isUrl(v);
      box.hidden = zoom.hidden = cropMsg.hidden = !ok;
      if (ok && v !== shown) { shown = v; previewImg.src = v; }
      applyCrop();
    };
    previewImg.addEventListener("error", () => { box.hidden = zoom.hidden = true; cropMsg.textContent = "Image introuvable à cette adresse."; cropMsg.hidden = false; });
    previewImg.addEventListener("load", () => { cropMsg.textContent = "Glissez l’image pour la recadrer ; le curseur règle le zoom."; });
    banner.addEventListener("input", syncPreview);
    zoom.addEventListener("input", () => { crop.z = +zoom.value / 100; applyCrop(); });
    let drag = null;
    box.addEventListener("pointerdown", (e) => {
      if (!previewImg.naturalWidth) return;
      box.setPointerCapture(e.pointerId);
      drag = { sx: e.clientX, sy: e.clientY, x: crop.x, y: crop.y };
      box.classList.add("dragging");
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const cw = box.clientWidth, ch = box.clientHeight, nw = previewImg.naturalWidth, nh = previewImg.naturalHeight;
      const s = Math.max(cw / nw, ch / nh);                       // echelle « cover »
      const kx = cw * (crop.z - 1) + crop.z * (nw * s - cw);      // deplacement de l'image a l'ecran pour 100 % de x
      const ky = ch * (crop.z - 1) + crop.z * (nh * s - ch);
      if (kx > 0) crop.x = clamp(drag.x - ((e.clientX - drag.sx) * 100) / kx, 0, 100);
      if (ky > 0) crop.y = clamp(drag.y - ((e.clientY - drag.sy) * 100) / ky, 0, 100);
      applyCrop();
    });
    const stop = () => { drag = null; box.classList.remove("dragging"); };
    box.addEventListener("pointerup", stop);
    box.addEventListener("pointercancel", stop);
    syncPreview();

    openDialog("Personnaliser la ship", h("div", { class: "form" },
      field("Nom", name),
      h("p", { class: "hint" }, `Nom d’origine : ${g.defaultName}`),
      h("div", { class: "field" }, h("span", { class: "field-label" }, "Couleur du bloc"), h("div", { class: "picker-host" }, sw, noColor)),
      field("Bannière (adresse de l’image)", banner),
      box, h("div", { class: "crop-controls" }, zoom), cropMsg,
      field("Image carrée n° 1 (gif ou image)", gif1),
      field("Image carrée n° 2 (gif ou image)", gif2),
      h("p", { class: "hint" }, "Les images doivent déjà être hébergées quelque part (adresse commençant par https://). Laissez vide pour ne rien afficher."),
      err,
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        c.declared ? btn("Supprimer la ship", () => { closeDialog(); RP.deleteShip(g.key); }, "btn-danger") : null,
        btn("Tout réinitialiser", () => { closeDialog(); RP.setShip(g.key, { name: "", color: "", banner: "", banner_crop: "", gif1: "", gif2: "" }); }),
        btn("Enregistrer", () => {
          for (const [label, el] of [["La bannière", banner], ["L’image 1", gif1], ["L’image 2", gif2]]) {
            if (el.value.trim() && !isUrl(el.value.trim())) { err.textContent = `${label} : l’adresse doit commencer par https://`; err.hidden = false; return; }
          }
          closeDialog();
          RP.setShip(g.key, { name: name.value.trim(), color, banner: banner.value.trim(), banner_crop: banner.value.trim() ? cropString(crop) : "", gif1: gif1.value.trim(), gif2: gif2.value.trim() });
        }, "btn-primary"))));
  }

  function shipCard(g) {
    const c = g.custom;
    const img = (cls, src) => { const el = h("img", { class: cls, src, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }); el.addEventListener("error", () => el.remove()); return el; };
    let bannerBox = null;
    if (isUrl(c.banner)) {
      const im = img("ship-banner", c.banner);
      im.setAttribute("style", cropStyle(parseCrop(c.banner_crop)));
      bannerBox = h("div", { class: "ship-banner-box" }, im);
      im.addEventListener("error", () => bannerBox.remove());
    }
    const gifs = [c.gif1, c.gif2].filter(isUrl).map((src) => img("ship-gif", src));
    return h("section", { class: "card ship-card" + (isHex(c.color) ? " ship-colored" : ""), style: isHex(c.color) ? `--ship:${c.color};--ship-tint:${rgba(c.color, 0.16)}` : null },
      bannerBox,
      h("div", { class: "ship-head" },
        gifs.length ? h("div", { class: "ship-gifs" }, gifs) : null,   // les deux images, cote a cote, avant le nom
        h("h2", { class: "card-title ship-name" }, g.name),
        iconBtn("pencil", "Personnaliser la ship", () => shipDialog(g), "btn-small"),
        h("span", { class: "ship-tools" },
          h("span", { class: "sub ship-count" }, `${g.items.length} RP`),
          btn("Ajouter un RP", () => topicDialog(null, { archived: true, chars: RP.shipChars(g.key) }), "btn-small", "plus"))),
      g.items.length ? h("ul", { class: "list" }, g.items.map(archiveItem)) : empty("Aucun RP terminé pour l’instant. Les RP « hors ship » de ses personnages apparaîtront ici."));
  }

  // Creer une ship : un personnage de chacune (au moins un)
  function newShipDialog() {
    const sel = {};
    const fields = RP.players.map((p) => {
      sel[p.key] = h("select", { class: "field-input" }, h("option", { value: "" }, "—"), RP.charsOf(p.key).map((c) => h("option", { value: c.id }, c.name)));
      return h("label", { class: "field" }, h("span", { class: "field-label" }, `Personnage de ${p.label}`), sel[p.key]);
    });
    const name = h("input", { class: "field-input", type: "text", placeholder: "Facultatif : « Nom & Nom » sinon" });
    const err = h("p", { class: "error", hidden: true });
    openDialog("Créer une ship", h("div", { class: "form" },
      h("p", { class: "hint" }, "Le bloc existe tout de suite dans les archives, même sans RP terminé, et garde son nom et son décor ensuite."),
      fields,
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Nom de la ship"), name),
      err,
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Créer", () => {
          const key = RP.players.map((p) => sel[p.key].value).join("|");
          if (!key.replace("|", "")) { err.textContent = "Choisissez au moins un personnage."; err.hidden = false; return; }
          const m = RP.addShip(key, name.value.trim());
          if (m) { err.textContent = m; err.hidden = false; } else closeDialog();
        }, "btn-primary"))));
  }

  function archives() {
    const ships = RP.ships();
    const out = [h("h2", { class: "page-title" }, "Archives"),
      h("div", { class: "filters" },
        btn("Ajouter un RP terminé", () => topicDialog(null, { archived: true }), "btn-primary", "plus"),
        btn("Créer une ship", newShipDialog, "", "users"),
        h("span", { class: "sub" }, "Dans chaque bloc, du plus ancien au plus récent (date du dernier message).")),
    ];
    if (!ships.length) {
      out.push(section("Aucun RP archivé", empty("Archivez un RP depuis le tableau de bord (icône d’archive), ou ajoutez ici un RP déjà terminé : ils seront classés par ship. Vous pouvez aussi créer une ship à l’avance.")));
    }
    ships.forEach((g) => out.push(shipCard(g)));
    return out;
  }

  function confirmDelete(id) {
    const x = RP.enrich(id);
    openDialog("Supprimer ce RP ?", h("div", {},
      h("p", {}, h("strong", {}, x.title)),
      h("p", { class: "hint" }, "Il disparaît simplement de votre liste. Rien n’est supprimé ni modifié sur le forum."),
      h("div", { class: "dialog-actions" },
        btn("Annuler", closeDialog),
        btn("Supprimer", () => { closeDialog(); RP.deleteTopic(id); }, "btn-primary btn-danger"))));
  }

  // Formulaire d'ajout (id absent) ou de modification
  function topicDialog(id, opts = {}) {
    const x = id ? RP.enrich(id) : null;
    const e = x ? x.e : {};
    const isArchive = !!(opts.archived || (x && x.archived));
    const url = h("input", { class: "field-input", type: "text", value: e.url || "", placeholder: "https://…/t176-titre-du-sujet  (laissez vide si le RP n’a pas commencé)" });
    const title = h("input", { class: "field-input", type: "text", value: e.title || "", placeholder: x ? x.title : "Facultatif : repris du lien sinon" });
    const selects = {};
    const charFields = RP.players.map((p) => {
      const list = RP.charsOf(p.key);
      const auto = x && x.chars[p.key] && x.chars[p.key].auto ? ` (reconnu : ${x.chars[p.key].name})` : "";
      selects[p.key] = h("select", { class: "field-input", value: (e.chars || {})[p.key] || (opts.chars || {})[p.key] || "" },
        h("option", { value: "" }, `—${auto}`), list.map((c) => h("option", { value: c.id }, c.name)));
      return h("label", { class: "field" }, h("span", { class: "field-label" }, `Personnage de ${p.label}`), selects[p.key]);
    });
    const nsfw = h("input", { type: "checkbox", checked: !!e.nsfw });
    const side = h("input", { type: "checkbox", checked: !!e.side });
    const ended = h("input", { class: "field-input", type: "date", value: e.ended || "" });
    const note = h("textarea", { class: "field-input", rows: 2, placeholder: "Facultatif" }, e.note || "");
    const err = h("p", { class: "error", hidden: true });
    const noChars = !RP.characters().length;

    openDialog(id ? "Modifier ce RP" : opts.archived ? "Ajouter un RP terminé" : "Ajouter un RP", h("div", { class: "form" },
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Lien du sujet"), url),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Titre"), title),
      charFields,
      noChars ? h("div", {}, h("p", { class: "hint" }, "Aucun personnage dans la liste : ajoutez-les d’abord."), btn("Ouvrir Paramètres › Personnages", () => { closeDialog(); goto("characters"); }, "btn-small")) : null,
      h("label", { class: "field field-check" }, nsfw, h("span", {}, "NSFW ♥")),
      isArchive ? h("label", { class: "field field-check" }, side, h("span", {}, "Pas un RP de ship : il fait partie de l’histoire de chacun des deux personnages (il apparaît dans leurs deux blocs d’archives)")) : null,
      isArchive ? h("label", { class: "field" }, h("span", { class: "field-label" }, "Date de fin (facultatif, remplace la date du dernier message du forum pour le classement)"), ended) : null,
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Note"), note),
      err,
      h("div", { class: "dialog-actions" },
        id ? btn("Supprimer", () => confirmDelete(id), "btn-danger") : null,
        btn("Annuler", closeDialog),
        btn(id ? "Enregistrer" : "Ajouter", () => {
          const msg = RP.saveTopic(id, {
            url: url.value, title: title.value, nsfw: nsfw.checked, note: note.value, archived: !id && opts.archived ? true : undefined,
            side: isArchive ? side.checked : undefined, ended: isArchive ? ended.value : undefined,
            chars: Object.fromEntries(RP.players.map((p) => [p.key, selects[p.key].value])),
          });
          if (msg) { err.textContent = msg; err.hidden = false; } else closeDialog();
        }, "btn-primary"))));
  }

  // ------------------------------------------------------------------ selecteur de couleur (verre liquide)
  const hexToHsl = (hex) => {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let hh = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh = (hh * 60 + 360) % 360;
    }
    return [Math.round(hh), Math.round(s * 100), Math.round(l * 100)];
  };
  const hslToHex = (hh, s, l) => {
    s /= 100; l /= 100;
    const k = (n) => (n + hh / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
  };
  // Couleur du texte d'une pastille de personnage :
  //  1. « text_color » du personnage dans manual.json (ou choisie sur la page Personnages), si elle existe ;
  //  2. sinon, selon RP_CONFIG.pillText : "tone" = meme teinte que le fond, plus claire ou plus sombre
  //     (lightgreen -> ~#72b972, darkred -> ~#c76262) ; "contrast" = noir ou blanc.
  const PILL = { darker: 17, lighter: 33, satLight: 0.45, satDark: 0.5 };
  function pillText(bg, custom) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((custom || "").trim());
    if (m) return { text: "#" + (m[1].length === 3 ? [...m[1]].map((x) => x + x).join("") : m[1]), shadow: "none" };
    if (C.pillText === "contrast") return { text: RP.textColor(bg), shadow: "none" };
    const [hh, s, l] = hexToHsl(bg), light = l >= 50;
    const text = light ? hslToHex(hh, Math.round(s * PILL.satLight), Math.max(l - PILL.darker, 20)) : hslToHex(hh, Math.round(s * PILL.satDark), Math.min(l + PILL.lighter, 85));
    return { text, shadow: light ? "0 1px 0 rgba(255,255,255,0.45)" : "0 1px 1px rgba(0,0,0,0.28)" };
  }

  let activePicker = null;
  function closePicker() {
    if (!activePicker) return;
    activePicker.pop.remove();
    ["pointerdown", "keydown", "scroll", "resize"].forEach((ev) => window.removeEventListener(ev, activePicker.on, true));
    activePicker = null;
  }

  // opts : { value, onChange(hex), resetLabel, onReset } — onReset absent = pas de bouton de retour automatique
  function colorPicker(opts) {
    let color = opts.value;
    const swatch = h("button", { type: "button", class: "swatch", style: `--c:${color}`, title: "Changer la couleur", "aria-label": "Changer la couleur" });
    swatch.addEventListener("click", () => { if (activePicker && activePicker.owner === swatch) closePicker(); else open(); });

    function open() {
      closePicker();
      let [H, S, L] = hexToHsl(color);
      const hex = h("input", { class: "field-input picker-hex", type: "text", value: color, maxlength: 7, "aria-label": "Code couleur" });
      const mk = (label, max, val, onSet) => {
        const el = h("input", { type: "range", class: "picker-range", min: 0, max, value: val, "aria-label": label });
        el.addEventListener("input", () => { onSet(+el.value); set(hslToHex(H, S, L), false); });
        return el;
      };
      const sH = mk("Teinte", 360, H, (v) => (H = v));
      const sS = mk("Saturation", 100, S, (v) => (S = v));
      const sL = mk("Luminosité", 100, L, (v) => (L = v));
      sH.style.background = "linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)";
      const tracks = () => {
        sS.style.background = `linear-gradient(to right,hsl(${H},0%,${L}%),hsl(${H},100%,${L}%))`;
        sL.style.background = `linear-gradient(to right,#000,hsl(${H},${S}%,50%),#fff)`;
      };
      // fromPalette : on replace les curseurs sur la couleur choisie
      function set(hx, fromPalette) {
        color = hx; swatch.style.setProperty("--c", hx); hex.value = hx;
        if (fromPalette) { [H, S, L] = hexToHsl(hx); sH.value = H; sS.value = S; sL.value = L; }
        tracks();
        opts.onChange(hx);
      }
      hex.addEventListener("change", () => {
        const v = hex.value.trim().replace(/^#?/, "#").toLowerCase();
        if (/^#[0-9a-f]{6}$/.test(v)) set(v, true); else hex.value = color;
      });
      const pop = h("div", { class: "picker-pop", role: "dialog", "aria-label": "Choisir une couleur" },
        h("div", { class: "picker-grid" }, C.palette.concat(C.pickerExtra || []).map((col) => h("button", { type: "button", class: "swatch swatch-mini", style: `--c:${col}`, title: col, "aria-label": col, onclick: () => set(col, true) }))),
        h("div", { class: "picker-sliders" }, sH, sS, sL),
        h("div", { class: "picker-foot" }, hex,
          opts.onReset ? btn(opts.resetLabel || "Automatique", () => { closePicker(); opts.onReset(); }, "btn-small", "refresh") : null));
      if (opts.inline) swatch.parentNode.append(pop); else document.body.append(pop); // « inline » : dans une fenetre de dialogue (rien ne passe devant)
      pop.classList.toggle("picker-inline", !!opts.inline);
      tracks();

      // La fenetre suit la pastille quand la page defile ou change de taille
      const place = () => {
        if (opts.inline) return;
        const r = swatch.getBoundingClientRect(), w = pop.offsetWidth, ht = pop.offsetHeight;
        pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
        pop.style.top = `${r.bottom + 8 + ht > window.innerHeight ? Math.max(8, r.top - ht - 8) : r.bottom + 8}px`;
      };
      place();

      const on = (e) => {
        if (e.type === "keydown") { if (e.key === "Escape") { if (opts.inline) e.preventDefault(); closePicker(); } return; }
        if (e.type === "scroll" || e.type === "resize") { if (!pop.contains(e.target)) place(); return; }
        if (!pop.contains(e.target) && !swatch.contains(e.target)) closePicker();
      };
      activePicker = { pop, on, owner: swatch };
      ["pointerdown", "keydown", "scroll", "resize"].forEach((ev) => window.addEventListener(ev, on, true));
    }
    return swatch;
  }

  // ------------------------------------------------------------------ PERSONNAGES
  function charactersSection() {
    const names = h("textarea", { class: "field-input", rows: 3, placeholder: "Un ou plusieurs noms, séparés par des virgules ou des retours à la ligne" });
    const player = h("select", { class: "field-input" }, RP.players.map((p) => h("option", { value: p.key }, p.label)));
    const used = {};
    RP.allRows().forEach((x) => RP.players.forEach((p) => { const c = x.chars[p.key]; if (c) used[c.id] = (used[c.id] || 0) + 1; }));

    const add = section("Ajouter des personnages",
      h("div", { class: "form" }, h("label", { class: "field" }, h("span", { class: "field-label" }, "Noms"), names),
        h("label", { class: "field" }, h("span", { class: "field-label" }, "Joueuse"), player),
        btn("Ajouter", () => {
          const list = names.value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
          if (list.length) RP.addCharacters(list, player.value);
        }, "btn-primary", "plus")),
      h("p", { class: "hint" }, "La couleur est relevée automatiquement dans les messages du forum (dialogues colorés) quand le nom du personnage est celui de son compte ; sinon une couleur par défaut est choisie. Cliquez sur la pastille pour la changer."),
      h("div", { class: "filters" },
        btn("Reprendre les couleurs du forum", confirmResetColors, "btn-small", "refresh"),
        btn("Figer les couleurs de texte", freezeTextColors, "btn-small", "check"),
        btn("Texte en automatique", confirmClearTextColors, "btn-small", "refresh")),
      h("p", { class: "hint" }, "« Figer » écrit dans manual.json (champ text_color) la couleur de texte calculée pour chaque personnage qui n’en a pas encore, pour que vous puissiez la retoucher à la main. « Texte en automatique » les efface toutes."));

    const block = (p) => {
      const list = RP.charsOf(p.key);
      return section(`Personnages de ${p.label}`,
        list.length ? h("div", { class: "table-wrap" }, h("table", { class: "table" },
          h("thead", {}, h("tr", {}, ["Fond", "Texte", "Nom", "RP", ""].map((t) => h("th", {}, t)))),
          h("tbody", {}, list.map((c) => h("tr", {},
            h("td", { class: "cell-color" },
              colorPicker({ value: c.effColor, onChange: (hx) => RP.setChar(c.id, { color: hx }, false), resetLabel: "Couleur du forum", onReset: c.autoColor ? () => RP.setChar(c.id, { color: null }) : null }),
              h("span", { class: "sub" }, c.color ? "" : c.autoColor ? "forum" : "défaut")),
            h("td", { class: "cell-color" },
              colorPicker({ value: pillText(c.effColor, c.text_color).text, onChange: (hx) => RP.setChar(c.id, { text_color: hx }, false), resetLabel: "Automatique", onReset: c.text_color ? () => RP.setChar(c.id, { text_color: null }) : null }),
              h("span", { class: "sub" }, c.text_color ? "" : "auto")),
            h("td", {}, h("input", { class: "field-input", type: "text", value: c.name, "aria-label": "Nom", onchange: (e) => { const v = e.target.value.trim(); if (v) RP.setChar(c.id, { name: v }); else e.target.value = c.name; } })),
            h("td", { class: "cell-num" }, used[c.id] || 0),
            h("td", { class: "cell-actions" }, iconBtn("trash", "Supprimer", () => confirmDeleteChar(c, used[c.id] || 0), "btn-small btn-danger"))))))) : empty("Aucun personnage."));
    };
    // Personnages dont la joueuse est introuvable (ex. faute de frappe dans manual.json) : on les montre quand meme
    const known = new Set(RP.players.map((p) => p.key));
    const lost = RP.characters().filter((c) => !known.has(c.player));
    const lostBlock = lost.length ? section("Personnages à rattacher à une joueuse",
      h("p", {}, "La joueuse de ces personnages n’est pas reconnue : choisissez-la."),
      lost.map((c) => h("div", { class: "filters" },
        h("strong", {}, c.name || "(sans nom)"),
        h("select", { class: "field-input", value: "", "aria-label": "Joueuse", onchange: (e) => RP.setChar(c.id, { player: e.target.value }) },
          h("option", { value: "" }, "Choisir…"), RP.players.map((p) => h("option", { value: p.key }, p.label))),
        iconBtn("trash", "Supprimer", () => confirmDeleteChar(c, used[c.id] || 0), "btn-small btn-danger")))) : null;
    return [add, RP.players.map(block), lostBlock];
  }

  // Ecrit la couleur de texte calculee dans text_color, pour les personnages qui n'en ont pas
  function freezeTextColors() {
    RP.bulkChars((chars) => RP.characters().forEach((c) => { if (!c.text_color) chars[c.id].text_color = pillText(c.effColor, null).text; }));
  }
  function confirmClearTextColors() {
    openDialog("Remettre le texte en automatique ?", h("div", {},
      h("p", {}, "Toutes les couleurs de texte (champ text_color) seront effacées ; elles seront de nouveau calculées d’après le fond."),
      h("div", { class: "dialog-actions" }, btn("Annuler", closeDialog),
        btn("Effacer", () => { closeDialog(); RP.bulkChars((chars) => Object.values(chars).forEach((c) => delete c.text_color)); }, "btn-primary"))));
  }

  function confirmResetColors() {
    openDialog("Reprendre les couleurs du forum ?", h("div", {},
      h("p", {}, "Les couleurs choisies à la main seront remplacées par celles relevées sur le forum, pour tous les personnages où le forum en donne une."),
      h("div", { class: "dialog-actions" }, btn("Annuler", closeDialog), btn("Remplacer", () => { closeDialog(); RP.resetColors(); }, "btn-primary"))));
  }

  function confirmDeleteChar(c, n) {
    openDialog("Supprimer ce personnage ?", h("div", {},
      h("p", {}, h("strong", {}, c.name)),
      h("p", { class: "hint" }, n ? `Il est utilisé dans ${n} RP : sa case y sera simplement vidée.` : "Il n’est utilisé dans aucun RP."),
      h("div", { class: "dialog-actions" }, btn("Annuler", closeDialog), btn("Supprimer", () => { closeDialog(); RP.deleteChar(c.id); }, "btn-primary btn-danger"))));
  }

  // ------------------------------------------------------------------ PARAMETRES
  function sourceForm() {
    const s = RP.getSettings();
    const repo = h("input", { class: "field-input", type: "text", value: s.repo || "", placeholder: "proprietaire/nom-du-depot" });
    const branch = h("input", { class: "field-input", type: "text", value: s.branch || C.branch });
    const token = h("input", { class: "field-input", type: "password", value: s.token || "", placeholder: "github_pat_…", autocomplete: "off" });
    const files = h("input", { type: "file", multiple: true, accept: ".json", hidden: true, onchange: (e) => RP.load("files", e.target.files) });
    return section("Source des données",
      S.source ? h("p", {}, `Données chargées depuis : ${S.source}.`) : null,
      S.error ? h("p", { class: "error" }, S.error) : null,
      h("div", { class: "form" },
        h("label", { class: "field" }, h("span", { class: "field-label" }, "Dépôt GitHub"), repo),
        h("label", { class: "field" }, h("span", { class: "field-label" }, "Branche"), branch),
        h("label", { class: "field" }, h("span", { class: "field-label" }, "Jeton d’accès"), token),
        h("div", { class: "dialog-actions" },
          btn("Oublier ce navigateur", () => { RP.saveSettings({}); RP.load(); }),
          btn("Enregistrer et charger", () => { RP.saveSettings({ repo: repo.value.trim(), branch: branch.value.trim() || C.branch, token: token.value.trim() }); RP.load("github"); }, "btn-primary"))),
      h("details", { class: "details" },
        h("summary", {}, "Comment créer le jeton ?"),
        h("ol", {},
          h("li", {}, "GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token."),
          h("li", {}, "« Repository access » : Only select repositories → choisissez uniquement ce dépôt."),
          h("li", {}, "« Permissions » → Contents : Read and write (indispensable pour que la page enregistre vos modifications toute seule)."),
          h("li", {}, "Collez le jeton ici. Il reste dans ce navigateur uniquement ; chaque appareil a besoin du sien.")),
        h("p", { class: "hint" }, "Sans jeton, vous pouvez aussi ouvrir les fichiers à la main :"),
        btn("Ouvrir forum.json, manual.json, status.json…", () => files.click(), "btn-small"), files));
  }

  function setupLinkCard() {
    const s = RP.getSettings();
    if (!s.repo || !s.token) return null;
    const out = h("input", { class: "field-input", type: "text", readOnly: true, hidden: true });
    const make = () => {
      const bytes = new TextEncoder().encode(JSON.stringify({ repo: s.repo, branch: s.branch || C.branch, token: s.token }));
      const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return `${location.origin}${location.pathname}#setup=${b64}`;
    };
    return section("Lien d’installation",
      h("p", {}, "Pour relier un autre appareil (ou votre partenaire) sans retaper le jeton : ouvrez ce lien dessus. Il enregistre la configuration, puis efface le jeton de l’adresse et de l’historique du navigateur."),
      h("p", { class: "hint" }, "Le lien contient le jeton : envoyez-le en message privé uniquement, puis supprimez le message. Si vous avez un doute, révoquez le jeton sur GitHub et créez-en un autre."),
      btn("Copier le lien d’installation", () => {
        const link = make();
        out.value = link; out.hidden = false; out.select();
        (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => { out.placeholder = ""; }, () => {});
      }, "btn-primary"),
      out);
  }

  function settingsView() {
    const st = S.status;
    const out = [h("h2", { class: "page-title" }, "Paramètres")];
    const chars = [charactersSection()].flat(Infinity).filter(Boolean);
    chars[0].id = "personnages";
    out.push(...chars);
    if (st) {
      out.push(section("Dernier contrôle du forum",
        h("p", {}, st.ok ? badge("Réussie", "ok") : badge("Avec erreurs", "flag"), ` ${RP.fmtUtc(st.last_run)}`),
        st.topics_total !== undefined ? h("p", { class: "sub" }, `${st.topics_total} RP dans la liste · ${st.topics_read} lus · ${st.topics_with_new_reply} avec nouvelle réponse`) : null,
        h("p", { class: "hint" }, "Le forum est contrôlé régulièrement ; cette date n’est enregistrée que si quelque chose a changé, ou toutes les 3 h au plus."),
        (st.errors || []).length ? h("ul", { class: "flag-list" }, st.errors.map((e) => h("li", {}, `${e.where} : ${e.what}`))) : h("p", { class: "sub" }, "Aucune erreur.")));
    }
    out.push(sourceForm());
    out.push(setupLinkCard());
    if (S.manual) {
      out.push(section("Vos corrections",
        RP.canSave()
          ? h("p", {}, "Vos modifications s’enregistrent toutes seules dans le dépôt, quelques secondes après chaque changement.")
          : h("p", {}, S.dirty ? `${S.dirty} modification(s) pas encore enregistrée(s).` : "Aucune modification en attente.", " Reliez la page à GitHub (ci-dessus) pour qu’elles s’enregistrent toutes seules."),
        btn("Télécharger une copie de manual.json", RP.downloadManual)));
    }
    out.push(section("Apparence", h("p", {}, "Tout l’aspect se règle dans ", h("code", {}, "docs/css/theme.css"), " : couleurs et polices en haut du fichier (variables), puis tableaux, menus, étiquettes et animations. Ce fichier n’influence jamais le fonctionnement.")));
    return out;
  }

  RP.views = { dashboard, tropes, archives, tools, settings: settingsView };
  RP.h = h; RP.btn = btn;
  RP.sourceForm = sourceForm;
})();
