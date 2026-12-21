// The Morning Craft: Gifting board (?p=gifting). Data comes from the site API; Save/Submit post back to it.
const Gifting = (() => {
  let API,
    session,
    board,
    me,
    approver,
    tab,
    filter,
    query = "",
    open = {};
  const LIMIT = 5000;
  const TODO = ["new", "pending", "draft", "failed", "needs_info"];
  const FILTERS = [
    ["todo", "To do"],
    ["submitted", "Submitted"],
    ["sent", "Sent"],
    ["skipped", "Skipped"],
    ["all", "All"],
  ];
  const qs = new URLSearchParams(location.search);

  const esc = (x) =>
    String(x == null ? "" : x).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const url = (u) => (/^https?:\/\//i.test(String(u || "")) ? esc(u) : "");
  const money = (c) => (c ? "$" + (c / 100).toFixed(c % 100 ? 2 : 0) : "");
  const ago = (t) => {
    if (!t) return "";
    const m = Math.round((Date.now() - new Date(t)) / 60000);
    return m < 1
      ? "just now"
      : m < 60
        ? m + "m ago"
        : m < 1440
          ? Math.round(m / 60) + "h ago"
          : new Date(t).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            });
  };
  const who = (e) =>
    esc(
      String(e || "")
        .split("@")[0]
        .replace(/^./, (c) => c.toUpperCase()),
    );
  const key = (o) => (o ? (o.id ? "g:" + o.id : "u:" + o.url) : "");
  const initials = (n) =>
    esc(
      String(n || "?")
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    );
  const domain = (u) => {
    try {
      return new URL(/^https?:/.test(u) ? u : "https://" + u).hostname.replace(
        /^www\./,
        "",
      );
    } catch (e) {
      return "";
    }
  };

  const CSS = `
  :root{--ink:#13235C;--cream:#fffaf2;--line:#e8e1d3;--soft:#f6f1e7;--muted:#6b6a75;--good:#1a7f37;--warn:#b26b00;--bad:#c62828;--accent:#ff7a45}
  body{margin:0;background:var(--cream);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
  .g{max-width:980px;margin:0 auto;padding:24px 16px 120px}
  .g h1{font-size:30px;margin:6px 0 4px}.g .sub{color:var(--muted);margin:0 0 18px}
  .tabs{display:flex;gap:6px;border-bottom:2px solid var(--line);margin-bottom:14px}
  .tab{border:0;background:none;padding:10px 14px;font:600 16px inherit;color:var(--muted);cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-2px}
  .tab.on{color:var(--ink);border-color:var(--ink)}.tab .n{font-weight:500;font-size:13px;background:var(--soft);border-radius:999px;padding:1px 8px;margin-left:6px}
  .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}
  .chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font:13px inherit;color:var(--ink);cursor:pointer}
  .chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
  .search{flex:1;min-width:160px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font:14px inherit;background:#fff}
  .btn{border:0;border-radius:10px;padding:9px 16px;font:600 14px inherit;cursor:pointer;background:var(--ink);color:#fff}
  .btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}.btn:disabled{opacity:.45;cursor:default}
  .btn.go{background:var(--accent)}
  .add{display:none;gap:8px;flex-wrap:wrap;background:#fff;border:1px dashed var(--line);border-radius:12px;padding:12px;margin-bottom:14px}
  .add.on{display:flex}.add input{flex:1;min-width:200px}
  input.f,textarea.f,select.f{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:14px inherit;background:#fff;color:var(--ink);box-sizing:border-box}
  textarea.f{width:100%;min-height:74px;resize:vertical}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;margin-bottom:10px;overflow:hidden}
  .row{display:flex;gap:14px;align-items:center;padding:14px 16px;cursor:pointer}
  .ph{position:relative;flex:none;width:52px;height:52px}
  .ph img.p,.ph .ini{width:52px;height:52px;border-radius:50%;object-fit:cover;background:var(--soft);display:flex;align-items:center;justify-content:center;font-weight:700;color:var(--ink)}
  .ph img.co{object-fit:contain;background:#fff;border:1px solid var(--line);padding:9px;box-sizing:border-box}
  .ph img.l{position:absolute;right:-4px;bottom:-4px;width:22px;height:22px;border-radius:6px;background:#fff;border:2px solid #fff;object-fit:contain}
  .who{flex:1;min-width:0}.who .nm{font-weight:700;font-size:16px}.who a{color:var(--ink);text-decoration:none}.who a:hover{text-decoration:underline}
  .who .tt{color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .why{font-size:13px;margin-top:3px}.occ{display:inline-block;background:#fff1e9;color:#a8431a;border-radius:6px;padding:1px 7px;font-size:12px;font-weight:600;margin-right:6px}
  .tier{display:inline-block;background:var(--soft);border-radius:6px;padding:0 6px;font-size:12px;margin-left:4px}
  .pick{flex:none;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);max-width:220px}
  .pick img{width:40px;height:40px;border-radius:8px;object-fit:cover;border:1px solid var(--line)}
  .st{flex:none;font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px;background:var(--soft)}
  .st.sent{background:#e3fbef;color:var(--good)}.st.submitted,.st.ordering{background:#e8eefc;color:#1d4ed8}.st.failed,.st.needs_buy,.st.needs_info{background:#ffe9e6;color:var(--bad)}
  .st.draft{background:#fff6d6;color:var(--warn)}
  .body{border-top:1px solid var(--line);padding:16px;display:none;background:#fffdf9}.card.open .body{display:block}
  .seg{display:inline-flex;background:var(--soft);border-radius:12px;padding:4px;margin-bottom:14px}
  .seg button{border:0;background:none;padding:8px 16px;border-radius:9px;font:600 14px inherit;color:var(--muted);cursor:pointer}
  .seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.12)}
  .lbl{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:12px 0 8px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
  .tile{position:relative;border:2px solid var(--line);border-radius:14px;background:#fff;cursor:pointer;overflow:hidden;display:flex;flex-direction:column}
  .tile.on{border-color:var(--ink);box-shadow:0 0 0 2px var(--ink) inset}
  .tile.on:after{content:"✓";position:absolute;top:8px;right:8px;background:var(--ink);color:#fff;width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700}
  .tile img{width:100%;aspect-ratio:1/1;object-fit:cover;background:var(--soft)}
  .tile.tpl img{aspect-ratio:7/5;object-fit:contain;background:#f3f1ec}
  .tile .ti{padding:8px 10px;font-size:13px;flex:1}.tile .tn{font-weight:600;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .tile .tb{color:var(--muted);font-size:12px}.tile .tp{display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-weight:700}
  .tile .tp a{font-weight:500;font-size:12px;color:#1d4ed8;text-decoration:none}
  .tile .for{position:absolute;top:8px;left:8px;background:var(--accent);color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px}
  .tile .over{position:absolute;top:8px;left:8px;background:#fff;color:var(--warn);font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px;border:1px solid var(--line)}
  .noimg{width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-size:34px;background:var(--soft)}
  .paste{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.paste .u{flex:2;min-width:200px}.paste .n{flex:1;min-width:120px}.paste .pr{width:90px}
  .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:640px){.two{grid-template-columns:1fr}.pick{display:none}.row{gap:10px}}
  .foot{display:flex;gap:10px;align-items:center;margin-top:16px;flex-wrap:wrap}.foot .hint{font-size:13px;color:var(--muted)}
  .msg{font-size:13px;margin-left:auto}.msg.err{color:var(--bad)}.msg.ok{color:var(--good)}
  button,input,textarea,select{font-family:inherit}
  .sugg{font-weight:500;text-transform:none;letter-spacing:0;color:var(--accent);margin-left:6px}
  .link{border:0;background:none;color:#1d4ed8;font:13px inherit;padding:4px 0;cursor:pointer}
  .hist{font-size:12px;color:var(--muted);margin-top:12px}
  .empty{text-align:center;color:var(--muted);padding:40px 0}
  .sticky{position:fixed;left:0;right:0;bottom:0;background:rgba(19,35,92,.97);color:#fff;padding:12px 16px;display:none;justify-content:center;gap:14px;align-items:center;z-index:5}
  .sticky.on{display:flex}
  `;

  function post(body) {
    return fetch(API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ s: session }, body)),
    }).then((r) => r.json());
  }

  const people = () => Object.values(board.people || {});
  const inTab = (p) => (p.tab || "prospect") === tab;
  const matches = (p) => {
    const s = p.status || "new";
    const f =
      filter === "all" ||
      (filter === "todo"
        ? TODO.indexOf(s) >= 0
        : filter === "submitted"
          ? s === "submitted" || s === "ordering"
          : s === filter);
    const q = query.toLowerCase();
    return (
      f &&
      (!q ||
        [p.name, p.company, p.title, p.occasion]
          .join(" ")
          .toLowerCase()
          .indexOf(q) >= 0)
    );
  };

  function options(p) {
    const own = (p.options || []).map((o) => Object.assign({ mine: true }, o));
    const seen = {};
    return own.concat(board.shelf || []).filter((o) => {
      const k = key(o);
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    });
  }

  function templates() {
    return board.templates || [];
  }
  function template(id) {
    return templates().find((t) => String(t.id) === String(id));
  }
  function fill(msg, p) {
    const first = String(p.name || "").split(" ")[0];
    return String(msg || "")
      .replace(/%FIRST_NAME%/g, first)
      .replace(/%COMPANY%/g, p.company || "your");
  }

  const LINES = [
    [/promot/, "Congrats on the promotion, {first}! Well deserved."],
    [/new role|new job|hire/, "Congrats on the new role at {company}, {first}! Wishing you a great start."],
    [/location/, "Congrats on the new location, {first}! Exciting times for the {company} team."],
    [/award|rank|recogn/, "Congrats on the recognition, {first}! Well earned by you and the {company} team."],
    [/deal|acqui|big news/, "Congrats on the big news at {company}, {first}! Exciting times ahead."],
    [/holiday/, "Happy holidays, {first}! Wishing you and the {company} team a great year ahead."],
    [/welcome/, "Welcome to Craft, {first}! We're excited to work with the {company} team."],
    [/meeting/, "Thanks for taking the time to meet with us, {first}. It was great to learn about {company}."],
  ];
  function suggestNote(p) {
    const o = String(p.occasion || "").toLowerCase();
    const hit = LINES.find((l) => l[0].test(o));
    const line = hit
      ? hit[1]
      : p.tab === "customer"
        ? "Thank you for being such a great partner this year, {first}. We love working with the {company} team."
        : "A small thank you from all of us at Craft, {first}.";
    return line
      .replace(/\{first\}/g, String(p.name || "").split(" ")[0] || "there")
      .replace(/\{company\}/g, p.company || "your");
  }
  function suggestLetter(p) {
    const t = template((p.letter || {}).template_id);
    if (t && t.message) return fill(t.message, p);
    return "Hi " + (String(p.name || "").split(" ")[0] || "there") + ",\n\n" + suggestNote(p) + "\n\nCheers,\nThe Craft team";
  }

  function statusLine(p) {
    const s = p.status || "new";
    const label =
      {
        new: "To do",
        pending: "Adding…",
        draft: "Draft",
        submitted: "Submitted",
        ordering: "Ordering",
        sent: "Sent",
        skipped: "Skipped",
        failed: "Needs a fix",
        needs_buy: "Buy by hand",
        needs_info: "Needs info",
      }[s] || s;
    return '<span class="st ' + esc(s) + '">' + esc(label) + "</span>";
  }

  function pickSummary(p) {
    if (p.choice === "gift" && p.gift)
      return (
        (url(p.gift.image)
          ? '<img src="' + url(p.gift.image) + '" alt="">'
          : "🎁 ") +
        "<span>" +
        esc(p.gift.name || "Gift") +
        "</span>"
      );
    if (p.choice === "letter" && p.letter && p.letter.design_url)
      return "🔗 <span>Pasted design</span>";
    if (p.choice === "letter" && p.letter) {
      const t = template(p.letter.template_id);
      return (
        (t && url(t.thumb)
          ? '<img src="' + url(t.thumb) + '" alt="">'
          : "✉️ ") +
        "<span>" +
        esc(t ? t.name.replace(/^Craft · /, "") : "New design") +
        "</span>"
      );
    }
    return "";
  }

  function header(p) {
    const logo = p.domain
      ? "https://www.google.com/s2/favicons?sz=64&domain=" +
        encodeURIComponent(p.domain)
      : "";
    return (
      '<div class="row" data-toggle="' +
      esc(p.id) +
      '">' +
      '<div class="ph">' +
      (url(p.photo)
        ? '<img class="p" src="' +
          url(p.photo) +
          '" alt="" onerror="this.outerHTML=\'<div class=ini>' +
          initials(p.name) +
          "</div>'\">"
        : logo
          ? '<img class="p co" src="' +
            esc(logo.replace("sz=64", "sz=128")) +
            '" alt="">'
          : '<div class="ini">' + initials(p.name) + "</div>") +
      (logo && url(p.photo) ? '<img class="l" src="' + esc(logo) + '" alt="">' : "") +
      "</div>" +
      '<div class="who"><div class="nm">' +
      (url(p.contact_url)
        ? '<a href="' +
          url(p.contact_url) +
          '" target="_blank">' +
          esc(p.name || "New person") +
          "</a>"
        : esc(p.name || "New person")) +
      "</div>" +
      '<div class="tt">' +
      esc(p.title || "") +
      (p.title && p.company ? " · " : "") +
      (url(p.account_url)
        ? '<a href="' +
          url(p.account_url) +
          '" target="_blank">' +
          esc(p.company || "") +
          "</a>"
        : esc(p.company || "")) +
      (p.tier ? '<span class="tier">' + esc(p.tier) + "</span>" : "") +
      (p.owner ? " · " + esc(p.owner) : "") +
      "</div>" +
      (p.occasion || p.why
        ? '<div class="why">' +
          (p.occasion
            ? '<span class="occ">' + esc(p.occasion) + "</span>"
            : "") +
          esc(p.why || "") +
          "</div>"
        : "") +
      "</div>" +
      '<div class="pick">' +
      pickSummary(p) +
      "</div>" +
      statusLine(p) +
      "</div>"
    );
  }

  function giftPanel(p, locked) {
    const sel = key(p.gift);
    const tiles = options(p)
      .map((o) => {
        const k = key(o),
          over = (o.price_cents || 0) > LIMIT;
        return (
          '<div class="tile' +
          (k === sel ? " on" : "") +
          '" data-gift="' +
          esc(k) +
          '" title="' +
          esc(o.desc || "") +
          '">' +
          (url(o.image)
            ? '<img src="' + url(o.image) + '" alt="" loading="lazy">'
            : '<div class="noimg">🎁</div>') +
          (o.mine
            ? '<span class="for">' +
              (o.source === "link"
                ? "Pasted"
                : "For " + esc(String(p.name || "").split(" ")[0])) +
              "</span>"
            : over
              ? '<span class="over">Amit or Tal</span>'
              : "") +
          '<div class="ti"><div class="tn">' +
          esc(o.name || domain(o.url) || "Gift") +
          '</div><div class="tb">' +
          esc(o.brand || domain(o.url)) +
          "</div>" +
          '<div class="tp"><span>' +
          (money(o.price_cents) || "—") +
          "</span>" +
          (url(o.link || o.url)
            ? '<a href="' +
              url(o.link || o.url) +
              '" target="_blank" onclick="event.stopPropagation()">' +
              (o.source === "link" ? "Open ↗" : "Shop ↗") +
              "</a>"
            : "") +
          "</div></div></div>"
        );
      })
      .join("");
    return (
      '<div class="lbl">Pick a gift</div><div class="grid">' +
      (tiles || '<div class="empty">No gifts on the shelf yet</div>') +
      "</div>" +
      (locked
        ? ""
        : '<div class="paste"><input class="f u" placeholder="Or paste a link to any other gift" data-f="pu"><input class="f n" placeholder="Name (optional)" data-f="pn">' +
          '<input class="f pr" placeholder="$ price" data-f="pp" inputmode="decimal"><button class="btn ghost" data-act="addlink">Add</button></div>') +
      '<div class="two"><div><div class="lbl">Gift note <span class="sugg">suggested, edit it freely</span></div><textarea class="f" data-f="note">' +
      esc(p.note || suggestNote(p)) +
      '</textarea><button class="link" data-act="suggest-note">↺ Suggest again</button></div>' +
      '<div><div class="lbl">Their email (the gift link goes here)</div><input class="f" style="width:100%" data-f="email" value="' +
      esc(p.email || "") +
      '" placeholder="name@company.com">' +
      '<div class="hist">They pick the shipping address themselves.</div></div></div>'
    );
  }

  function letterPanel(p) {
    const L = p.letter || {};
    const pasted = url(L.design_url)
      ? '<div class="tile tpl on" data-tpl="pasted"><div class="noimg" style="aspect-ratio:7/5;font-size:28px">🔗</div>' +
        '<span class="for">Pasted</span><div class="ti"><div class="tn">' +
        esc(domain(L.design_url) || "Your design") +
        '</div><div class="tp"><span></span><a href="' +
        url(L.design_url) +
        '" target="_blank" onclick="event.stopPropagation()">Open ↗</a></div></div></div>'
      : "";
    const tiles = pasted + templates()
      .map(
        (t) =>
          '<div class="tile tpl' +
          (!L.design_url && String(t.id) === String(L.template_id) ? " on" : "") +
          '" data-tpl="' +
          esc(t.id) +
          '">' +
          (url(t.thumb)
            ? '<img src="' + url(t.thumb) + '" alt="" loading="lazy">'
            : '<div class="noimg">✉️</div>') +
          (String(t.id) === String(p.suggested_template)
            ? '<span class="for">Suggested</span>'
            : "") +
          '<div class="ti"><div class="tn">' +
          esc(String(t.name).replace(/^Craft · /, "")) +
          "</div>" +
          (url(t.share)
            ? '<div class="tp"><span></span><a href="' +
              url(t.share) +
              '" target="_blank" onclick="event.stopPropagation()">Preview ↗</a></div>'
            : "") +
          "</div></div>",
      )
      .join("");
    return (
      '<div class="lbl">Pick a letter (Craft\'s saved templates)</div><div class="grid">' +
      tiles +
      "</div>" +
      '<div class="paste"><input class="f u" placeholder="Or paste a link to another design (thanks.io, Canva, an image)" data-f="ldesign">' +
      '<button class="btn ghost" data-act="usedesign">Use it</button></div>' +
      '<div class="two"><div><div class="lbl">Message <span class="sugg">suggested, edit it freely</span></div><textarea class="f" data-f="lmsg" style="min-height:120px">' +
      esc(L.message || suggestLetter(p)) +
      '</textarea><button class="link" data-act="suggest-msg">↺ Suggest again</button></div>' +
      '<div><div class="lbl">Mail to</div><textarea class="f" data-f="address" placeholder="Street, city, state ZIP">' +
      esc(p.address || "") +
      "</textarea>" +
      '<div class="lbl">None of these fit?</div><input class="f" style="width:100%" data-f="newdesign" value="' +
      esc(L.new_design || "") +
      '" placeholder="Describe a new design (only if needed)"></div></div>'
    );
  }

  function card(p) {
    const locked =
      ["submitted", "ordering", "sent", "needs_buy"].indexOf(p.status) >= 0;
    const isOpen = open[p.id];
    let body = "";
    if (isOpen) {
      const c = p.choice || "";
      const over =
        c === "gift" &&
        p.gift &&
        (p.gift.price_cents || 0) > LIMIT &&
        !approver;
      body =
        '<div class="body"' +
        (locked ? ' style="pointer-events:none;opacity:.75"' : "") +
        ">" +
        (p.status_note
          ? '<div class="hist" style="color:var(--bad);font-size:14px;margin:0 0 12px">' +
            esc(p.status_note) +
            "</div>"
          : "") +
        '<div class="seg">' +
        [
          ["gift", "🎁 Gift"],
          ["letter", "✉️ Letter"],
          ["skip", "Skip"],
        ]
          .map(
            (o) =>
              '<button data-choice="' +
              o[0] +
              '" class="' +
              (c === o[0] ? "on" : "") +
              '">' +
              o[1] +
              "</button>",
          )
          .join("") +
        "</div>" +
        (c === "gift"
          ? giftPanel(p, locked)
          : c === "letter"
            ? letterPanel(p)
            : c === "skip"
              ? '<div class="hist">Skipped. Nothing will be sent.</div>'
              : '<div class="hist">Choose a gift or a letter.</div>') +
        '</div><div class="body" style="padding-top:0;border-top:0">' +
        (locked
          ? '<div class="foot">' +
            (p.status === "submitted"
              ? '<button class="btn ghost" data-act="cancel">Cancel submit</button>'
              : "") +
            '<span class="hint">' +
            esc(
              p.status === "sent"
                ? "Sent " +
                    ago(p.sent_at) +
                    (p.order_id ? " · order " + p.order_id : "") +
                    " · logged in Lightfield"
                : p.status === "needs_buy"
                  ? "This link can't be ordered automatically. Buy it by hand, then mark it in Lightfield."
                  : "Submitted by " +
                    who(p.submitted_by) +
                    " " +
                    ago(p.submitted_at) +
                    ". The order agent picks it up within 10 minutes.",
            ) +
            "</span></div>"
          : '<div class="foot"><button class="btn ghost" data-act="save">Save</button><button class="btn go" data-act="submit"' +
            (over || c === "skip" || !c ? " disabled" : "") +
            ">Submit</button>" +
            '<span class="hint">' +
            (over
              ? "Over $50: Amit or Tal submits this one."
              : p.edited_by
                ? "Saved by " + who(p.edited_by) + " " + ago(p.edited_at)
                : "Anyone can submit up to $50.") +
            '</span><span class="msg" data-msg></span></div>') +
        ((p.history || []).length
          ? '<div class="hist">' +
            p.history
              .slice(-4)
              .reverse()
              .map((h) => who(h.by) + " " + esc(h.what) + " " + ago(h.t))
              .join(" · ") +
            "</div>"
          : "") +
        "</div>";
    }
    return (
      '<div class="card' +
      (isOpen ? " open" : "") +
      '" data-id="' +
      esc(p.id) +
      '">' +
      header(p) +
      body +
      "</div>"
    );
  }

  function counts() {
    const c = { prospect: 0, customer: 0 };
    people().forEach((p) => {
      if (TODO.indexOf(p.status || "new") >= 0) c[p.tab || "prospect"]++;
    });
    return c;
  }

  function draw() {
    const c = counts();
    const list = people()
      .filter(inTab)
      .filter(matches)
      .sort(
        (a, b) =>
          (TODO.indexOf(b.status || "new") >= 0) -
            (TODO.indexOf(a.status || "new") >= 0) ||
          String(b.added_at || "").localeCompare(String(a.added_at || "")),
      );
    const drafts = people().filter(
      (p) =>
        p.status === "draft" &&
        p.choice &&
        p.choice !== "skip" &&
        !(
          p.choice === "gift" &&
          (p.gift || {}).price_cents > LIMIT &&
          !approver
        ),
    );
    document.getElementById("g-root").innerHTML =
      '<div class="tabs">' +
      [
        ["prospect", "Prospects"],
        ["customer", "Customers"],
      ]
        .map(
          (t) =>
            '<button class="tab' +
            (tab === t[0] ? " on" : "") +
            '" data-tab="' +
            t[0] +
            '">' +
            t[1] +
            '<span class="n">' +
            c[t[0]] +
            " to do</span></button>",
        )
        .join("") +
      "</div>" +
      '<div class="bar">' +
      FILTERS.map(
        (f) =>
          '<button class="chip' +
          (filter === f[0] ? " on" : "") +
          '" data-filter="' +
          f[0] +
          '">' +
          f[1] +
          "</button>",
      ).join("") +
      '<input class="search" placeholder="Search name or company" value="' +
      esc(query) +
      '" id="g-q"><button class="btn ghost" data-act="showadd">+ Add a person</button></div>' +
      '<div class="add" id="g-add"><input class="f" id="g-addurl" placeholder="Lightfield contact link"><input class="f" id="g-addocc" placeholder="Occasion (new role, thank you, renewal…)" style="max-width:260px">' +
      '<button class="btn" data-act="add">Add</button><span class="msg" id="g-addmsg"></span></div>' +
      (list.map(card).join("") ||
        '<div class="empty">Nothing here. Switch the filter or add a person.</div>');
    const st = document.getElementById("g-sticky");
    st.className = "sticky" + (drafts.length ? " on" : "");
    st.innerHTML = drafts.length
      ? "<span>" +
        drafts.length +
        " saved draft" +
        (drafts.length > 1 ? "s" : "") +
        ' ready</span><button class="btn go" data-act="submitall">Submit all</button>'
      : "";
  }

  function readForm(cardEl, p) {
    const v = (f) => {
      const el = cardEl.querySelector('[data-f="' + f + '"]');
      return el ? el.value.trim() : null;
    };
    const patch = { choice: p.choice || "" };
    if (p.choice === "gift") {
      patch.gift = p.gift || null;
      if (v("note") != null) patch.note = v("note");
      if (v("email") != null) patch.email = v("email");
    }
    if (p.choice === "letter") {
      patch.letter = Object.assign({}, p.letter || {}, {
        message: v("lmsg") || "",
        new_design: v("newdesign") || "",
      });
      if (v("address") != null) patch.address = v("address");
    }
    return patch;
  }

  function flash(cardEl, text, bad) {
    const m = cardEl && cardEl.querySelector("[data-msg]");
    if (m) {
      m.textContent = text;
      m.className = "msg " + (bad ? "err" : "ok");
    }
  }

  async function save(id, extra) {
    const p = board.people[id],
      el = document.querySelector('.card[data-id="' + CSS_ID(id) + '"]');
    const patch = Object.assign(readForm(el, p), extra || {});
    flash(el, "Saving…");
    const r = await post({ action: "gift_save", id: id, patch: patch }).catch(
      () => ({ ok: false, error: "Network error, try again" }),
    );
    if (!r.ok) {
      flash(
        el,
        r.error === "signin" ? "Session ended. Reload and sign in." : r.error,
        true,
      );
      return false;
    }
    board.people[id] = r.person;
    draw();
    flash(
      document.querySelector('.card[data-id="' + CSS_ID(id) + '"]'),
      "Saved",
    );
    return true;
  }

  async function submit(ids) {
    const r = await post({ action: "gift_submit", ids: ids }).catch(() => ({
      ok: false,
      error: "Network error",
    }));
    if (!r.ok) {
      alert(r.error);
      return;
    }
    await reload();
    const errs = Object.keys(r.errors || {});
    if (errs.length)
      alert(
        errs
          .map((id) => (board.people[id] || {}).name + ": " + r.errors[id])
          .join("\n"),
      );
  }

  async function reload() {
    const r = await fetch(
      API + "?s=" + encodeURIComponent(session) + "&p=gifting",
    )
      .then((x) => x.json())
      .catch(() => null);
    if (r && r.ok) {
      board = r.board;
      draw();
    }
  }

  const CSS_ID = (id) => String(id).replace(/["\\]/g, "");

  function onClick(e) {
    const t = e.target;
    if (t.closest("a")) return;
    const cardEl = t.closest(".card"),
      id = cardEl && cardEl.dataset.id,
      p = id && board.people[id];
    const tabB = t.closest("[data-tab]");
    if (tabB) {
      tab = tabB.dataset.tab;
      setUrl();
      draw();
      return;
    }
    const fB = t.closest("[data-filter]");
    if (fB) {
      filter = fB.dataset.filter;
      draw();
      return;
    }
    const act = (t.closest("[data-act]") || {}).dataset;
    const a = act && act.act;
    if (a === "showadd") {
      document.getElementById("g-add").classList.toggle("on");
      return;
    }
    if (a === "add") {
      const m = document.getElementById("g-addmsg");
      m.textContent = "Adding…";
      post({
        action: "gift_add",
        url: document.getElementById("g-addurl").value,
        occasion: document.getElementById("g-addocc").value,
      }).then((r) => {
        if (!r.ok) {
          m.textContent = r.error;
          m.className = "msg err";
          return;
        }
        board.people[r.person.id] = Object.assign(r.person, { tab: tab });
        draw();
        alert(
          "Added. The agent fills in the details and gift ideas within 10 minutes.",
        );
      });
      return;
    }
    if (a === "submitall") {
      const ids = people()
        .filter((x) => x.status === "draft" && x.choice && x.choice !== "skip")
        .map((x) => x.id);
      if (confirm("Submit " + ids.length + " saved drafts for ordering?"))
        submit(ids);
      return;
    }
    if (!p) return;
    if (t.closest("[data-toggle]")) {
      open[id] = !open[id];
      draw();
      return;
    }
    const ch = t.closest("[data-choice]");
    if (ch) {
      Object.assign(p, readForm(cardEl, p));
      p.choice = ch.dataset.choice;
      if (p.choice === "letter" && !(p.letter && p.letter.template_id)) {
        const tid = p.suggested_template || (templates()[0] || {}).id,
          tp = template(tid);
        p.letter = Object.assign({}, p.letter, {
          template_id: tid,
          message: (p.letter && p.letter.message) || fill(tp && tp.message, p),
        });
      }
      draw();
      return;
    }
    const g = t.closest("[data-gift]");
    if (g) {
      Object.assign(p, readForm(cardEl, p));
      p.gift = options(p).find((o) => key(o) === g.dataset.gift) || null;
      if (p.gift) p.gift = Object.assign({}, p.gift, { mine: undefined });
      draw();
      return;
    }
    if (a === "suggest-note") {
      cardEl.querySelector('[data-f="note"]').value = suggestNote(p);
      return;
    }
    if (a === "suggest-msg") {
      Object.assign(p, readForm(cardEl, p));
      cardEl.querySelector('[data-f="lmsg"]').value = suggestLetter(p);
      return;
    }
    if (a === "usedesign") {
      const u = cardEl.querySelector('[data-f="ldesign"]').value.trim();
      if (!/^https?:\/\//i.test(u)) {
        flash(cardEl, "Paste a full link (https://…)", true);
        return;
      }
      Object.assign(p, readForm(cardEl, p));
      p.letter = Object.assign({}, p.letter, { design_url: u });
      draw();
      return;
    }
    const tp = t.closest("[data-tpl]");
    if (tp && tp.dataset.tpl === "pasted") return;
    if (tp) {
      const before = readForm(cardEl, p),
        old = template((p.letter || {}).template_id),
        nt = template(tp.dataset.tpl);
      Object.assign(p, before);
      const keepMsg =
        before.letter &&
        before.letter.message &&
        before.letter.message !== fill(old && old.message, p);
      p.letter = Object.assign({}, p.letter, {
        design_url: "",
        template_id: nt.id,
        message: keepMsg ? before.letter.message : fill(nt.message, p),
      });
      draw();
      return;
    }
    if (a === "addlink") {
      const u = cardEl.querySelector('[data-f="pu"]').value.trim();
      if (!/^https?:\/\//i.test(u)) {
        flash(cardEl, "Paste a full link (https://…)", true);
        return;
      }
      const price =
        Math.round(
          parseFloat(
            String(cardEl.querySelector('[data-f="pp"]').value).replace(
              /[$,]/g,
              "",
            ),
          ) * 100,
        ) || 0;
      const opt = {
        source: "link",
        url: u,
        name: cardEl.querySelector('[data-f="pn"]').value.trim(),
        price_cents: price,
      };
      save(id, { add_option: opt, gift: opt });
      return;
    }
    if (a === "save") {
      save(id);
      return;
    }
    if (a === "submit") {
      save(id).then((ok) => ok && submit([id]));
      return;
    }
    if (a === "cancel") {
      post({ action: "gift_cancel", id: id }).then((r) => {
        if (r.ok) {
          board.people[id] = r.person;
          draw();
        } else alert(r.error);
      });
    }
  }

  function setUrl() {
    const u = new URL(location.href);
    u.searchParams.set("p", "gifting");
    u.searchParams.set("tab", tab);
    history.replaceState(null, "", u.pathname + u.search);
  }

  function start(r, s, barHtml, api) {
    API = api;
    session = s;
    board = r.board || { people: {} };
    me = r.email;
    approver = !!r.approver;
    tab = qs.get("tab") === "customer" ? "customer" : "prospect";
    filter = "todo";
    if (qs.get("id")) {
      open[qs.get("id")] = true;
      filter = "all";
    }
    document.title = "Gifting · The Morning Craft";
    document.head.insertAdjacentHTML("beforeend", "<style>" + CSS + "</style>");
    document.body.innerHTML =
      barHtml +
      '<div class="g"><h1>🎁 Gifting</h1><p class="sub">Pick a gift or a letter for each person, save, then submit. ' +
      'An agent orders it and logs it in Lightfield. Anyone can submit up to $50; above that, Amit or Tal.</p><div id="g-root"></div></div><div class="sticky" id="g-sticky"></div>';
    document.body.addEventListener("click", onClick);
    document.body.addEventListener("input", (e) => {
      if (e.target.id === "g-q") {
        query = e.target.value;
        const pos = e.target.selectionStart;
        draw();
        const q = document.getElementById("g-q");
        q.focus();
        q.setSelectionRange(pos, pos);
      }
    });
    draw();
    if (qs.get("id")) {
      const el = document.querySelector(
        '.card[data-id="' + CSS_ID(qs.get("id")) + '"]',
      );
      if (el) el.scrollIntoView();
    }
  }

  return { start };
})();
