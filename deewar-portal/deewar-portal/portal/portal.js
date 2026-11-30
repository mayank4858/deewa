/* Deewar portal: login, admin dashboard, dealer dashboard. Plain JavaScript, no libraries. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const page = document.body.dataset.page;
  const STATUS = ["New", "Called", "Quoted", "Closed"];
  const when = (s) => new Date(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const kpi = (n, t) => `<div class="card kpi"><div class="t">${t}</div><div class="n">${n}</div></div>`;

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 2600);
  }

  async function api(method, url, body) {
    const opt = { method, credentials: "same-origin", headers: {} };
    if (body instanceof FormData) opt.body = body;
    else if (body !== undefined) {
      opt.headers["Content-Type"] = "application/json";
      opt.body = JSON.stringify(body);
    }
    const r = await fetch(url, opt);
    const data = await r.json().catch(() => null);
    if (r.status === 401 && page !== "login") {
      location.replace("/portal/index.html");
      throw new Error("Please sign in again");
    }
    if (!r.ok) throw new Error((data && data.error) || "Something went wrong. Try again.");
    return data;
  }

  /* ---------- login page ---------- */
  if (page === "login") {
    let role = "admin";
    const tabs = document.querySelectorAll(".seg button");
    tabs.forEach((b) => (b.onclick = () => {
      role = b.dataset.role;
      tabs.forEach((x) => x.classList.toggle("on", x === b));
      $("#f-admin").hidden = role !== "admin";
      $("#f-dealer").hidden = role !== "dealer";
      $("#err").textContent = "";
    }));
    $("#f").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#go");
      btn.disabled = true;
      $("#err").textContent = "";
      try {
        if (role === "admin") {
          await api("POST", "/api/admin/login", { password: $("#pw").value });
          location.href = "/portal/admin.html";
        } else {
          await api("POST", "/api/dealer/login", { u: $("#u").value.trim(), p: $("#p").value });
          location.href = "/portal/dealer.html";
        }
      } catch (err) {
        $("#err").textContent = err.message;
        btn.disabled = false;
      }
    };
    return;
  }

  /* ---------- dashboard shell (admin and dealer) ---------- */
  const NAV = {
    admin: [["overview", "Overview"], ["enquiries", "Enquiries"], ["catalogues", "Catalogues"], ["dealers", "Dealers"]],
    dealer: [["overview", "Overview"], ["enquiries", "My enquiries"], ["guide", "Catalogue guide"]],
  };
  const nav = NAV[page];
  if (!nav) return;
  const view = $("#view");
  const PAGES = {};

  $("#nav").innerHTML = nav.map(([k, t]) => `<a href="#${k}" data-k="${k}">${t}</a>`).join("");
  $("#out").onclick = async () => {
    await api("POST", `/api/${page}/logout`).catch(() => {});
    location.replace("/portal/index.html");
  };
  api("GET", `/api/${page}/me`).then((m) => ($("#who").textContent = m.name || "Administrator")).catch(() => {});

  async function route() {
    const hash = location.hash.slice(1);
    const key = nav.some(([k]) => k === hash) ? hash : nav[0][0];
    document.querySelectorAll("#nav a").forEach((a) => a.classList.toggle("on", a.dataset.k === key));
    $("#ptitle").textContent = nav.find(([k]) => k === key)[1];
    view.innerHTML = '<div class="empty">Loading…</div>';
    try {
      await PAGES[`${page}:${key}`]();
    } catch (err) {
      view.innerHTML = `<div class="card err">${esc(err.message)}</div>`;
    }
  }

  /* enquiry table: editable for admin, read-only for dealer */
  function inqTable(list, editable) {
    if (!list.length) return '<div class="tbl-wrap"><div class="empty">No enquiries yet.</div></div>';
    const head = editable
      ? "<th>Dealer</th><th>Status</th><th>Note</th><th></th>"
      : "<th>Status</th>";
    const rows = list.map((i) => {
      const digits = String(i.phone || "").replace(/\D/g, "");
      const cells = editable
        ? `<td>${esc(i.dealer)}</td>
           <td><select data-st>${STATUS.map((s) => `<option ${s === i.status ? "selected" : ""}>${s}</option>`).join("")}</select></td>
           <td><input data-note value="${esc(i.note)}" placeholder="Add note" /></td>
           <td><span class="acts"><a href="tel:${esc(i.phone)}">Call</a>
           <a target="_blank" rel="noopener" href="https://wa.me/${esc(digits)}">WhatsApp</a>
           <button class="link danger" data-del>Delete</button></span></td>`
        : `<td><span class="pill ${esc(i.status)}">${esc(i.status)}</span></td>`;
      return `<tr data-id="${esc(i.id)}">
        <td>${when(i.createdAt)}</td><td>${esc(i.name)}</td><td>${esc(i.phone)}</td>
        <td>${esc(i.type)}${i.item ? `<br><span class="muted small">${esc(i.item)}</span>` : ""}</td>
        <td>${esc(i.place)}</td>${cells}</tr>`;
    }).join("");
    return `<div class="tbl-wrap"><table><thead><tr><th>Received</th><th>Name</th><th>Phone</th>
      <th>Interested in</th><th>Area</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  async function saveInquiry(id, body, msg) {
    try {
      await api("PATCH", `/api/admin/inquiries/${id}`, body);
      toast(msg);
    } catch (err) {
      toast(err.message);
    }
  }

  function bindInquiries() {
    view.querySelectorAll("tr[data-id]").forEach((tr) => {
      const id = tr.dataset.id;
      const st = tr.querySelector("[data-st]");
      const nt = tr.querySelector("[data-note]");
      const del = tr.querySelector("[data-del]");
      if (st) st.onchange = () => saveInquiry(id, { status: st.value }, "Status updated");
      if (nt) nt.onchange = () => saveInquiry(id, { note: nt.value }, "Note saved");
      if (del) del.onclick = async () => {
        if (!confirm("Delete this enquiry?")) return;
        try {
          await api("DELETE", `/api/admin/inquiries/${id}`);
          tr.remove();
          toast("Enquiry deleted");
        } catch (err) {
          toast(err.message);
        }
      };
    });
  }

  /* ---------- admin pages ---------- */
  PAGES["admin:overview"] = async () => {
    const [inq, dealers, cats] = await Promise.all([
      api("GET", "/api/admin/inquiries"),
      api("GET", "/api/admin/dealers"),
      api("GET", "/api/admin/catalogs"),
    ]);
    view.innerHTML = `
      <div class="grid kpis">
        ${kpi(inq.length, "Total enquiries")}
        ${kpi(inq.filter((i) => i.status === "New").length, "New, not yet actioned")}
        ${kpi(dealers.length, "Dealers")}
        ${kpi(cats.catalogs.length, "Catalogues added")}
      </div>
      <div class="section"><h2>Latest enquiries</h2>${inqTable(inq.slice(0, 8), false)}</div>`;
  };

  PAGES["admin:enquiries"] = async () => {
    const inq = await api("GET", "/api/admin/inquiries");
    view.innerHTML = `
      <div class="row" style="justify-content:space-between;margin-bottom:14px">
        <span class="muted">${inq.length} enquiries</span>
        <a class="btn" href="/api/admin/inquiries.csv">Download Excel (CSV)</a>
      </div>${inqTable(inq, true)}`;
    bindInquiries();
  };

  PAGES["admin:catalogues"] = async () => {
    const { catalogs } = await api("GET", "/api/admin/catalogs");
    const table = catalogs.length
      ? `<table><thead><tr><th>Catalogue</th><th>Family</th><th>Designs</th><th>Add designs</th><th></th></tr></thead><tbody>
         ${catalogs.map((c) => `<tr data-id="${esc(c.id)}">
           <td>${esc(c.name)}</td><td>${esc(c.fam)}</td><td>${c.items.length}</td>
           <td><input type="file" multiple accept="image/*" data-up /></td>
           <td><button class="link danger" data-del>Delete</button></td></tr>`).join("")}
         </tbody></table>`
      : '<div class="empty">No catalogues added yet.</div>';
    view.innerHTML = `
      <div class="card"><h2>New catalogue</h2>
        <form id="newcat" class="form-row">
          <div><label>Catalogue name</label><input name="name" required maxlength="80" placeholder="e.g. 3D Wall Panel 2027" /></div>
          <div><label>Family</label><input name="fam" maxlength="60" placeholder="e.g. New Arrivals" /></div>
          <div><button class="btn primary">Create catalogue</button></div>
        </form>
      </div>
      <div class="section tbl-wrap">${table}</div>`;

    $("#newcat").onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try {
        await api("POST", "/api/admin/catalogs", f);
        toast("Catalogue created");
        route();
      } catch (err) {
        toast(err.message);
      }
    };

    view.querySelectorAll("tr[data-id]").forEach((tr) => {
      const id = tr.dataset.id;
      tr.querySelector("[data-up]").onchange = async (e) => {
        const files = [...e.target.files];
        if (!files.length) return;
        const fd = new FormData();
        files.forEach((f) => fd.append("images", f));
        toast("Uploading…");
        try {
          await api("POST", `/api/admin/catalogs/${id}/designs`, fd);
          toast(`${files.length} design(s) added`);
          route();
        } catch (err) {
          toast(err.message);
        }
      };
      tr.querySelector("[data-del]").onclick = async () => {
        if (!confirm("Delete this catalogue and all its designs?")) return;
        try {
          await api("DELETE", `/api/admin/catalogs/${id}`);
          toast("Catalogue deleted");
          route();
        } catch (err) {
          toast(err.message);
        }
      };
    });
  };

  PAGES["admin:dealers"] = async () => {
    const list = await api("GET", "/api/admin/dealers");
    const table = list.length
      ? `<table><thead><tr><th>Dealer</th><th>State</th><th>City</th><th>Phone</th><th>Login username</th><th></th></tr></thead><tbody>
         ${list.map((d) => `<tr data-id="${esc(d.id)}">
           <td>${esc(d.n)}</td><td>${esc(d.s)}</td><td>${esc(d.ci)}</td><td>${esc(d.ph)}</td>
           <td>${esc(d.u) || '<span class="muted">No login yet</span>'}</td>
           <td><span class="acts"><button class="link" data-login>Set login</button>
           <button class="link danger" data-del>Remove</button></span></td></tr>`).join("")}
         </tbody></table>`
      : '<div class="empty">No dealers yet.</div>';
    view.innerHTML = `
      <div class="card"><h2>Add dealer</h2>
        <form id="newd" class="form-row">
          <div><label>Dealer name</label><input name="n" required maxlength="100" /></div>
          <div><label>Phone</label><input name="ph" maxlength="20" /></div>
          <div><label>State</label><input name="s" required maxlength="60" /></div>
          <div><label>City</label><input name="ci" required maxlength="60" /></div>
          <div><label>Dealer username</label><input name="u" required pattern="[a-z0-9._\-]{3,40}" title="Lowercase letters, numbers, dot, dash or underscore" /></div>
          <div><label>Password (6+)</label><input name="p" type="text" required minlength="6" /></div>
          <div><button class="btn primary">Add dealer</button></div>
        </form>
      </div>
      <div class="section tbl-wrap">${table}</div>`;

    $("#newd").onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try {
        await api("POST", "/api/admin/dealers", f);
        toast("Dealer added");
        route();
      } catch (err) {
        toast(err.message);
      }
    };

    view.querySelectorAll("tr[data-id]").forEach((tr) => {
      const id = tr.dataset.id;
      tr.querySelector("[data-login]").onclick = async () => {
        const u = prompt("Dealer username (lowercase, 3+ letters or numbers)");
        if (!u) return;
        const p = prompt("Dealer password (6+ characters)");
        if (!p) return;
        try {
          await api("PATCH", `/api/admin/dealers/${id}/login`, { u, p });
          toast("Login saved");
          route();
        } catch (err) {
          toast(err.message);
        }
      };
      tr.querySelector("[data-del]").onclick = async () => {
        if (!confirm("Remove this dealer?")) return;
        try {
          await api("DELETE", `/api/admin/dealers/${id}`);
          toast("Dealer removed");
          route();
        } catch (err) {
          toast(err.message);
        }
      };
    });
  };

  /* ---------- dealer pages ---------- */
  PAGES["dealer:overview"] = async () => {
    const inq = await api("GET", "/api/dealer/inquiries");
    const count = (s) => inq.filter((i) => i.status === s).length;
    view.innerHTML = `
      <div class="grid kpis">
        ${kpi(inq.length, "Your enquiries")}
        ${kpi(count("New"), "New")}
        ${kpi(count("Quoted"), "Quoted")}
        ${kpi(count("Closed"), "Closed")}
      </div>
      <div class="section"><h2>Recent enquiries</h2>${inqTable(inq.slice(0, 8), false)}</div>`;
  };

  PAGES["dealer:enquiries"] = async () => {
    const inq = await api("GET", "/api/dealer/inquiries");
    view.innerHTML = `<p class="muted" style="margin-top:-6px">Enquiries from customers who chose you. Status is updated by the Deewar team.</p>${inqTable(inq, false)}`;
  };

  PAGES["dealer:guide"] = async () => {
    view.innerHTML = `
      <div class="card" style="max-width:720px">
        <h2>How to get new designs or a catalogue added</h2>
        <p class="muted">Catalogues are uploaded by the Deewar team. Dealers send the design photos and the team adds them to the site.</p>
        <ol style="padding-left:20px;line-height:1.9">
          <li>Save the design photos on your phone or computer. Name each file with its design code, for example 101.jpg.</li>
          <li>Send them to the Deewar team and say which catalogue they belong to.</li>
          <li>The team adds them in the Catalogues section of the admin dashboard, and they appear on the website.</li>
        </ol>
        <h2 style="margin-top:22px">Photo tips</h2>
        <p class="muted">Use a flat, evenly lit photo of the panel with no shadows or people in the frame. JPG or PNG files.</p>
      </div>`;
  };

  window.addEventListener("hashchange", route);
  route();
})();
