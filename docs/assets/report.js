// Presentation controller for the Claude Code 2.1.358 egress & binary privacy report.
// Keeps all bilingual copy, wire captures, tables, and audit ledger entries in external JSON files.
;(() => {
  const STORAGE_KEY = "pcc_audit_lang"
  const REPORT_DATA_URL = "./data/audit-2.1.358.json"
  const LEDGER_DATA_URL = "./records/2026-12-28-aot-privacy-audit-ledger-2.1.358.json"

  /**
   * Resolve initial UI language in priority order:
   * 1. Explicit URL parameter (`?lang=zh` or `?lang=en`)
   * 2. Explicit user toggle persisted in `localStorage`
   * 3. Browser preferred language list (`navigator.languages` / `navigator.language`),
   *    which is the exact ordered preference list sent in the HTTP `Accept-Language` header.
   * 4. Fallback `"en"`.
   */
  function resolvePreferredLanguage(opts = {}) {
    const search = typeof opts.search === "string" ? opts.search : window.location.search
    const params = new URLSearchParams(search)
    const queryLang = (params.get("lang") || "").trim().toLowerCase()
    if (queryLang === "zh" || queryLang.startsWith("zh-")) {
      return { lang: "zh", source: "url" }
    }
    if (queryLang === "en" || queryLang.startsWith("en-")) {
      return { lang: "en", source: "url" }
    }

    let saved = opts.savedLang
    if (saved === undefined) {
      try {
        saved = window.localStorage.getItem(STORAGE_KEY)
      } catch {
        saved = null
      }
    }
    if (saved === "zh" || saved === "en") {
      return { lang: saved, source: "saved" }
    }

    const candidates = Array.isArray(opts.browserLanguages)
      ? opts.browserLanguages
      : Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []

    for (const raw of candidates) {
      const tag = String(raw || "")
        .trim()
        .toLowerCase()
      if (!tag) continue
      if (tag === "zh" || tag.startsWith("zh-")) {
        return { lang: "zh", source: "accept-language", matchedTag: raw }
      }
      if (tag === "en" || tag.startsWith("en-")) {
        return { lang: "en", source: "accept-language", matchedTag: raw }
      }
    }

    return { lang: "en", source: "default" }
  }

  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
  }

  function pickText(field, lang) {
    if (field && typeof field === "object") {
      return field[lang] ?? field.en ?? field.zh ?? ""
    }
    return field ?? ""
  }

  const initial = resolvePreferredLanguage()
  const state = {
    lang: initial.lang,
    langSource: initial.source,
    matchedTag: initial.matchedTag || null,
    mode: "oauth",
    note: "x-claude-code-sandy-plover",
    bucket: "discovered",
    report: null,
    ledger: null,
  }

  function updateDocumentMeta() {
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en"
    if (!state.report) return
    const title = pickText(state.report.meta.title, state.lang)
    const desc = pickText(state.report.meta.description, state.lang)
    document.title = title
    const setMeta = (selector, val) => {
      const el = document.querySelector(selector)
      if (el && val) el.setAttribute("content", val)
    }
    setMeta('meta[name="description"]', desc)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[property="og:description"]', desc)
  }

  function renderStaticUi() {
    if (!state.report) return
    const dict = state.report.ui[state.lang] || state.report.ui.en
    for (const el of document.querySelectorAll("[data-i18n]")) {
      const key = el.dataset.i18n
      if (!(key in dict)) continue
      if (el.namespaceURI === "http://www.w3.org/2000/svg") {
        el.textContent = dict[key]
      } else {
        el.innerHTML = dict[key]
      }
    }

    const btnZh = document.getElementById("btn-zh")
    const btnEn = document.getElementById("btn-en")
    if (btnZh) btnZh.setAttribute("aria-pressed", String(state.lang === "zh"))
    if (btnEn) btnEn.setAttribute("aria-pressed", String(state.lang === "en"))

    const toggleGroup = document.querySelector(".lang-toggle")
    if (toggleGroup) {
      toggleGroup.setAttribute(
        "title",
        state.langSource === "accept-language" ? dict.langAutoHint : dict.langManualHint,
      )
    }
    const sourceBadge = document.getElementById("lang-source-tag")
    if (sourceBadge) {
      if (state.langSource === "accept-language") {
        const tag = state.matchedTag ? ` (${state.matchedTag})` : ""
        sourceBadge.textContent = `Auto${tag}`
        sourceBadge.hidden = false
      } else {
        sourceBadge.hidden = true
      }
    }

    const cmdEl = document.getElementById("cmd-repro")
    if (cmdEl) cmdEl.textContent = pickText(state.report.reproCommands, state.lang)
  }

  function renderHeroFacts() {
    const container = document.getElementById("hero-facts")
    if (!container || !state.report) return
    container.innerHTML = state.report.heroFacts
      .map(
        (item) => `<div class="fact-item">
          <span class="fact-val${item.tone ? ` ${escHtml(item.tone)}` : ""}">${escHtml(item.value)}</span>
          <span class="fact-desc">${pickText(item.desc, state.lang)}</span>
        </div>`,
      )
      .join("")
  }

  function renderModeTabs() {
    const container = document.getElementById("mode-tabs")
    if (!container || !state.report) return
    container.innerHTML = state.report.wireInspector.modes
      .map(
        (m) =>
          `<button class="mode-tab" type="button" role="tab" data-mode="${escHtml(m.id)}" aria-selected="${String(m.id === state.mode)}">${escHtml(pickText(m.label, state.lang))}</button>`,
      )
      .join("")
    for (const btn of container.querySelectorAll(".mode-tab")) {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode
        const cfg = state.report.wireInspector.modes.find((m) => m.id === state.mode)
        if (cfg) state.note = cfg.defaultNote
        renderModeTabs()
        renderWirePane()
      })
    }
  }

  function renderDetail(noteKey) {
    if (!state.report) return
    state.note = noteKey
    const info = state.report.wireInspector.notes[noteKey]
    if (!info) return
    document.getElementById("detail-header").textContent = noteKey
    const badge = document.getElementById("detail-badge")
    badge.className = `pill ${info.pill}`
    badge.textContent = pickText(info.badge, state.lang)
    document.getElementById("detail-text").textContent = pickText(info.body, state.lang)
    const kv = document.getElementById("detail-kv")
    kv.innerHTML = info.kv
      .map(
        (entry) =>
          `<dt>${escHtml(pickText(entry.label, state.lang))}</dt><dd><code>${escHtml(pickText(entry.value, state.lang))}</code></dd>`,
      )
      .join("")
    for (const el of document.querySelectorAll(".wire-line")) {
      el.classList.toggle("is-selected", el.dataset.note === noteKey)
    }
  }

  function renderWirePane() {
    if (!state.report) return
    const cfg = state.report.wireInspector.modes.find((m) => m.id === state.mode) || state.report.wireInspector.modes[0]
    if (!cfg) return
    document.getElementById("wire-meta").textContent = pickText(cfg.meta, state.lang)
    const pane = document.getElementById("wire-pane")
    pane.innerHTML = ""
    for (const item of cfg.lines) {
      if (item.sep) {
        const sp = document.createElement("span")
        sp.className = "wire-sep"
        pane.appendChild(sp)
        continue
      }
      const el = document.createElement(item.note ? "button" : "span")
      if (item.note) el.type = "button"
      el.className = `wire-line${item.cls ? ` ${item.cls}` : ""}`
      if (item.note) {
        el.dataset.note = item.note
        el.addEventListener("click", () => renderDetail(item.note))
      }
      el.textContent = pickText(item.text, state.lang)
      pane.appendChild(el)
    }
    const validNote = cfg.lines.some((l) => l.note === state.note) ? state.note : cfg.defaultNote
    renderDetail(validNote)
  }

  function renderWigglySection() {
    if (!state.report) return
    const grid = document.getElementById("signal-grid")
    if (grid) {
      grid.innerHTML = state.report.wigglySignals
        .map(
          (s) => `<div class="signal-box">
            <p class="signal-box-title">${escHtml(pickText(s.title, state.lang))}</p>
            <p>${pickText(s.body, state.lang)}</p>
          </div>`,
        )
        .join("")
    }

    const hTbody = document.getElementById("headers-tbody")
    if (hTbody) {
      hTbody.innerHTML = state.report.codenameHeaders
        .map(
          (row) => `<tr>
            <td class="nowrap"><code>${escHtml(row.header)}</code></td>
            <td>${pickText(row.trigger, state.lang)}</td>
            <td>${pickText(row.payload, state.lang)}</td>
            <td><span class="pill ${escHtml(row.pill)}">${escHtml(pickText(row.action, state.lang))}</span></td>
          </tr>`,
        )
        .join("")
    }
  }

  function renderBlueprint() {
    const tbody = document.getElementById("blueprint-tbody")
    if (!tbody || !state.ledger) return
    const bp = (state.ledger.pursued || []).find((p) => p.verifiedNativeEdits)
    if (!bp) return
    const mapNames = {
      wiggly_dove_gate: state.lang === "zh" ? "x-claude-code-wiggly-dove 门控" : "x-claude-code-wiggly-dove gate",
      prev_tool_durations_serializer: "x-claude-code-prev-tool-durations",
    }
    const rows = []
    for (const [key, platforms] of Object.entries(bp.verifiedNativeEdits)) {
      for (const plat of ["linux-x64", "darwin-arm64"]) {
        const e = platforms[plat]
        if (!e) continue
        const isCBool = e.returnAbi.includes("C bool")
        const pillCls = isCBool ? "pill-clear" : "pill-info"
        rows.push(`<tr>
          <td><code>${escHtml(mapNames[key] || key)}</code></td>
          <td class="nowrap">${escHtml(plat)}</td>
          <td class="nowrap"><code>fn#${escHtml(e.functionId)}</code> @ <code>${escHtml(e.fileOffset)}</code></td>
          <td class="nowrap"><code>${escHtml(e.original)}</code> → <code>${escHtml(e.patched)}</code></td>
          <td><span class="pill ${pillCls}">${escHtml(e.returnAbi)}</span></td>
        </tr>`)
      }
    }
    tbody.innerHTML = rows.join("")
  }

  function renderNativeModules() {
    const tbody = document.getElementById("modules-tbody")
    if (!tbody || !state.report) return
    tbody.innerHTML = state.report.nativeModules
      .map(
        (m) => `<tr>
          <td>${escHtml(m.platform[0])}<br>${escHtml(m.platform[1])}</td>
          <td class="nowrap"><code>${escHtml(m.module)}</code></td>
          <td>${escHtml(m.size)}<br>${escHtml(m.arch)}</td>
          <td><span class="pill ${escHtml(m.netPill)}${m.netWrap ? " pill-wrap" : ""}">${escHtml(pickText(m.net, state.lang))}</span></td>
          <td>${pickText(m.apis, state.lang)}</td>
          <td>${pickText(m.load, state.lang)}</td>
        </tr>`,
      )
      .join("")
  }

  function badgeForLedgerItem(bucket, item, dict) {
    if (bucket === "discovered") {
      const sev = item.severity || "info"
      const clsMap = { high: "pill-high", medium: "pill-medium", low: "pill-low", info: "pill-info" }
      const label = dict[`sev_${sev}`] || sev
      return `<span class="pill ${clsMap[sev] || "pill-neutral"}">${escHtml(label)}</span>`
    }
    if (bucket === "pursued") {
      const isShipped = item.status === "shipped"
      const label = isShipped ? dict.st_shipped : item.status || "tracked"
      return `<span class="pill ${isShipped ? "pill-shipped" : "pill-medium"}">${escHtml(label)}</span>`
    }
    return `<span class="pill pill-neutral">${escHtml(dict.st_deferred)}</span>`
  }

  function renderLedger() {
    if (!state.ledger || !state.report) return
    const dict = state.report.ui[state.lang] || state.report.ui.en

    for (const btn of document.querySelectorAll(".ledger-tab")) {
      btn.setAttribute("aria-selected", String(btn.dataset.bucket === state.bucket))
    }
    document.getElementById("count-discovered").textContent = String((state.ledger.discovered || []).length)
    document.getElementById("count-pursued").textContent = String((state.ledger.pursued || []).length)
    document.getElementById("count-deferred").textContent = String((state.ledger.deferred || []).length)
    document.getElementById("ledger-source-note").textContent =
      `${dict.ledgerSourcePrefix}records/2026-12-28-aot-privacy-audit-ledger-2.1.358.json`

    const items = state.ledger[state.bucket] || []
    const list = document.getElementById("ledger-list")
    list.innerHTML = items
      .map((item) => {
        const localized = state.lang === "zh" && item.zh ? item.zh : item
        const title = localized.title || item.title
        const body = localized.summary || localized.reason || item.summary || item.reason || ""
        const evidenceList = Array.isArray(localized.evidence)
          ? localized.evidence
          : Array.isArray(item.evidence)
            ? item.evidence
            : []
        const revisit = localized.revisitCondition || item.revisitCondition || ""

        const extras = [...evidenceList]
        if (Array.isArray(item.files) && item.files.length > 0) {
          extras.push(`${dict.filesPrefix}${item.files.join(", ")}`)
        }
        if (revisit) {
          extras.push(`${dict.revisitPrefix}${revisit}`)
        }

        const plats = Array.isArray(item.platforms)
          ? item.platforms.map((p) => `<span class="pill pill-neutral">${escHtml(p)}</span>`).join("")
          : ""

        return `<article class="ledger-row">
          <div class="ledger-row-head">
            ${badgeForLedgerItem(state.bucket, item, dict)}
            ${plats}
            <h3 class="ledger-row-title">${escHtml(title)}</h3>
          </div>
          <p class="ledger-row-summary">${escHtml(body)}</p>
          ${extras.length > 0 ? `<ul class="ledger-evidence">${extras.map((x) => `<li>${escHtml(x)}</li>`).join("")}</ul>` : ""}
        </article>`
      })
      .join("")
  }

  function renderAll() {
    updateDocumentMeta()
    renderStaticUi()
    renderHeroFacts()
    renderModeTabs()
    renderWirePane()
    renderWigglySection()
    renderBlueprint()
    renderNativeModules()
    renderLedger()
  }

  function setLanguage(nextLang, persist = true) {
    if (nextLang !== "zh" && nextLang !== "en") return
    state.lang = nextLang
    if (persist) {
      state.langSource = "manual"
      try {
        window.localStorage.setItem(STORAGE_KEY, nextLang)
      } catch {
        // Ignore storage restrictions in private browsing modes
      }
      try {
        const url = new URL(window.location.href)
        url.searchParams.set("lang", nextLang)
        window.history.replaceState(null, "", url)
      } catch {
        // Ignore history restrictions
      }
    }
    renderAll()
  }

  function bindControls() {
    document.getElementById("btn-zh")?.addEventListener("click", () => setLanguage("zh", true))
    document.getElementById("btn-en")?.addEventListener("click", () => setLanguage("en", true))

    for (const btn of document.querySelectorAll(".ledger-tab")) {
      btn.addEventListener("click", () => {
        state.bucket = btn.dataset.bucket
        renderLedger()
      })
    }

    for (const btn of document.querySelectorAll(".copy-btn")) {
      btn.addEventListener("click", async () => {
        const target = document.getElementById(btn.dataset.copy)
        if (!target || !state.report) return
        const dict = state.report.ui[state.lang] || state.report.ui.en
        try {
          await navigator.clipboard.writeText(target.textContent)
          btn.textContent = dict.copied
          setTimeout(() => {
            const currentDict = state.report.ui[state.lang] || state.report.ui.en
            btn.textContent = currentDict.copy
          }, 1600)
        } catch {
          // Clipboard unavailable on restricted origins
        }
      })
    }

    const sections = [...document.querySelectorAll("main section[id]")]
    const navLinks = [...document.querySelectorAll(".side-nav a")]
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              for (const a of navLinks) {
                a.classList.toggle("is-active", a.getAttribute("href") === `#${e.target.id}`)
              }
            }
          }
        },
        { rootMargin: "-20% 0px -70% 0px" },
      )
      for (const s of sections) obs.observe(s)
    }
  }

  async function boot() {
    updateDocumentMeta()
    bindControls()
    try {
      const [reportRes, ledgerRes] = await Promise.all([fetch(REPORT_DATA_URL), fetch(LEDGER_DATA_URL)])
      if (!reportRes.ok || !ledgerRes.ok) {
        throw new Error(`HTTP ${reportRes.status} / ${ledgerRes.status}`)
      }
      const [reportJson, ledgerJson] = await Promise.all([reportRes.json(), ledgerRes.json()])
      state.report = reportJson
      state.ledger = ledgerJson
      renderAll()
      document.body.dataset.ready = "true"
    } catch (err) {
      document.body.dataset.ready = "true"
      const banner = document.getElementById("load-error")
      if (banner) {
        banner.hidden = false
        banner.textContent =
          state.lang === "zh"
            ? `加载外部 JSON 数据失败（${String(err?.message ? err.message : err)}）。若使用 file:// 打开，请改用本地 HTTP 静态服务（如 bunx serve docs）或直接访问 GitHub Pages。`
            : `Failed to fetch external JSON datasets (${String(err?.message ? err.message : err)}). Serve docs/ over HTTP (e.g. bunx serve docs) or view via GitHub Pages.`
      }
    }
  }

  window.PCCReport = {
    resolvePreferredLanguage,
    setLanguage,
    getState: () => ({
      lang: state.lang,
      langSource: state.langSource,
      matchedTag: state.matchedTag,
      mode: state.mode,
      bucket: state.bucket,
    }),
  }

  boot()
})()
