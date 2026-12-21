// The Morning Craft: Gifting (?p=gifting). Every item is one moment: a person + a signal on a day, with the agent's
// personalized pick already filled in. The team reviews, edits, and submits; the order agent sends it.
const Gifting = (() => {
  let API,
    session,
    board,
    approver,
    tab,
    day,
    filter = "todo",
    open = {};
  let hl = "";
  const LIMIT = 5000;
  const GIFT_CARD =
    "https://assets.ongoody.com/cards/3q4fUIbc7O5UdEJKM9RXnnHbKHCDCFeq.png?format=png";
  const SENT = [
    "submitted",
    "needs_approval",
    "ordering",
    "sent",
    "needs_buy",
    "failed",
  ];
  const TODO = ["new", "draft", "asked", "pending", "failed", "needs_info"];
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
  const first = (p) => String(p.name || "").split(" ")[0];
  const fmtDay = (d) =>
    new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  const ago = (t) => {
    if (!t) return "";
    const m = Math.round((Date.now() - new Date(t)) / 60000);
    return m < 1
      ? "just now"
      : m < 60
        ? m + "m ago"
        : m < 1440
          ? Math.round(m / 60) + "h ago"
          : fmtDay(String(t).slice(0, 10));
  };
  const who = (e) =>
    esc(
      String(e || "")
        .split("@")[0]
        .replace(/^./, (c) => c.toUpperCase()),
    );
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
      return new URL(u).hostname.replace(/^www\./, "");
    } catch (e) {
      return "";
    }
  };
  const gkey = (o) => (o ? (o.id ? "g:" + o.id : "u:" + o.url) : "");
  const okey = (o) => {
    let h = 5381;
    for (const c of gkey(o)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
    return h.toString(36);
  };
  const offerUrl = (p, o) =>
    location.origin +
    location.pathname +
    "?p=gifting&tab=" +
    (p.tab || "prospect") +
    "&d=" +
    p.date +
    "&id=" +
    encodeURIComponent(p.id) +
    "&g=" +
    okey(o);

  const CSS = `
  :root{--ink:#13235C;--cream:#fffaf2;--line:#e8e1d3;--soft:#f6f1e7;--muted:#6b6a75;--good:#1a7f37;--warn:#b26b00;--bad:#c62828;--accent:#ff7a45;--blue:#1d4ed8}
  body{margin:0;background:var(--cream);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}
  button,input,textarea{font-family:inherit}
  .g{max-width:1000px;margin:0 auto;padding:22px 16px 110px}
  .g h1{font-size:30px;margin:4px 0 2px}.sub{color:var(--muted);margin:0 0 16px}
  .tabs{display:flex;gap:4px;border-bottom:2px solid var(--line);margin-bottom:12px}
  .tab{border:0;background:none;padding:10px 14px;font-weight:600;font-size:16px;color:var(--muted);cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-2px}
  .tab.on{color:var(--ink);border-color:var(--ink)}.tab small{font-weight:500;color:var(--muted);margin-left:6px}
  .days{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px}
  .day{flex:none;border:1px solid var(--line);background:#fff;border-radius:12px;padding:6px 12px;cursor:pointer;text-align:left;color:var(--ink)}
  .day b{display:block;font-size:13px}.day span{font-size:12px;color:var(--muted)}.day.on{background:var(--ink);border-color:var(--ink);color:#fff}.day.on span{color:#cfd6f3}
  .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}
  .chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font-size:13px;color:var(--ink);cursor:pointer}.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
  .sp{flex:1}
  .btn{border:0;border-radius:10px;padding:9px 16px;font-weight:600;font-size:14px;cursor:pointer;background:var(--ink);color:#fff}
  .btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}.btn.go{background:var(--accent)}.btn:disabled{opacity:.45;cursor:default}
  .linkb{border:0;background:none;color:var(--blue);font-size:13px;padding:6px 0;cursor:pointer}
  input.f,textarea.f{border:1px solid var(--line);border-radius:10px;padding:8px 10px;font-size:14px;background:#fff;color:var(--ink);box-sizing:border-box;width:100%}
  textarea.f{min-height:96px;resize:vertical;line-height:1.45}
  .add{display:none;gap:8px;flex-wrap:wrap;background:#fff;border:1px dashed var(--line);border-radius:12px;padding:12px;margin-bottom:14px}.add.on{display:flex}.add input{flex:1;min-width:200px;width:auto}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;margin-bottom:10px;overflow:hidden}
  .row{display:flex;gap:14px;align-items:center;padding:14px 16px;cursor:pointer}
  .ph{flex:none;width:52px;height:52px}.ph img,.ph .ini{width:52px;height:52px;border-radius:50%;object-fit:cover;background:var(--soft);display:flex;align-items:center;justify-content:center;font-weight:700}
  .ph img.co{object-fit:contain;background:#fff;border:1px solid var(--line);padding:9px;box-sizing:border-box}
  .who{flex:1;min-width:0}.nm{font-weight:700;font-size:16px}.who a{color:var(--ink);text-decoration:none}.who a:hover{text-decoration:underline}
  .tt{color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sig{font-size:13px;margin-top:4px}.occ{display:inline-block;background:#fff1e9;color:#a8431a;border-radius:6px;padding:1px 7px;font-size:12px;font-weight:700;margin-right:6px}
  .tier{display:inline-block;background:var(--soft);border-radius:6px;padding:0 6px;font-size:12px;margin-left:4px}
  .pick{flex:none;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);max-width:230px}
  .pick img,.pick .mini{width:44px;height:44px;border-radius:8px;object-fit:cover;border:1px solid var(--line);flex:none}.pick img.cardthumb{width:66px;object-fit:contain;background:#13235C}
  .st{flex:none;font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px;background:var(--soft)}
  .st.sent{background:#e3fbef;color:var(--good)}.st.submitted,.st.ordering{background:#e8eefc;color:var(--blue)}.st.failed,.st.needs_buy,.st.needs_info{background:#ffe9e6;color:var(--bad)}.st.draft,.st.needs_approval{background:#fff6d6;color:var(--warn)}.st.asked{background:#f1e8ff;color:#6b21a8}
  .body{border-top:1px solid var(--line);padding:16px;background:#fffdf9}
  .why{background:var(--soft);border-radius:12px;padding:10px 12px;font-size:14px;margin-bottom:14px}.why a{color:var(--blue)}
  .seg{display:inline-flex;background:var(--soft);border-radius:12px;padding:4px;margin-bottom:14px}
  .seg button{border:0;background:none;padding:8px 16px;border-radius:9px;font-weight:600;font-size:14px;color:var(--muted);cursor:pointer}
  .seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.12)}.seg i{font-style:normal;color:var(--accent);font-size:11px;margin-left:4px}
  .lbl{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:14px 0 8px}.lbl em{font-style:normal;text-transform:none;letter-spacing:0;color:var(--accent);font-weight:600;margin-left:6px}
  .lay{display:grid;grid-template-columns:330px 1fr;gap:18px}@media(max-width:720px){.lay{grid-template-columns:1fr!important}.pick{display:none}}
  .front{width:330px;max-width:100%;height:255px;border-radius:10px;overflow:hidden;box-shadow:0 6px 18px rgba(19,35,92,.18);background:#13235C}
  .front img{width:100%;height:100%;object-fit:cover}.front iframe{border:0;width:528px;height:408px;transform:scale(.625);transform-origin:0 0;pointer-events:none}
  .alts{display:flex;gap:10px;flex-wrap:wrap}
  .alt{width:150px;border:2px solid var(--line);border-radius:12px;background:#fff;cursor:pointer;overflow:hidden;position:relative}
  .alt.on{border-color:var(--ink);box-shadow:0 0 0 2px var(--ink) inset}
  .alt .th{height:108px;overflow:hidden;background:#13235C}.alt .th img{width:100%;height:100%;object-fit:cover}.alt .th iframe{border:0;width:528px;height:408px;transform:scale(.284);transform-origin:0 0;pointer-events:none}
  .alt .tx{padding:6px 8px;font-size:12px}.alt .tx b{display:block;font-size:13px}
  .rec{position:absolute;top:6px;left:6px;background:var(--accent);color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px;z-index:1}
  .gifts{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
  .gt{border:2px solid var(--line);border-radius:14px;background:#fff;cursor:pointer;overflow:hidden;position:relative;display:flex;flex-direction:column}
  .gt.on{border-color:var(--ink);box-shadow:0 0 0 2px var(--ink) inset}
  .gt img{width:100%;aspect-ratio:4/3;object-fit:cover;background:var(--soft)}.gt .ni{aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;font-size:36px;background:var(--soft)}
  .gt .tx{padding:10px 12px;font-size:13px;flex:1;display:flex;flex-direction:column;gap:3px}.gt .tx b{font-size:14px;line-height:1.25}
  .hsum{margin:14px 0;font-size:15px}.htab{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:14px}.htab table{border-collapse:collapse;width:100%;font-size:14px}.htab th{text-align:left;font-size:12px;color:var(--muted);font-weight:600;padding:10px 12px;border-bottom:1px solid var(--line)}.htab td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}.htab tr:last-child td{border-bottom:0}.htab a{color:var(--ink);text-decoration:none}
  .share{flex:none;border:1.5px solid var(--accent);color:#c2410c;background:#fff4ec;border-radius:999px;padding:7px 14px;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap}.share:hover{background:#ffe6d5}.share.ok{border-color:var(--good);color:var(--good);background:#eefaf1}
  .gt .cps{display:flex;margin:6px -12px -10px;border-top:1px solid var(--line)}.gt .cp{flex:1;border:0;background:var(--soft);color:var(--blue);font-size:12px;padding:7px;cursor:pointer}.gt .cp+.cp{border-left:1px solid var(--line)}.gt.hl{box-shadow:0 0 0 4px #ffb38a}.gt .cp:hover{background:#eef1fb}
  .gcard{display:flex;gap:10px;align-items:stretch}.gcard img{width:74px;border-radius:8px;border:1px solid var(--line);align-self:flex-start}.gcard textarea{flex:1}
  .gt .wy{color:var(--ink);background:#fff7f2;border-radius:8px;padding:5px 8px;margin-top:4px}
  .gt .pr{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:6px;font-weight:700}.gt .pr a{font-weight:500;color:var(--blue);text-decoration:none}
  .over{position:absolute;top:8px;right:8px;background:#fff;color:var(--warn);font-size:11px;font-weight:700;border-radius:6px;padding:1px 6px;border:1px solid var(--line)}
  .more{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center}.more input{flex:1;min-width:220px;width:auto}
  .asked{background:#f6efff;color:#6b21a8;border-radius:10px;padding:8px 12px;font-size:13px;margin-top:10px}
  .foot{display:flex;gap:10px;align-items:center;margin-top:16px;flex-wrap:wrap}.hint{font-size:13px;color:var(--muted)}
  .msg{font-size:13px;margin-left:auto}.msg.err{color:var(--bad)}.msg.ok{color:var(--good)}
  .hist{font-size:12px;color:var(--muted);margin-top:10px}
  .empty{text-align:center;color:var(--muted);padding:40px 0}
  .sticky{position:fixed;left:0;right:0;bottom:0;background:rgba(19,35,92,.97);color:#fff;padding:12px 16px;display:none;justify-content:center;gap:14px;align-items:center;z-index:5}.sticky.on{display:flex}
  `;

  const post = (body) =>
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(Object.assign({ s: session }, body)),
    }).then((r) => r.json());
  const items = () => Object.values(board.people || {}).filter((p) => p.date);
  const tpl = (id) =>
    (board.templates || []).find((t) => String(t.id) === String(id));

  function front(t) {
    if (!t) return "";
    if (t.html)
      return '<iframe srcdoc="' + esc(t.html) + '" tabindex="-1"></iframe>';
    return url(t.thumb) ? '<img src="' + url(t.thumb) + '" alt="">' : "";
  }

  function statusPill(p) {
    const s = p.status || "new";
    const label =
      {
        new: "Ready to review",
        pending: "Adding…",
        draft: "Draft",
        asked: "Finding options…",
        submitted: "Submitted",
        ordering: "Ordering",
        sent: "Sent",
        skipped: "Skipped",
        failed: "Needs a fix",
        needs_buy: "Buy by hand",
        needs_info: "Needs info",
        needs_approval: "Waiting for approval",
      }[s] || s;
    return '<span class="st ' + esc(s) + '">' + label + "</span>";
  }

  function header(p) {
    const logo = p.domain
      ? "https://www.google.com/s2/favicons?sz=128&domain=" +
        encodeURIComponent(p.domain)
      : "";
    const sig = p.signal || {};
    let pick = "";
    if (p.choice === "gift" && p.gift)
      pick =
        (url(p.gift.image)
          ? '<img src="' + url(p.gift.image) + '" alt="">'
          : "") +
        "<span>" +
        esc(p.gift.name || "Gift") +
        "</span>";
    if (p.choice === "letter") {
      const t = tpl((p.letter || {}).design);
      pick =
        (t && t.thumb
          ? '<img class="cardthumb" src="' + url(t.thumb) + '" alt="">'
          : '<span class="mini" style="background:#13235C"></span>') +
        "<span>Letter · " +
        esc(t ? t.name : "card") +
        "</span>";
    }
    return (
      '<div class="row" data-toggle="' +
      esc(p.id) +
      '"><div class="ph">' +
      (url(p.photo)
        ? '<img src="' + url(p.photo) + '" alt="">'
        : logo
          ? '<img class="co" src="' + esc(logo) + '" alt="">'
          : '<div class="ini">' + initials(p.name) + "</div>") +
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
      esc(p.title) +
      (p.title && p.company ? " · " : "") +
      (url(p.account_url)
        ? '<a href="' +
          url(p.account_url) +
          '" target="_blank">' +
          esc(p.company) +
          "</a>"
        : esc(p.company)) +
      (p.tier ? '<span class="tier">' + esc(p.tier) + "</span>" : "") +
      (p.owner ? " · " + esc(p.owner) : "") +
      "</div>" +
      '<div class="sig">' +
      (sig.type ? '<span class="occ">' + esc(sig.type) + "</span>" : "") +
      esc(sig.line || p.ask || "") +
      "</div></div>" +
      '<div class="pick">' +
      pick +
      "</div>" +
      statusPill(p) +
      '<button class="share" data-share="1">🔗 Copy link</button>' +
      "</div>"
    );
  }
  const shareUrl = (p) =>
    board.shares && board.shares[p.id]
      ? API +
        "?p=gift&id=" +
        encodeURIComponent(p.id) +
        "&k=" +
        board.shares[p.id]
      : location.origin +
        location.pathname +
        "?p=gifting&tab=" +
        (p.tab || "prospect") +
        "&d=" +
        p.date +
        "&id=" +
        encodeURIComponent(p.id);

  function moreBox(p, kind, ph) {
    return (
      '<div class="more"><input class="f" data-f="ask" placeholder="' +
      esc(ph) +
      '"><button class="btn ghost" data-act="ask" data-kind="' +
      kind +
      '">Find similar</button>' +
      '<input class="f" data-f="link" placeholder="' +
      (kind === "gift"
        ? "Or paste a link to a gift"
        : "Or paste an image link of another card") +
      '"><button class="btn ghost" data-act="link" data-kind="' +
      kind +
      '">Use link</button></div>' +
      (p.status === "asked" && p.ask
        ? '<div class="asked">Looking for more options: "' +
          esc(p.ask) +
          '". They show up here within 10 minutes.</div>'
        : "")
    );
  }

  function letterView(p) {
    const L = p.letter || {},
      cur = String(L.design || "");
    const ids = [String(p.design || "")]
      .concat((p.letter_alts || []).map((a) => String(a.id)))
      .concat([cur])
      .filter((v, i, a) => v && a.indexOf(v) === i);
    const whyOf = (id) =>
      ((p.letter_alts || []).find((a) => String(a.id) === id) || {}).why ||
      (id === String(p.design) ? p.design_why || "" : "");
    const tile = (id, rec) => {
      const x = tpl(id);
      return x
        ? '<div class="alt' +
            (id === cur && !L.front_image_url ? " on" : "") +
            '" data-design="' +
            esc(id) +
            '">' +
            (rec ? '<span class="rec">Recommended</span>' : "") +
            '<div class="th">' +
            front(x) +
            '</div><div class="tx"><b>' +
            esc(x.name) +
            "</b>" +
            esc(whyOf(id)) +
            "</div></div>"
        : "";
    };
    const others = (board.templates || []).filter(
      (x) => ids.indexOf(String(x.id)) < 0,
    );
    return (
      '<div class="lay"><div><div class="front">' +
      (L.front_image_url
        ? '<img src="' + url(L.front_image_url) + '" alt="">'
        : front(tpl(cur))) +
      "</div>" +
      '<div class="lbl">Card</div><div class="alts">' +
      ids.map((id) => tile(id, id === String(p.design))).join("") +
      "</div>" +
      '<div class="lbl">Change card type</div><select class="f" data-ctype="1">' +
      (board.templates || [])
        .map(
          (x) =>
            '<option value="' +
            esc(String(x.id)) +
            '"' +
            (String(x.id) === cur && !L.front_image_url ? " selected" : "") +
            ">" +
            esc(x.name) +
            "</option>",
        )
        .join("") +
      "</select>" +
      (others.length && false
        ? '<button class="linkb" data-act="all">' +
          (open[p.id + ":all"]
            ? "Hide other templates"
            : "Other Craft templates (" + others.length + ")") +
          "</button>" +
          (open[p.id + ":all"]
            ? '<div class="alts">' +
              others.map((x) => tile(String(x.id), false)).join("") +
              "</div>"
            : "")
        : "") +
      '</div><div><div class="lbl" style="margin-top:0">Message <em>written for ' +
      esc(first(p)) +
      ", edit freely</em></div>" +
      '<textarea class="f" data-f="lmsg" style="min-height:210px">' +
      esc(L.message || p.message || "") +
      "</textarea>" +
      '<div class="lbl">Mail to</div><textarea class="f" data-f="address" style="min-height:56px" placeholder="Street, city, state ZIP">' +
      esc(p.address || "") +
      "</textarea>" +
      moreBox(
        p,
        "letter",
        'Something else? e.g. "more casual", "mention the new branch"',
      ) +
      "</div></div>"
    );
  }

  function giftView(p) {
    const sel = gkey(p.gift);
    const tiles = (p.gifts || [])
      .map(
        (o, i) =>
          '<div class="gt' +
          (gkey(o) === sel ? " on" : "") +
          '" data-gift="' +
          esc(gkey(o)) +
          '">' +
          (o.source === "link"
            ? '<span class="rec" style="background:var(--ink)">Pasted</span>'
            : i === 0
              ? '<span class="rec">Recommended</span>'
              : "") +
          ((o.price_cents || 0) > LIMIT
            ? '<span class="over">Tal approves</span>'
            : "") +
          (url(o.image)
            ? '<img src="' + url(o.image) + '" alt="" loading="lazy">'
            : '<div class="ni">🎁</div>') +
          '<div class="tx"><b>' +
          esc(o.name || domain(o.url) || "Gift") +
          '</b><span class="hint">' +
          esc(o.brand || domain(o.url)) +
          "</span>" +
          (o.why ? '<span class="wy">' + esc(o.why) + "</span>" : "") +
          '<div class="pr"><span>' +
          (money(o.price_cents) || "") +
          "</span>" +
          (url(o.link || o.url)
            ? '<a href="' +
              url(o.link || o.url) +
              '" target="_blank" onclick="event.stopPropagation()">' +
              (o.source === "link" ? "Open ↗" : "Shop ↗") +
              "</a>"
            : "") +
          "</div></div></div>",
      )
      .join("");
    return (
      '<div class="gifts">' +
      (tiles || '<div class="hint">No gift ideas yet. Ask below.</div>') +
      "</div>" +
      '<div class="lay" style="grid-template-columns:1fr 1fr;margin-top:4px"><div><div class="lbl">Gift note <em>written for ' +
      esc(first(p)) +
      ", edit freely</em></div>" +
      '<div class="gcard"><img src="' +
      GIFT_CARD +
      '" alt="Gift card"><textarea class="f" data-f="note">' +
      esc(p.note || "") +
      '</textarea></div><div class="hist">Every gift arrives with this card and your note.</div></div>' +
      '<div><div class="lbl">Their email (Goody sends the gift link here)</div><input class="f" data-f="email" value="' +
      esc(p.email || "") +
      '"><div class="hist">They add their own shipping address.</div></div></div>' +
      moreBox(
        p,
        "gift",
        'Something else? e.g. "something for golf", "under $30"',
      )
    );
  }

  function card(p) {
    if (!open[p.id])
      return (
        '<div class="card" data-id="' + esc(p.id) + '">' + header(p) + "</div>"
      );
    const locked =
      ["submitted", "needs_approval", "ordering", "sent", "needs_buy"].indexOf(
        p.status,
      ) >= 0;
    const c = p.choice || "",
      sig = p.signal || {};
    const over = c === "gift" && p.gift && (p.gift.price_cents || 0) > LIMIT,
      cust = c === "gift" && p.tab === "customer";
    const seg = [
      ["letter", "✉️ Letter"],
      ["gift", "🎁 Gift"],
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
          (p.rec === o[0] ? "<i>★ recommended</i>" : "") +
          "</button>",
      )
      .join("");
    return (
      '<div class="card" data-id="' +
      esc(p.id) +
      '">' +
      header(p) +
      '<div class="body">' +
      '<div class="why"><b>Why now:</b> ' +
      esc(sig.line || p.ask || "") +
      (url(sig.source_url)
        ? ' <a href="' + url(sig.source_url) + '" target="_blank">source ↗</a>'
        : "") +
      (p.about
        ? "<br><b>About " + esc(first(p)) + ":</b> " + esc(p.about)
        : "") +
      (p.status_note
        ? '<br><b style="color:var(--bad)">' + esc(p.status_note) + "</b>"
        : "") +
      "</div>" +
      "<div" +
      (locked ? ' style="pointer-events:none;opacity:.7"' : "") +
      '><div class="seg">' +
      seg +
      "</div>" +
      (c === "letter"
        ? letterView(p)
        : c === "gift"
          ? giftView(p)
          : '<div class="hint">Skipped. Nothing will be sent.</div>') +
      "</div>" +
      (locked
        ? '<div class="foot">' +
          (p.status === "submitted" || p.status === "needs_approval"
            ? '<button class="btn ghost" data-act="cancel">Cancel submit</button>'
            : "") +
          '<span class="hint">' +
          esc(
            p.status === "sent"
              ? "Sent " +
                  ago(p.sent_at) +
                  (p.order_id ? " · order " + p.order_id : "") +
                  " · logged in Lightfield"
              : p.status === "needs_approval"
                ? "Waiting for " +
                  (p.needs && p.needs.price ? "Tal" : "Alanna or Tal") +
                  " to approve in #gifts. Sent once they say yes."
                : p.status === "needs_buy"
                  ? "Not orderable automatically. Buy it from the link and add a Lightfield note."
                  : "Submitted by " +
                    who(p.submitted_by) +
                    " " +
                    ago(p.submitted_at) +
                    ". Sent within 10 minutes.",
          ) +
          "</span></div>"
        : '<div class="foot"><button class="btn ghost" data-act="save">Save</button><button class="btn go" data-act="submit"' +
          (c === "skip" || !c ? " disabled" : "") +
          ">Submit</button>" +
          '<span class="hint">' +
          (over || cust
            ? (over ? "Over $50" : "A gift for a customer") +
              ": after you submit, " +
              (over ? "Tal" : "Alanna or Tal") +
              " approves it in #gifts."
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
      "</div></div>"
    );
  }

  function draw() {
    const all = items().filter((p) => (p.tab || "prospect") === tab);
    const days = {};
    all.forEach((p) => (days[p.date] = days[p.date] || []).push(p));
    // always show the last 7 days (New York time), plus any older day that has people
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/New_York",
    });
    for (let i = 0; i < 7; i++) {
      const d = new Date(today + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() - i);
      const k = d.toISOString().slice(0, 10);
      days[k] = days[k] || [];
    }
    const dates = Object.keys(days).sort().reverse();
    if (!day || (day !== "all" && !(day in days)))
      day = dates.find((d) => days[d].length) || today;
    const st = (p) => p.status || "new";
    const list = all
      .filter((p) => day === "all" || p.date === day)
      .filter(
        (p) =>
          filter === "all" ||
          (filter === "todo"
            ? TODO.indexOf(st(p)) >= 0
            : filter === "submitted"
              ? ["submitted", "needs_approval", "ordering"].indexOf(st(p)) >= 0
              : st(p) === filter),
      )
      .sort(
        (a, b) =>
          String(b.date).localeCompare(String(a.date)) ||
          String(a.name).localeCompare(String(b.name)),
      );
    const tabCount = (t) =>
      items().filter(
        (p) =>
          (p.tab || "prospect") === t && TODO.indexOf(p.status || "new") >= 0,
      ).length;
    const sends = items().filter((p) => SENT.indexOf(p.status) >= 0);
    const tabsHtml =
      '<div class="tabs">' +
      [
        ["prospect", "Prospects", "GTM"],
        ["customer", "Customers", "Customer success"],
        ["history", "History", "Everything sent"],
      ]
        .map(
          (t) =>
            '<button class="tab' +
            (tab === t[0] ? " on" : "") +
            '" data-tab="' +
            t[0] +
            '">' +
            t[1] +
            "<small>" +
            t[2] +
            " · " +
            (t[0] === "history"
              ? sends.length + " sent"
              : tabCount(t[0]) + " to review") +
            "</small></button>",
        )
        .join("") +
      "</div>";
    if (tab === "history") {
      document.getElementById("g-root").innerHTML =
        tabsHtml + historyView(sends);
      document.getElementById("g-sticky").className = "sticky";
      setUrl();
      return;
    }
    document.getElementById("g-root").innerHTML =
      tabsHtml +
      '<div class="days">' +
      dates
        .map(
          (d) =>
            '<button class="day' +
            (day === d ? " on" : "") +
            '" data-day="' +
            d +
            '"><b>' +
            fmtDay(d) +
            "</b><span>" +
            days[d].length +
            " " +
            (days[d].length === 1 ? "person" : "people") +
            "</span></button>",
        )
        .join("") +
      '<button class="day' +
      (day === "all" ? " on" : "") +
      '" data-day="all"><b>All days</b><span>' +
      all.length +
      " total</span></button></div>" +
      '<div class="bar">' +
      [
        ["todo", "To review"],
        ["submitted", "Submitted"],
        ["sent", "Sent"],
        ["skipped", "Skipped"],
        ["all", "All"],
      ]
        .map(
          (f) =>
            '<button class="chip' +
            (filter === f[0] ? " on" : "") +
            '" data-filter="' +
            f[0] +
            '">' +
            f[1] +
            "</button>",
        )
        .join("") +
      '<span class="sp"></span><button class="btn ghost" data-act="showadd">+ Add a person</button></div>' +
      '<div class="add" id="g-add"><input class="f" id="g-addurl" placeholder="Lightfield contact link"><input class="f" id="g-addocc" placeholder="What happened? (birthday, referral, new role…)">' +
      '<button class="btn" data-act="add">Add</button><span class="msg" id="g-addmsg"></span></div>' +
      (list.map(card).join("") ||
        '<div class="empty">' +
          (day === "all"
            ? "Nothing to review."
            : "No one for " +
              fmtDay(day) +
              " yet. The agent fills each day with the newsletter, overnight.") +
          "</div>");
    const ready = items().filter(
      (p) => p.status === "draft" && p.choice && p.choice !== "skip" && true,
    );
    const s = document.getElementById("g-sticky");
    s.className = "sticky" + (ready.length ? " on" : "");
    s.innerHTML = ready.length
      ? "<span>" +
        ready.length +
        " saved draft" +
        (ready.length > 1 ? "s" : "") +
        ' ready</span><button class="btn go" data-act="submitall">Submit all</button>'
      : "";
    setUrl();
    if (hl) {
      const x = document.querySelector(
        '.gt[data-gift="' + hl.replace(/["\\]/g, "") + '"]',
      );
      if (x) {
        x.classList.add("hl");
        x.scrollIntoView({ block: "center" });
      }
      hl = "";
    }
  }

  function historyView(list) {
    const when = (p) => p.sent_at || p.submitted_at || p.date || "";
    list = list
      .slice()
      .sort((a, b) => String(when(b)).localeCompare(String(when(a))));
    const cost = (p) =>
      p.cost_cents ||
      (p.choice === "gift" && p.gift ? p.gift.price_cents : 0) ||
      0;
    const total = list.reduce((n, p) => n + cost(p), 0);
    const nL = list.filter((p) => p.choice === "letter").length;
    const what = (p) => {
      if (p.choice === "gift")
        return "🎁 " + esc((p.gift || {}).name || "Gift");
      const t = tpl((p.letter || {}).design);
      return "✉️ " + esc(t ? t.name : "Letter");
    };
    const rows = list
      .map(
        (p) =>
          "<tr><td>" +
          esc(fmtDay(String(when(p)).slice(0, 10))) +
          "</td>" +
          '<td><a href="?p=gifting&tab=' +
          (p.tab || "prospect") +
          "&d=" +
          p.date +
          "&id=" +
          encodeURIComponent(p.id) +
          '"><b>' +
          esc(p.name) +
          '</b></a><br><span class="hint">' +
          esc(p.title || "") +
          (p.company ? " · " + esc(p.company) : "") +
          "</span></td>" +
          "<td>" +
          (p.tab === "customer" ? "Customer" : "Prospect") +
          "</td>" +
          "<td>" +
          what(p) +
          '<br><span class="hint">' +
          esc((p.signal || {}).type || "") +
          "</span></td>" +
          "<td>" +
          (money(cost(p)) || "") +
          "</td>" +
          "<td>" +
          esc(String(p.submitted_by || "").split("@")[0]) +
          "</td>" +
          "<td>" +
          statusPill(p) +
          (p.order_id
            ? '<br><span class="hint">Order ' + esc(p.order_id) + "</span>"
            : "") +
          "</td>" +
          '<td><button class="share" data-share="1" data-sid="' +
          esc(p.id) +
          '">🔗 Copy link</button></td></tr>',
      )
      .join("");
    return (
      '<div class="hsum"><b>' +
      list.length +
      "</b> sent or on the way · <b>" +
      nL +
      (nL === 1 ? "</b> letter · <b>" : "</b> letters · <b>") +
      (list.length - nL) +
      (list.length - nL === 1 ? "</b> gift · <b>" : "</b> gifts · <b>") +
      (money(total) || "$0") +
      "</b> spent" +
      '<span class="hint"> · Each send is also a note on the contact in Lightfield.</span></div>' +
      (rows
        ? '<div class="htab"><table><tr><th>Sent</th><th>Person</th><th>Team</th><th>What</th><th>Cost</th><th>By</th><th>Status</th><th></th></tr>' +
          rows +
          "</table></div>"
        : '<div class="hint" style="padding:20px 0">Nothing sent yet.</div>')
    );
  }

  function readForm(el, p) {
    const v = (f) => {
      const x = el.querySelector('[data-f="' + f + '"]');
      return x ? x.value.trim() : null;
    };
    const patch = { choice: p.choice || "" };
    if (p.choice === "gift") {
      patch.gift = p.gift || null;
      if (v("note") != null) patch.note = v("note");
      if (v("email") != null) patch.email = v("email");
    }
    if (p.choice === "letter") {
      patch.letter = Object.assign({}, p.letter || {});
      if (v("lmsg") != null) patch.letter.message = v("lmsg");
      if (v("address") != null) patch.address = v("address");
    }
    return patch;
  }
  const cardEl = (id) =>
    document.querySelector(
      '.card[data-id="' + String(id).replace(/["\\]/g, "") + '"]',
    );
  function flash(el, t, bad) {
    const m = el && el.querySelector("[data-msg]");
    if (m) {
      m.textContent = t;
      m.className = "msg " + (bad ? "err" : "ok");
    }
  }

  async function save(id, extra) {
    const p = board.people[id],
      el = cardEl(id);
    flash(el, "Saving…");
    const r = await post({
      action: "gift_save",
      id: id,
      patch: Object.assign(readForm(el, p), extra || {}),
    }).catch(() => ({ ok: false, error: "Network error, try again" }));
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
    flash(cardEl(id), "Saved");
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

  function onClick(e) {
    const t = e.target;
    if (t.closest("a")) return;
    const el = t.closest(".card"),
      sidEl = t.closest("[data-sid]"),
      id = (el && el.dataset.id) || (sidEl && sidEl.dataset.sid),
      p = id && board.people[id];
    const d = (k) => {
      const x = t.closest("[data-" + k + "]");
      return x && x.dataset[k];
    };
    if (d("tab")) {
      tab = d("tab");
      day = null;
      draw();
      return;
    }
    if (d("day")) {
      day = d("day");
      draw();
      return;
    }
    if (d("filter")) {
      filter = d("filter");
      draw();
      return;
    }
    const a = d("act");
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
        tab: tab,
      }).then((r) => {
        if (!r.ok) {
          m.textContent = r.error;
          m.className = "msg err";
          return;
        }
        board.people[r.person.id] = r.person;
        day = r.person.date;
        filter = "todo";
        draw();
        m.textContent =
          "Added. The agent writes the letter and picks gifts within 10 minutes.";
        m.className = "msg ok";
      });
      return;
    }
    if (a === "submitall") {
      const ids = items()
        .filter((x) => x.status === "draft" && x.choice && x.choice !== "skip")
        .map((x) => x.id);
      if (confirm("Submit " + ids.length + " saved drafts?")) submit(ids);
      return;
    }
    if (!p) return;
    if (d("share")) {
      const b = t.closest("[data-share]"),
        u = shareUrl(p);
      (navigator.clipboard
        ? navigator.clipboard.writeText(u)
        : Promise.reject()
      )
        .then(() => {
          b.textContent = "✓ Link copied";
          b.classList.add("ok");
        })
        .catch(() => prompt("Link:", u));
      setTimeout(() => {
        b.textContent = "🔗 Copy link";
        b.classList.remove("ok");
      }, 2500);
      return;
    }
    if (t.closest("[data-toggle]")) {
      open[id] = !open[id];
      draw();
      return;
    }
    if (d("choice")) {
      Object.assign(p, readForm(el, p));
      p.choice = d("choice");
      draw();
      return;
    }
    if (d("design")) {
      Object.assign(p, readForm(el, p));
      p.letter = Object.assign({}, p.letter, {
        design: d("design"),
        front_image_url: "",
      });
      draw();
      return;
    }
    if (d("olink")) {
      const o = (p.gifts || []).find((x) => gkey(x) === d("olink")) || {},
        b = t.closest("[data-olink]"),
        u = offerUrl(p, o);
      (navigator.clipboard
        ? navigator.clipboard.writeText(u)
        : Promise.reject()
      )
        .then(() => {
          b.textContent = "Link copied";
        })
        .catch(() => {
          prompt("Link to this gift:", u);
        });
      setTimeout(() => {
        b.textContent = "🔗 Copy link";
      }, 2500);
      return;
    }
    if (d("copy")) {
      const o = (p.gifts || []).find((x) => gkey(x) === d("copy")) || {},
        sg = p.signal || {};
      const txt =
        "I'm picking a gift for " +
        p.name +
        ", " +
        (p.title || "") +
        " at " +
        (p.company || "") +
        ".\n" +
        "Why now: " +
        (sg.line || "") +
        (sg.source_url ? " (" + sg.source_url + ")" : "") +
        "\n" +
        "About them: " +
        (p.about || "") +
        "\n" +
        "Current idea: " +
        (o.name || "") +
        (o.brand ? " by " + o.brand : "") +
        ", " +
        (money(o.price_cents) || "") +
        ", " +
        (o.link || o.url || "") +
        ". Why: " +
        (o.why || "") +
        "\nPage: " +
        offerUrl(p, o) +
        "\n\n" +
        "Find 5 similar gifts that fit this person: easy to buy online, a nice extra they wouldn't buy themselves, under $50 with shipping, no gift cards or work gear. For each: name, price, link, and one line on why it fits them.";
      const b = t.closest("[data-copy]");
      (navigator.clipboard
        ? navigator.clipboard.writeText(txt)
        : Promise.reject()
      )
        .then(() => {
          b.textContent = "Copied. Paste into Claude";
        })
        .catch(() => {
          prompt("Copy this into Claude:", txt);
        });
      setTimeout(() => {
        b.textContent = "Copy for Claude";
      }, 2500);
      return;
    }
    if (d("gift")) {
      Object.assign(p, readForm(el, p));
      p.gift = (p.gifts || []).find((o) => gkey(o) === d("gift")) || p.gift;
      draw();
      return;
    }
    if (a === "all") {
      open[id + ":all"] = !open[id + ":all"];
      draw();
      return;
    }
    if (a === "ask") {
      const q = el.querySelector('[data-f="ask"]').value.trim();
      if (!q) {
        flash(el, "Say what you want", true);
        return;
      }
      const kind = d("kind");
      save(id).then(
        (ok) =>
          ok &&
          post({ action: "gift_ask", id: id, ask: q, kind: kind }).then((r) => {
            if (r.ok) {
              board.people[id] = r.person;
              draw();
            } else flash(cardEl(id), r.error, true);
          }),
      );
      return;
    }
    if (a === "link") {
      const u = el.querySelector('[data-f="link"]').value.trim();
      if (!/^https?:\/\//i.test(u)) {
        flash(el, "Paste a full link (https://…)", true);
        return;
      }
      if (d("kind") === "gift") {
        const opt = { source: "link", url: u };
        save(id, { add_option: opt, gift: opt });
      } else {
        Object.assign(p, readForm(el, p));
        p.letter = Object.assign({}, p.letter, { front_image_url: u });
        save(id);
      }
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
    if (a === "cancel")
      post({ action: "gift_cancel", id: id }).then((r) => {
        if (r.ok) {
          board.people[id] = r.person;
          draw();
        } else alert(r.error);
      });
  }

  function setUrl() {
    const u = new URL(location.href);
    u.searchParams.set("p", "gifting");
    u.searchParams.set("tab", tab);
    if (day && day !== "all") u.searchParams.set("d", day);
    else u.searchParams.delete("d");
    history.replaceState(null, "", u.pathname + u.search);
  }

  function start(r, s, barHtml, api) {
    API = api;
    session = s;
    board = r.board || { people: {} };
    approver = !!r.approver;
    tab =
      ["customer", "history"].indexOf(qs.get("tab")) >= 0
        ? qs.get("tab")
        : "prospect";
    day = qs.get("d");
    if (qs.get("id")) {
      open[qs.get("id")] = true;
      const pp = board.people[qs.get("id")],
        o =
          pp &&
          qs.get("g") &&
          (pp.gifts || []).find((x) => okey(x) === qs.get("g"));
      if (o) {
        pp.choice = "gift";
        pp.gift = o;
        hl = gkey(o);
        if (pp.date) day = pp.date;
        if (pp.tab) tab = pp.tab;
      }
      filter = "all";
    }
    document.title = "Letters and gifts · The Morning Craft";
    document.head.insertAdjacentHTML("beforeend", "<style>" + CSS + "</style>");
    document.body.innerHTML =
      barHtml +
      '<div class="g"><h1>🎁 Letters and gifts</h1><p class="sub">Every day the agent finds who should get something, picks the card or gift and writes the text. ' +
      'Check it, edit anything, submit. It is sent and logged in Lightfield. Anyone can submit. Gifts over $50 need Tal to approve, and gifts for customers need Alanna or Tal, in #gifts.</p><div id="g-root"></div></div><div class="sticky" id="g-sticky"></div>';
    document.body.addEventListener("click", onClick);
    document.body.addEventListener("change", (e) => {
      const el = e.target.closest(".card"),
        p = el && board.people[el.dataset.id];
      if (!p || !e.target.dataset.ctype) return;
      Object.assign(p, readForm(el, p));
      p.letter = Object.assign({}, p.letter, {
        design: e.target.value,
        front_image_url: "",
      });
      draw();
    });
    draw();
  }
  return { start };
})();
