/* Runs in the page's own JavaScript world so it can read the data Instagram's code holds for each message. */
(() => {
  if (window.__igJson6) return;
  window.__igJson6 = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const threadId = () => (location.pathname.match(/^\/direct\/t\/(\d+)/) || [])[1];
  const p2 = (n) => String(n).padStart(2, "0");
  const ART = '[role="article"][aria-roledescription="message"]';
  const fmtStamp = (ms) => { const d = new Date(ms); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}, ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };

  /* ---------- fallback: parse the grey date label if React data is missing ---------- */
  const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" "), DAYS = "sun mon tue wed thu fri sat".split(" ");
  function parseLabel(t, now = new Date()) {
    const s = t.trim(), tm = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/);
    let h = 0, mi = 0;
    if (tm) { h = +tm[1]; mi = +tm[2]; if (tm[3]) { const pm = /p/i.test(tm[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; } }
    const at = (d) => { d.setHours(h, mi, 0, 0); return d.getTime(); };
    if (/today/i.test(s)) return at(new Date(now));
    if (/yesterday/i.test(s)) { const d = new Date(now); d.setDate(d.getDate() - 1); return at(d); }
    const mm = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/i);
    if (mm) {
      const day = (s.match(/(?<![\d:])(\d{1,2})(?![\d:])/) || [])[1], year = (s.match(/\b(20\d{2})\b/) || [])[1];
      if (day) { const d = new Date(year ? +year : now.getFullYear(), MONTHS.indexOf(mm[1].toLowerCase()), +day); if (!year && d.getTime() > now.getTime() + 864e5) d.setFullYear(d.getFullYear() - 1); return at(d); }
    }
    const wd = s.match(/^(sun|mon|tue|wed|thu|fri|sat)/i);
    if (wd) { const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() - DAYS.indexOf(wd[1].toLowerCase()) + 7) % 7)); let ts = at(d); if (ts > now.getTime()) { d.setDate(d.getDate() - 7); ts = at(d); } return ts; }
    return 0;
  }
  const looksLikeTime = (s) => s.length < 48 && /(\d{1,2}:\d{2})|^(today|yesterday)/i.test(s);

  /* ---------- UI ---------- */
  let root, statusEl, meInput, themInput, embedBox;
  const setStatus = (t) => { if (statusEl) statusEl.textContent = t; };
  const store = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const CSS = `
  #igx-btn{display:flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;padding:0;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer}
  #igx-btn:hover{background:rgba(128,128,128,.18)}
  #igx-btn.igx-float{position:fixed;right:16px;bottom:90px;z-index:2147483646;background:#0095f6;color:#fff}
  #igx-pop{position:fixed;z-index:2147483647;width:280px;max-height:80vh;overflow:auto;box-sizing:border-box;border-radius:18px;background:#fff;color:#111;box-shadow:0 16px 48px rgba(0,0,0,.28);font:13px system-ui,sans-serif;text-align:left;animation:igx-in .16s ease-out}
  @keyframes igx-in{from{opacity:0;transform:translateY(-6px)}}
  #igx-pop .igx-head{padding:16px 18px;background:linear-gradient(120deg,#515bd4,#dd2a7b,#f58529);color:#fff;font-size:16px;font-weight:700}
  #igx-pop .igx-body{padding:14px 18px 16px}
  #igx-pop label{display:block;margin-bottom:10px;font-size:11px;font-weight:600;color:#666}
  #igx-pop input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:9px 12px;border:1px solid transparent;border-radius:10px;background:#f1f2f4;color:#111;font:13px system-ui,sans-serif;outline:none}
  #igx-pop .igx-title{margin:6px 0 8px;font-size:11px;font-weight:600;color:#888}
  #igx-pop input:focus{border-color:#0095f6;background:#fff}
  #igx-pop label.igx-check{display:flex;gap:8px;align-items:center;font-size:12px;font-weight:400}
  #igx-pop button{display:block;width:100%;margin-top:8px;padding:10px;border:0;border-radius:11px;background:#f1f2f4;color:#111;font:600 13px system-ui,sans-serif;cursor:pointer}
  #igx-pop button.igx-main{background:#0095f6;color:#fff}
  #igx-pop button:hover{filter:brightness(.94)}
  #igx-pop .igx-status{margin-top:10px;font-size:12px;color:#555;white-space:pre-wrap}
  #igx-pop .igx-tabs{display:flex;gap:4px;margin-bottom:14px;padding:4px;border-radius:12px;background:rgba(128,128,128,.14)}
  #igx-pop .igx-tabs button{margin:0;padding:7px;background:none;opacity:.65}
  #igx-pop .igx-tabs button.igx-on{background:#fff;color:#111;opacity:1;box-shadow:0 1px 4px rgba(0,0,0,.15)}
  #igx-pop .igx-field{margin-bottom:10px}
  #igx-pop .igx-field>.igx-title{margin:0 0 4px}
  #igx-pop button.igx-pick{display:flex;justify-content:space-between;margin:0;font-weight:400;text-align:left}
  #igx-pop .igx-pick::after{content:"▾";opacity:.5}
  #igx-pop .igx-panel{margin-top:6px;padding:6px;border:1px solid rgba(128,128,128,.25);border-radius:12px}
  #igx-pop button.igx-opt{margin:0;background:none;font-weight:400;text-align:left}
  #igx-pop button.igx-opt.igx-on{background:rgba(0,149,246,.14);color:#0095f6;font-weight:600}
  #igx-pop .igx-cal-head{display:flex;align-items:center;justify-content:space-between;font-weight:600}
  #igx-pop .igx-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-top:4px;text-align:center;font-size:12px}
  #igx-pop .igx-grid span{padding:5px 0;opacity:.5}
  #igx-pop .igx-panel .igx-cal-head button,#igx-pop .igx-grid button{width:auto;margin:0;padding:6px 0;min-width:24px;background:none;font-weight:400}
  #igx-pop .igx-grid button:hover{background:rgba(128,128,128,.2)}
  #igx-pop .igx-grid button.igx-on{background:#0095f6;color:#fff}
  #igx-pop button.igx-clear{background:none;color:#0095f6;padding:6px}
  @media (prefers-color-scheme:dark){#igx-pop .igx-tabs button{background:none}#igx-pop .igx-tabs button.igx-on{background:#48484d;color:#fff}#igx-pop{background:#1c1c1f;color:#f5f5f5}#igx-pop label,#igx-pop .igx-status{color:#aaa}#igx-pop input:not([type=checkbox]),#igx-pop button{color-scheme:dark;background:#2c2c30;color:#f5f5f5}#igx-pop input:focus{background:#2c2c30}}`;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  // native dropdown lists and calendars can't be styled, so these are our own
  function picker(label, text) {
    const box = el("div", "igx-field"), btn = el("button", "igx-pick", text), panel = el("div", "igx-panel");
    panel.hidden = true; box.append(el("div", "igx-title", label), btn, panel);
    btn.onclick = () => (panel.hidden = !panel.hidden);
    return { box, btn, panel };
  }
  function dropdown(label, choices, initial) {
    const p = picker(label, "");
    const api = { box: p.box, onchange() {} };
    const choose = (v) => {
      api.value = v; p.panel.hidden = true; p.panel.replaceChildren();
      choices.forEach(([k, t]) => {
        if (k === v) p.btn.textContent = t;
        const o = el("button", k === v ? "igx-opt igx-on" : "igx-opt", t); o.onclick = () => { choose(k); api.onchange(); }; p.panel.appendChild(o);
      });
    };
    choose(choices.some((c) => c[0] === initial) ? initial : choices[0][0]);
    return api;
  }
  function calendar(label, empty) {
    const p = picker(label, empty), api = { box: p.box, value: "" };
    let view = new Date();
    const pick = (v) => { api.value = v; p.btn.textContent = v ? new Date(v + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : empty; p.panel.hidden = true; draw(); };
    const move = (months) => { view = new Date(view.getFullYear(), view.getMonth() + months, 1); draw(); };
    function draw() {
      const y = view.getFullYear(), m = view.getMonth(), head = el("div", "igx-cal-head"), grid = el("div", "igx-grid");
      const nav = (t, n, name) => { const b = el("button", "", t); b.title = name; b.onclick = () => move(n); return b; };
      head.append(nav("«", -12, "Previous year"), nav("‹", -1, "Previous month"), el("span", "", view.toLocaleDateString(undefined, { month: "short", year: "numeric" })), nav("›", 1, "Next month"), nav("»", 12, "Next year"));
      ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].forEach((d) => grid.appendChild(el("span", "", d)));
      for (let i = 0; i < new Date(y, m, 1).getDay(); i++) grid.appendChild(el("span"));
      for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
        const v = `${y}-${p2(m + 1)}-${p2(d)}`, b = el("button", v === api.value ? "igx-on" : "", String(d));
        b.onclick = () => pick(v); grid.appendChild(b);
      }
      const clear = el("button", "igx-clear", "Clear"); clear.onclick = () => pick("");
      p.panel.replaceChildren(head, grid, clear);
    }
    draw();
    return api;
  }
  let openBtn = null, getOptions = null;
  function buildUI() {
    const style = el("style", "", CSS);
    root = el("div"); root.id = "igx-pop"; root.style.display = "none";
    const body = el("div", "igx-body");
    root.append(el("div", "igx-head", "Voxy"), body);
    const field = (label, ph) => {
      const l = el("label", "", label), i = el("input");
      i.placeholder = ph; l.appendChild(i); body.appendChild(l); return i;
    };
    meInput = field("Your name", "auto-detect"); meInput.value = store.get("igx-me");
    themInput = field("Their name", "auto-detect");
    const range = dropdown("Which messages", [["all", "Whole chat"], ["count", "Latest messages (number limit)"], ["dates", "Between two dates"]], store.get("igx-range"));
    body.appendChild(range.box);
    const count = field("How many", "200");
    count.type = "number"; count.min = 1; count.value = store.get("igx-count") || "200";
    const from = calendar("From", "Start of chat"), to = calendar("To", "Today");
    body.append(from.box, to.box);
    const show = () => { count.parentNode.style.display = range.value === "count" ? "" : "none"; from.box.style.display = to.box.style.display = range.value === "dates" ? "" : "none"; };
    range.onchange = show; show();
    body.appendChild(el("div", "igx-title", "Include"));
    const boxes = {};
    [["media", "Photos & videos"], ["share", "Reels & posts"], ["link", "Link messages"], ["system", "Chat notices (unsent, etc.)"]].forEach(([k, t]) => {
      const l = el("label", "igx-check"), c = el("input"); c.type = "checkbox"; c.checked = store.get("igx-inc-" + k) !== "0";
      l.append(c, t); body.appendChild(l); boxes[k] = c;
    });
    getOptions = () => {
      const o = { count: 0, from: 0, to: Infinity, include: {} };
      if (range.value === "count") { o.count = Math.floor(Number(count.value)); if (!(o.count >= 1)) throw new Error("Enter how many messages you want"); }
      if (range.value === "dates") {
        if (from.value) o.from = new Date(from.value + "T00:00:00").getTime();
        if (to.value) o.to = new Date(to.value + "T23:59:59.999").getTime();
        if (o.from > o.to) throw new Error("The From date is after the To date");
      }
      store.set("igx-range", range.value); store.set("igx-count", count.value);
      for (const k in boxes) { o.include[k] = boxes[k].checked; store.set("igx-inc-" + k, boxes[k].checked ? "1" : "0"); }
      return o;
    };
    const cl = el("label", "igx-check");
    embedBox = el("input"); embedBox.type = "checkbox"; embedBox.checked = store.get("igx-embed") !== "0";
    cl.append(embedBox, "Embed small previews (bigger file)");
    body.appendChild(cl);
    const action = (text, format, cls) => { const b = el("button", cls, text); b.onclick = () => runExport(format); body.appendChild(b); };
    action("Save as HTML page", "html", "igx-main");
    action("Save as JSON", "json", "");
    const picker = el("input"); picker.type = "file"; picker.accept = ".json,.html"; picker.style.display = "none";
    picker.onchange = () => { const f = picker.files[0]; picker.value = ""; if (f) runExport(null, f); };
    const update = el("button", "", "Update a saved file…"); update.onclick = () => picker.click();
    body.append(update, picker);
    statusEl = el("div", "igx-status"); body.appendChild(statusEl);
    // two tabs: move the settings controls into their own pane
    const tabs = el("div", "igx-tabs"), panes = [el("div"), el("div")];
    const settings = [meInput.parentNode, themInput.parentNode, ...body.querySelectorAll(":scope > .igx-title, .igx-check")];
    panes[1].append(...settings);
    panes[0].append(...[...body.children].filter((c) => c !== statusEl));
    const buttons = ["Export", "Settings"].map((name, i) => {
      const b = el("button", "", name); b.onclick = () => select(i); tabs.appendChild(b); return b;
    });
    const select = (n) => buttons.forEach((b, i) => { b.classList.toggle("igx-on", i === n); panes[i].style.display = i === n ? "" : "none"; });
    body.prepend(tabs, ...panes);
    select(0);
    document.head.appendChild(style);
    document.body.appendChild(root);

    openBtn = el("button"); openBtn.id = "igx-btn"; openBtn.title = "Export with Voxy"; openBtn.setAttribute("aria-label", "Export with Voxy");
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
    for (const [k, v] of Object.entries({ width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
    path.setAttribute("d", "M12 3v12m-5-5 5 5 5-5M4 21h16");
    svg.appendChild(path); openBtn.appendChild(svg);
    openBtn.onclick = () => {
      if (root.style.display !== "none") { root.style.display = "none"; return; }
      root.style.display = "block";
      const r = openBtn.getBoundingClientRect();
      const top = r.top < innerHeight / 2 ? r.bottom + 8 : Math.max(8, r.top - root.offsetHeight - 8);
      root.style.top = top + "px";
      root.style.left = Math.max(8, Math.min(r.right - 280, innerWidth - 288)) + "px";
      root.style.maxHeight = innerHeight - top - 8 + "px";
    };
  }
  // sit just before the call icons; float in the corner only if they can't be found
  function placeButton() {
    const icon = [...document.querySelectorAll('svg[aria-label="Audio call" i], svg[aria-label="Voice call" i], svg[aria-label="Video call" i]')].find((i) => i.getClientRects().length);
    if (!icon) {
      if (openBtn.parentNode !== document.body || !openBtn.classList.contains("igx-float")) { openBtn.classList.add("igx-float"); document.body.appendChild(openBtn); }
      return;
    }
    let item = icon.closest('[role="button"], button') || icon;
    while (item.parentElement && [...item.parentElement.children].filter((c) => c !== openBtn).length === 1) item = item.parentElement;
    if (openBtn.nextSibling !== item) { openBtn.classList.remove("igx-float"); item.parentElement.insertBefore(openBtn, item); }
  }
  let lastThread = null;
  setInterval(() => {
    if (!document.body) return;
    const t = threadId();
    if (t) {
      if (!root || !root.isConnected) { if (openBtn) openBtn.remove(); buildUI(); }
      placeButton();
      if (t !== lastThread) { lastThread = t; root.style.display = "none"; themInput.value = ""; setStatus(""); }
    } else if (root) { root.style.display = "none"; openBtn.remove(); lastThread = null; }
  }, 1000);

  const isScrollable = (el) => { const o = getComputedStyle(el).overflowY; return (o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight; };
  function domText(el) {   // text + emoji (Instagram draws emoji as <img alt="😀">)
    let s = "";
    (function w(n) {
      if (n.nodeType === 3) s += n.data;
      else if (n.nodeType === 1) { if (n.tagName === "IMG") s += n.alt || ""; else if (n.tagName === "BR") s += "\n"; else n.childNodes.forEach(w); }
    })(el);
    return s.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").trim();
  }
  const leaves = (root) => [...root.querySelectorAll('[dir="auto"]')].filter((e) => !e.querySelector('[dir="auto"]')).map(domText).filter(Boolean);
  const absUrl = (h) => {
    try {
      const u = new URL(h, location.origin);
      if (/(^|\.)l\.instagram\.com$/.test(u.hostname) && u.searchParams.get("u")) return u.searchParams.get("u");
      return u.href;
    } catch (e) { return ""; }
  };
  function findList() {
    const first = document.querySelector(ART);
    if (!first) return null;
    let scroller = first.parentElement;
    while (scroller && !isScrollable(scroller)) scroller = scroller.parentElement;
    if (!scroller) return null;
    let container = null;
    for (let a = first; a.parentElement && a !== scroller; a = a.parentElement) if (a.parentElement.children.length > 8) { container = a.parentElement; break; }
    if (!container) {
      const pl = first.closest('[data-pagelet="IGDMessagesList"]') || scroller;
      let best = 0;
      pl.querySelectorAll("div").forEach((d) => { if (d.children.length > best && d.querySelector(ART)) { best = d.children.length; container = d; } });
    }
    return container ? { scroller, container } : null;
  }
  function chatTitle(scroller) {
    const pane = scroller.closest('[role="main"]') || scroller.parentElement.parentElement;
    const top = scroller.getBoundingClientRect().top;
    const el = [...pane.querySelectorAll('[dir="auto"]')].filter((n) => !scroller.contains(n) && n.getBoundingClientRect().bottom <= top + 2 && domText(n))
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
    return el ? domText(el).split("\n")[0] : "";
  }

  /* ---------- Instagram's React / Relay data ---------- */
  const fiberOf = (el) => { const k = Object.keys(el).find((x) => x.startsWith("__reactFiber$")); return k ? el[k] : null; };
  const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const pkToCode = (pk) => { try { let n = BigInt(String(pk).split("_")[0]), s = ""; while (n > 0n) { s = ALPHA[Number(n % 64n)] + s; n /= 64n; } return s; } catch (e) { return ""; } };
  const CDN = /fbcdn|cdninstagram/;
  let relayEnv = null;

  function findEnv(art) {
    if (relayEnv) return;
    let f = fiberOf(art);
    for (let i = 0; f && i < 800; f = f.return, i++) {
      const p = f.memoizedProps;
      if (!p || typeof p !== "object") continue;
      const env = (p.environment && p.environment.getStore && p.environment) || (p.value && p.value.environment && p.value.environment.getStore && p.value.environment) || (p.value && typeof p.value.getStore === "function" && p.value);
      if (env) { relayEnv = env; return; }
    }
  }
  function reactInfo(art) {
    const info = {};
    let f = fiberOf(art);
    for (let i = 0; f && i < 60; f = f.return, i++) {
      const p = f.memoizedProps;
      if (!p || typeof p !== "object" || typeof f.type === "string") continue;
      if (info.outgoing === undefined && typeof p.outgoing === "boolean") info.outgoing = p.outgoing;
      if (!info.messageId && typeof p.messageId === "string") info.messageId = p.messageId;
      const cur = p.currentMessageRef, sl = p.slideMessageRef;
      if (!info.rec) { if (cur && cur.timestamp_ms) info.rec = cur; else if (sl && sl.timestamp_ms) info.rec = sl; }
      if (sl && !info.ctype) {
        const h = sl.__fragments && sl.__fragments.useGetIGDShouldHideMessageRowReasonOffMsys_SlideMessage;
        if (h && h.content_type) info.ctype = h.content_type;
      }
    }
    return info;
  }
  // walk the message's record in Relay's store (message -> content -> attachment ...) and list its plain fields
  const SKIPREL = /(^|_)(thread|viewer|next|previous|prev|replied|reply|reactions?)(_|$)|fragment|parent/i;
  function relayScan(rec) {
    const out = { content: [], sender: [], types: [] };
    if (!relayEnv || !rec || !rec.__id) return out;
    let src; try { src = relayEnv.getStore().getSource(); } catch (e) { return out; }
    const seen = new Set(), q = [{ id: rec.__id, d: 0, path: "", b: "content" }];
    while (q.length && seen.size < 300) {
      const { id, d, path, b } = q.shift();
      if (seen.has(id)) continue; seen.add(id);
      let r; try { r = src.get(id); } catch (e) { continue; }
      if (!r) continue;
      if (r.__typename && !out.types.includes(r.__typename)) out.types.push(r.__typename);
      for (const k of Object.keys(r)) {
        if (k === "__id" || k === "__typename") continue;
        const v = r[k], pth = path ? path + "." + k : k, nb = b === "content" && /sender|user/i.test(k) ? "sender" : b;
        if (v && typeof v === "object") {
          if (v.__ref) { if (!SKIPREL.test(k) && d < 7) q.push({ id: v.__ref, d: d + 1, path: pth, b: nb }); }
          else if (Array.isArray(v.__refs)) { if (!SKIPREL.test(k) && d < 7) v.__refs.forEach((x) => x && q.push({ id: x, d: d + 1, path: pth + "[]", b: nb })); }
          else if (Array.isArray(v)) v.forEach((x) => { if (x === null || typeof x !== "object") out[b].push({ path: pth, key: k, value: x }); });
        } else out[b].push({ path: pth, key: k, value: v });
      }
    }
    return out;
  }
  // every id-like value stored under a "reply" field of this message; the one matching another message is the target
  function replyRefs(rec) {
    const found = [];
    let src; try { src = relayEnv.getStore().getSource(); } catch (e) { return found; }
    const seen = new Set(), q = [{ id: rec && rec.__id, d: 0, inReply: false }];
    while (q.length && seen.size < 150) {
      const { id, d, inReply } = q.shift();
      if (!id || seen.has(id)) continue; seen.add(id);
      let r; try { r = src.get(id); } catch (e) { continue; }
      if (!r) continue;
      for (const [k, v] of Object.entries(r)) {
        const rep = inReply || /repl(y|ied)|quoted/i.test(k);
        if (rep && typeof v === "string") found.push(v);
        if (!v || typeof v !== "object" || d >= 4 || /thread|viewer|next|prev|reaction/i.test(k)) continue;
        (v.__ref ? [v.__ref] : v.__refs || []).forEach((x) => { if (rep) found.push(x); q.push({ id: x, d: d + 1, inReply: rep }); });
      }
    }
    return found;
  }
  const str = (x) => typeof x.value === "string";
  function shareUrlFrom(vals, kind) {
    for (const x of vals) if (str(x)) { const m = x.value.match(/instagram\.com\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/); if (m) return `https://www.instagram.com/${m[1] === "p" ? "p" : "reel"}/${m[2]}/`; }
    const code = vals.find((x) => str(x) && /^(shortcode|code)$/i.test(x.key) && /^[A-Za-z0-9_-]{6,15}$/.test(x.value));
    if (code) return `https://www.instagram.com/${kind === "post" ? "p" : "reel"}/${code.value}/`;
    const pk = vals.find((x) => /^(media_?id|media_?pk|pk)$/i.test(x.key) && /^\d{15,20}(_\d+)?$/.test(String(x.value)));
    return pk ? `https://www.instagram.com/${kind === "post" ? "p" : "reel"}/${pkToCode(pk.value)}/` : "";
  }

  /* ---------- one rendered block -> one message ---------- */
  /* ---------- people (names, ids, avatars) ---------- */
  const people = { me: {}, them: {} };
  const setPerson = (who, o) => { const p = people[who]; Object.keys(o).forEach((k) => { if (o[k] && !p[k]) p[k] = o[k]; }); };
  function grabSender(isMe, sc, blk, fbid) {
    const av = sc.sender.find((x) => str(x) && /profile_pic/i.test(x.key) && /^https?:/.test(x.value));
    const un = sc.sender.find((x) => str(x) && x.key === "username");
    const fn = sc.sender.find((x) => str(x) && /^(full_name|name)$/.test(x.key));
    setPerson(isMe ? "me" : "them", { fbid, avatar_url: av && av.value, username: un && un.value, full_name: fn && fn.value });
    if (!isMe) { const img = blk.querySelector('a[role="link"][aria-label] img'); if (img && img.src) setPerson("them", { avatar_url: img.src }); }
  }

  /* ---------- one rendered block -> one message ---------- */
  function parseBlock(blk) {
    const art = blk.querySelector(ART);
    const outside = [...blk.querySelectorAll('[dir="auto"]')].filter((e) => (!art || !art.contains(e)) && !e.querySelector('[dir="auto"]'));
    const labelEl = outside.find((e) => looksLikeTime(domText(e)) || /replied to/i.test(domText(e)));
    const labels = outside.map(domText).filter((t) => looksLikeTime(t) || /replied to/i.test(t));
    const timeLabel = labels.find(looksLikeTime) || "", replyLabel = labels.find((l) => /replied to/i.test(l)) || "";
    if (!art) {   // system notice, e.g. "You unsent a message"
      const t = domText(blk);
      if (!t || looksLikeTime(t)) return null;
      let p = blk.previousElementSibling; while (p && !p.querySelector(ART)) p = p.previousElementSibling;
      const pi = p ? reactInfo(p.querySelector(ART)) : null;
      return { type: "system", text: t, timeLabel, afterId: pi ? pi.messageId || (pi.rec && pi.rec.id) || "" : "" };
    }
    findEnv(art);
    const rx = reactInfo(art), sc = relayScan(rx.rec);
    const rect = (e) => e.getBoundingClientRect();
    const profile = art.querySelector('a[role="link"][href^="/"]');
    const big = [...art.querySelectorAll("img")].filter((i) => rect(i).width >= 100);
    const clip = [...art.querySelectorAll("svg")].some((s) => /clip|reel/i.test(s.getAttribute("aria-label") || ""));
    const m = { id: rx.messageId || (rx.rec && rx.rec.id) || "", timeLabel, rx, type: "text", text: "", media: [] };
    const isMe = rx.outgoing !== undefined ? rx.outgoing : (() => { const b = art.getBoundingClientRect(), s = (art.closest("[role=main]") || document.body).getBoundingClientRect(); return (s.right - b.right) < (b.left - s.left); })();
    m.isMe = isMe;
    grabSender(isMe, sc, blk, rx.rec && rx.rec.sender_fbid ? String(rx.rec.sender_fbid) : "");

    if (art.querySelector("audio")) { m.type = "voice"; m.text = "[voice message]"; }
    else if (clip || (big.length && profile)) {
      m.type = clip ? "reel" : "post";
      const btn = art.querySelector('[role="button"]') || art;
      const thumb = [...btn.querySelectorAll("img")].filter((i) => rect(i).width >= 100).sort((a, b) => rect(b).width * rect(b).height - rect(a).width * rect(a).height)[0];
      const capEl = [...btn.querySelectorAll('span[dir="auto"]')].find((s) => !s.closest("a"));
      const creator = profile ? domText(profile) : "";
      const share = { kind: m.type, creator, creator_url: profile ? absUrl(profile.getAttribute("href")) : "", caption: capEl ? domText(capEl) : "", thumbnail: thumb ? thumb.src : "" };
      share.url = shareUrlFrom(sc.content, m.type);
      m.share = share;
      m.text = `${m.type === "reel" ? "Reel" : "Post"} by ${creator || "unknown"}` + (share.caption ? `: ${share.caption}` : "") + (share.url ? `\n${share.url}` : "");
    } else if (big.length && !art.querySelector("a[href]")) {
      m.type = "image";
      m.media = big.map((i) => ({ type: "image", url: i.src }));
      m.text = `[${m.media.map(() => "image").join(", ")}]`;
    } else if (art.querySelector("video")) { m.type = "video"; m.text = "[video]"; }
    else {
      const ls = leaves(art), a = art.querySelector("a[href]");
      if (a || ls.length > 1) {   // a link, possibly with a preview card
        const url = a ? absUrl(a.getAttribute("href")) : "";
        const img = big.sort((x, y) => rect(y).width - rect(x).width)[0];
        const cv = sc.content.filter(str);
        const pick = (re, cdn) => { const x = cv.find((y) => re.test(y.key) && (cdn ? CDN.test(y.value) : /^https?:/.test(y.value) && !CDN.test(y.value))); return x ? x.value : ""; };
        m.type = "link";
        m.text = ls[0] || url;
        m.link = { url: url || pick(/url|link|target/i, false), title: ls[1] || "", description: ls.slice(2).join("\n"), image: img ? img.src : pick(/preview|thumb|image|photo/i, true) };
      } else if (ls.length) m.text = ls[0];
      else { const t = domText(art); if (t) m.text = t; else { m.type = "other"; m.text = "[unsupported message]"; } }
    }
    if (replyLabel) {
      const quote = outside.filter((e) => e !== labelEl && !labels.includes(domText(e))).map(domText).filter(Boolean).join("\n");
      m.reply = { label: replyLabel, quoted: quote };
      m.replyRefs = replyRefs(rx.rec);
    }
    return m;
  }

  /* ---------- read the whole chat ---------- */
  // true when the oldest message loaded so far is already before the From date
  function reachedDate(container, from) {
    for (const blk of [...container.children].slice(0, 8)) {
      if (!blk.querySelector(ART)) continue;
      try { const m = parseBlock(blk), t = Number(m && m.rx && m.rx.rec && m.rx.rec.timestamp_ms); if (t) return t < from; } catch (e) {}
    }
    return false;
  }
  async function readChat(opts) {
    const list = findList();
    if (!list) throw new Error("Open a chat and wait for the messages to appear");
    let { scroller, container } = list;
    const done = new Map(), parsed = new WeakSet(), vh = () => scroller.clientHeight;
    let seq = 0;
    const toTop = () => { scroller.scrollTop = -1e9; };   // also works if the list is laid out bottom-up
    const keyOf = (m) => m.id ? "id:" + m.id : `sys:${m.afterId || ""}|${m.text}`;   // messages are keyed by their own id, never by position
    const readVisible = () => {
      const b = scroller.getBoundingClientRect();
      [...container.children].forEach((blk) => {
        if (parsed.has(blk)) return;
        const r = blk.getBoundingClientRect();
        if (r.height === 0 || r.bottom < b.top - vh() || r.top > b.bottom + vh()) return;
        if (!blk.querySelector(ART) && !blk.textContent.trim()) return;   // empty placeholder
        try {
          const m = parseBlock(blk);
          if (m) { parsed.add(blk); const k = keyOf(m); if (!done.has(k)) { m.seq = seq++; done.set(k, m); } }
        } catch (e) { console.warn("[Voxy] block", e); }
      });
    };
    for (let pass = 0; pass < 6; pass++) {
      // 1) scroll to the top until no older messages get added (about 25 quiet seconds)
      let last = "", quiet = 0, guard = 0;
      while (quiet < 12 && guard++ < 5000) {
        ({ scroller, container } = findList() || { scroller, container });   // Instagram may replace the list
        // already being at the top triggers nothing, so step away and come back
        if (quiet) { scroller.scrollTop += vh() * 1.5; await sleep(300); }
        toTop();
        await sleep(1700);
        setStatus(`Loading older messages... (${container.children.length})${quiet > 2 ? `\nWaiting for more: ${quiet}/12` : ""}`);
        // some blocks aren't messages or get filtered out, so load extra
        if (opts.count && container.children.length >= opts.count * 2 + 20 && Object.values(opts.include).every(Boolean)) break;
        if (opts.from && reachedDate(container, opts.from)) break;
        const now = `${container.children.length}|${scroller.scrollHeight}|${(container.textContent || "").slice(0, 200)}`;
        const spinning = scroller.querySelector('[role="progressbar"]');
        if (now === last && !spinning) quiet++; else { quiet = spinning ? Math.min(quiet + 0.25, 11) : 0; last = now; }
      }
      const startLen = container.children.length;
      // 2) walk down; Instagram only draws the blocks on screen
      toTop(); await sleep(600);
      for (let step = 0; step < 5000; step++) {
        readVisible();
        setStatus(`Reading chat... ${done.size} messages (list has ${container.children.length})`);
        const before = scroller.scrollTop;
        scroller.scrollTop = before + vh() * 0.7;
        await sleep(350);
        if (Math.abs(scroller.scrollTop - before) < 2) break;
      }
      readVisible();
      if (container.children.length === startLen) break;   // nothing new was loaded meanwhile
    }
    // 3) go back for anything that was not drawn in time
    for (let round = 0; round < 2; round++) {
      for (const blk of [...container.children]) {
        if (parsed.has(blk) || (!blk.querySelector(ART) && !blk.textContent.trim() && round === 0 && blk.getBoundingClientRect().height < 20)) continue;
        blk.scrollIntoView({ block: "center" });
        await sleep(450);
        readVisible();
      }
    }
    scroller.scrollTop = 1e9;
    return { items: [...done.values()], title: chatTitle(scroller), total: container.children.length };
  }

  /* ---------- small embedded previews ---------- */
  const cache = new Map();
  function toData(url, maxW) {
    if (!url || /^data:/.test(url)) return Promise.resolve(url || "");
    const key = url + "|" + maxW;
    if (cache.has(key)) return cache.get(key);
    const p = (async () => {
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
        const res = await fetch(url, { signal: ctl.signal, credentials: "omit" });
        clearTimeout(t);
        if (!res.ok) return "";
        const bmp = await createImageBitmap(await res.blob());
        const s = Math.min(1, maxW / bmp.width), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        if (bmp.close) bmp.close();
        return c.toDataURL("image/jpeg", 0.72);
      } catch (e) { return ""; }
    })();
    cache.set(key, p);
    return p;
  }
  async function embedAll(jobs) {   // jobs: [{url, max, set(dataUri)}]
    let i = 0, ok = 0, n = 0;
    const worker = async () => {
      while (i < jobs.length) {
        const j = jobs[i++], d = await toData(j.url, j.max);
        n++; if (d) { j.set(d); ok++; }
        if (n % 5 === 0 || n === jobs.length) setStatus(`Embedding previews... ${n}/${jobs.length}`);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    return { ok, failed: jobs.length - ok };
  }

  /* ---------- remove doubled messages ---------- */
  // What the message contains. Image addresses change after "?", so only the path is compared.
  const coreOf = (m) => (m.share && m.share.url) || (m.media && m.media.length ? m.media.map((x) => x.url.split("?")[0]).join() : m.text);
  function dedupe(items) {
    const whoWhat = (m) => `${m.isMe}|${coreOf(m)}`;
    const exact = (m) => Number(m.rx && m.rx.rec && m.rx.rec.timestamp_ms) || 0;
    const real = items.filter((m) => m.type !== "system" && (m.id || exact(m)));
    const seen = new Set();
    return items.filter((m) => {
      if (m.type === "system") return !!m.afterId || !items.some((o) => o.type === "system" && o.afterId && o.text === m.text);
      // a copy read before Instagram's data was ready (no id, no exact time)
      if (!m.id && !exact(m)) return !real.some((o) => whoWhat(o) === whoWhat(m) && (!m.ts || Math.abs(o.ts - m.ts) < 60000));
      // same sender, same millisecond, same content = same message under another id
      if (!exact(m)) return true;
      const k = `${whoWhat(m)}|${exact(m)}`;
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
  }

  /* ---------- build the JSON ---------- */
  async function buildJson(items, meName, themName, embed, opts) {
    const idTs = new Map();
    items.forEach((m) => { const rec = m.rx && m.rx.rec; if (rec && m.id) idTs.set(m.id, Number(rec.timestamp_ms) || 0); });
    let carry = 0;
    items.forEach((m) => {   // exact time first, then the grey label, then "just after the previous message"
      const rec = m.rx && m.rx.rec;
      m.ts = rec ? Number(rec.timestamp_ms) || 0 : 0;
      if (!m.ts && m.afterId && idTs.get(m.afterId)) m.ts = idTs.get(m.afterId) + 1;
      if (!m.ts && m.timeLabel) m.ts = parseLabel(m.timeLabel);
    });
    items.sort((a, b) => (a.ts || Infinity) - (b.ts || Infinity) || a.seq - b.seq);
    const unique = dedupe(items);
    const byAlias = new Map();
    unique.forEach((m) => { const r = (m.rx && m.rx.rec) || {}; [m.id, r.id, r.message_id, r.__id].forEach((a) => a && m.id && byAlias.set(String(a), m)); });
    unique.forEach((m) => { if (m.ts) carry = m.ts; m.when = m.ts || carry; });
    const inc = opts.include;
    let chosen = unique.filter((m) => {
      if (m.type === "system" ? !inc.system : (m.media && m.media.length && !inc.media) || (m.share && !inc.share) || (m.link && !inc.link)) return false;
      return (!opts.from || m.when >= opts.from) && (opts.to === Infinity || (m.when && m.when <= opts.to));
    });
    if (opts.count) chosen = chosen.slice(-opts.count);
    const messages = chosen.map((m) => {
      const rec = m.rx && m.rx.rec, fbid = rec && rec.sender_fbid ? String(rec.sender_fbid) : "";
      const isMe = !!m.isMe;
      const out = { id: m.id || "", timestamp: m.ts ? fmtStamp(m.ts) : "", timestamp_ms: m.when || 0,
        sender: m.type === "system" ? "System" : isMe ? meName : themName, sender_fbid: fbid, is_me: isMe, type: m.type, text: m.text, reactions: [] };
      if (m.media && m.media.length) out.media = m.media;
      if (m.share) out.share = m.share;
      if (m.link) out.link = m.link;
      if (m.reply) {
        const to = (m.replyRefs || []).map((a) => byAlias.get(a)).find((o) => o && o !== m && o.ts <= m.ts);
        out.reply_to = to ? { ...m.reply, id: to.id } : m.reply;
      }
      if (m.rx && m.rx.ctype) out.content_type = m.rx.ctype;
      return out;
    });
    const mk = (who, name) => { const p = people[who]; return { name, fbid: p.fbid || "", username: p.username || "", profile_url: p.username ? `https://www.instagram.com/${p.username}/` : "", avatar_url: p.avatar_url || "" }; };
    const participant_info = [mk("me", meName), mk("them", themName)];
    let embedNote = "";
    if (embed) {
      const jobs = [];
      participant_info.forEach((p) => p.avatar_url && jobs.push({ url: p.avatar_url, max: 96, set: (d) => (p.avatar_data = d) }));
      messages.forEach((m) => {
        if (m.share && m.share.thumbnail) jobs.push({ url: m.share.thumbnail, max: 320, set: (d) => (m.share.thumbnail_data = d) });
        if (m.link && m.link.image) jobs.push({ url: m.link.image, max: 320, set: (d) => (m.link.image_data = d) });
        (m.media || []).forEach((x) => jobs.push({ url: x.url, max: 360, set: (d) => (x.preview_data = d) }));
      });
      const r = await embedAll(jobs);
      embedNote = r.failed ? `\n${r.failed} of ${jobs.length} previews could not be embedded (links kept).` : "";
    }
    if (items.length > unique.length) embedNote += `\n${items.length - unique.length} doubled messages removed.`;
    return { data: { exported: new Date().toISOString(), participants: [meName, themName], participant_info, message_count: messages.length, messages }, embedNote };
  }
  function download(name, content, type = "application/json") {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const navUsername = () => {   // your own username, from the sidebar profile picture
    const img = [...document.querySelectorAll('nav img[alt], [role="navigation"] img[alt]')].find((i) => /profile picture/i.test(i.alt) && i.closest("a[href]") && /^\/[^/]+\/?$/.test(i.closest("a").getAttribute("href")));
    return img ? img.closest("a").getAttribute("href").replace(/\//g, "") : "";
  };

  // the viewer page with this chat written into it, so it opens with a double-click
  function toHtml(data) {
    const tpl = window.__igViewerTemplate, end = tpl.lastIndexOf("</body>");
    const json = JSON.stringify(data).replace(/</g, "\\u003c"); // so a message can't close the script tag
    return `${tpl.slice(0, end)}<script>load(${json})<\/script>\n${tpl.slice(end)}`;
  }

  /* ---------- update an earlier export ---------- */
  async function readOld(file) {
    const text = await file.text();
    const html = /^\s*</.test(text);
    let data;
    try {
      // an HTML export keeps its data in the last <script>load(...)</script>
      const start = text.lastIndexOf("<script>load(");
      data = JSON.parse(html ? text.slice(start + 13, text.indexOf(")</" + "script>", start)) : text);
    } catch (e) { throw new Error("That file isn't a Voxy export"); }
    if (!data || !Array.isArray(data.messages) || !data.messages.length) throw new Error("That file has no messages");
    return { data, format: html ? "html" : "json", name: file.name };
  }
  // keep everything in the old file and add only what it doesn't have
  function merge(old, fresh, include) {
    const key = (m) => `${!!m.is_me}|${m.timestamp_ms}|${m.text}`;
    const ids = new Set(old.messages.map((m) => m.id).filter(Boolean)), keys = new Set(old.messages.map(key));
    const known = (m) => (m.id && ids.has(m.id)) || keys.has(key(m)) ||
      (!m.id && old.messages.some((o) => !!o.is_me === !!m.is_me && o.text === m.text && Math.abs(o.timestamp_ms - m.timestamp_ms) < 60000));
    if (!fresh.messages.some(known)) throw new Error("Nothing matches the old file. Is this the same chat?");
    const wanted = (m) => !(m.type === "system" ? !include.system : (m.media && !include.media) || (m.share && !include.share) || (m.link && !include.link));
    // use the names already in the file
    const names = {};
    old.messages.forEach((m) => (names[m.is_me ? "me" : "them"] ||= new Set()).add(m.sender));
    const added = fresh.messages.filter((m) => !known(m) && wanted(m)).map((m) => {
      const n = names[m.is_me ? "me" : "them"];
      return n && n.size === 1 ? { ...m, sender: [...n][0] } : m;
    });
    const messages = [...old.messages, ...added].sort((a, b) => a.timestamp_ms - b.timestamp_ms);
    const info = old.participant_info || fresh.participant_info;
    return { data: { ...old, exported: fresh.exported, participant_info: info, message_count: messages.length, messages }, added: added.length };
  }

  let busy = false;
  async function runExport(format, file) {
    if (busy) return;
    busy = true;
    try {
      let opts = getOptions(), old = null;
      const include = opts.include;
      if (file) {
        old = await readOld(file);
        format = old.format;
        // go back to the 20th newest saved message, so there is an overlap to match on
        const times = old.data.messages.map((m) => m.timestamp_ms).filter(Boolean).sort((a, b) => b - a);
        if (!times.length) throw new Error("That file has no message times, so it can't be updated");
        opts = { count: 0, from: times[Math.min(19, times.length - 1)] - 60000, to: Infinity, include: { media: true, share: true, link: true, system: true } };
      }
      setStatus("Starting...");
      people.me = {}; people.them = {};
      const { items, title, total } = await readChat(opts);
      const meName = meInput.value.trim() || people.me.username || navUsername() || "Me";
      const themName = themInput.value.trim() || title || people.them.full_name || "Chat";
      if (!people.me.avatar_url) { const u = navUsername(); const im = u && document.querySelector(`nav a[href="/${u}/"] img`); if (im) setPerson("me", { avatar_url: im.src, username: u }); }
      store.set("igx-me", meInput.value.trim()); store.set("igx-embed", embedBox.checked ? "1" : "0");
      let { data, embedNote } = await buildJson(items, meName, themName, embedBox.checked, opts);
      if (!data.messages.length) throw new Error("No messages match your settings");
      let added = 0;
      if (old) ({ data, added } = merge(old.data, data, include));
      if (old && !added) { setStatus("Already up to date. No new file saved."); return; }
      const noUrl = data.messages.filter((m) => m.share && !m.share.url).length;
      const d = new Date();
      const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}-${p2(d.getMinutes())}`;
      const base = `voxy-${themName.replace(/[^\w-]+/g, "_")}.${stamp}`;
      if (old) download(old.name, format === "html" ? toHtml(data) : JSON.stringify(data, null, 2), format === "html" ? "text/html" : "application/json");
      else if (format === "html") download(`${base}.html`, toHtml(data), "text/html");
      else download(`${base}.json`, JSON.stringify(data, null, 2));
      setStatus(old ? `Updated: ${added} new messages added, ${data.message_count} in total.` + embedNote : `Done: ${data.message_count} messages saved.${data.messages[0].timestamp ? `\nOldest: ${data.messages[0].timestamp}` : ""}` + (noUrl ? `\n${noUrl} reels/posts have no direct link (creator link saved instead).` : "") + embedNote);
    } catch (e) {
      console.error("[Voxy]", e);
      setStatus("Error: " + e.message);
    } finally { busy = false; }
  }
})();
