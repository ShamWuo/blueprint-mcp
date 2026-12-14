/**
 * Standalone HTML + CSS + Safe Sandboxed JS validation, sanitization, manifest
 * extraction, and sidebar template helpers for `@blueprint-nexus/mcp-server`.
 *
 * Kept dependency-free so the published npm package (`bin/core.js` and
 * `bin/local-executors.js`) enforces the exact same security boundaries as
 * `@blueprint-nexus/shared` without importing monorepo TypeScript modules.
 */

export const HTML_CSS_LIMITS = {
  titleMax: 120,
  htmlMax: 150_000,
  cssMax: 80_000,
  jsMax: 250_000,
};

const FORBIDDEN_HTML_PATTERNS = [
  { pattern: /<\s*script\b/i, reason: "JavaScript tags are forbidden: remove all <script> tags and put Safe Sandboxed JS in the 'js' field" },
  { pattern: /<\s*style\b/i, reason: 'Put all CSS in the separate "css" field, not inline <style> tags' },
  { pattern: /<!doctype/i, reason: '"html" must be a body fragment, not a full document (remove <!DOCTYPE>)' },
  { pattern: /<\s*html\b/i, reason: '"html" must be a body fragment, not a full document (remove <html>)' },
  { pattern: /<\s*head\b/i, reason: '"html" must be a body fragment, not a full document (remove <head>)' },
  { pattern: /<\s*body\b/i, reason: '"html" must be a body fragment, not a full document (remove <body>)' },
  { pattern: /<\s*iframe\b/i, reason: 'Raw <iframe> is forbidden — use <nexus-vm-preview port="..." /> for VM embeds' },
  { pattern: /<\s*object\b/i, reason: "<object> tags are not allowed" },
  { pattern: /<\s*embed\b/i, reason: "<embed> tags are not allowed" },
  { pattern: /<\s*applet\b/i, reason: "<applet> tags are not allowed" },
  { pattern: /<\s*link\b/i, reason: "<link> tags are not allowed (no external stylesheets)" },
  { pattern: /<\s*meta\b/i, reason: "<meta> tags are not allowed inside fragments" },
  { pattern: /<\s*base\b/i, reason: "<base> tags are not allowed" },
  { pattern: /\s+on[a-z]{2,}\s*=/i, reason: "Inline JS event handlers (onclick, onload, etc.) are forbidden — use data-nexus-* attributes or Safe JS" },
  { pattern: /\b(?:javascript|vbscript)\s*:/i, reason: "javascript: and vbscript: URLs are forbidden" },
  { pattern: /data\s*:\s*text\/html/i, reason: "data:text/html URIs are forbidden" },
];

const FORBIDDEN_CSS_PATTERNS = [
  { pattern: /@import\b/i, reason: '"css" cannot use @import (no external resource loading)' },
  {
    pattern: /url\(\s*['"]?\s*(?:https?:|\/\/|javascript:|vbscript:|data\s*:\s*text\/html)/i,
    reason: '"css" cannot reference remote or executable url(...)',
  },
  { pattern: /expression\s*\(/i, reason: "CSS expression() is forbidden" },
  { pattern: /-moz-binding\s*:/i, reason: "CSS -moz-binding is forbidden" },
  { pattern: /behavior\s*:/i, reason: "CSS behavior: is forbidden" },
  { pattern: /<\/\s*style/i, reason: '"css" cannot contain closing </style> tags' },
];

const FORBIDDEN_SAFE_JS_PATTERNS = [
  { pattern: /<\/\s*script/i, reason: '"js" cannot contain closing </script> tags' },
  { pattern: new RegExp("\\beva" + "l\\s*\\(", "i"), reason: "Dynamic code evaluation is forbidden in Safe JS" },
  { pattern: new RegExp("\\bnew\\s+Func" + "tion\\s*\\(", "i"), reason: "Dynamic Function constructor is forbidden in Safe JS" },
  {
    pattern: /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b/,
    reason: "Direct network APIs (fetch/XHR/WebSocket) are blocked — use window.nexus.graph.* instead",
  },
  { pattern: /\bnavigator\s*\.\s*sendBeacon\b/i, reason: "sendBeacon is blocked" },
  { pattern: /\bdocument\s*\.\s*cookie\b/i, reason: "document.cookie is inaccessible in sandboxed views" },
  {
    pattern: /\b(?:window\s*\.\s*top|top\s*\.\s*location|parent\s*\.\s*document|window\s*\.\s*open)\b/i,
    reason: "Parent/top window manipulation is forbidden — use nexus.nav.go(...) instead",
  },
  {
    pattern: /\b(?:localStorage|sessionStorage|indexedDB)\b/,
    reason: "Direct browser storage is unavailable — use await nexus.state.get/set(key, val) instead",
  },
  { pattern: /\bimportScripts\s*\(/i, reason: "importScripts() is forbidden" },
];

export function escapeHtmlText(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeInlineMutateAttributes(html) {
  return String(html || "").replace(
    /\bdata-nexus-mutate\s*=\s*(["'])\s*(increment|decrement|set|toggle|reset)\s*:\s*([a-zA-Z0-9_-]+)(?::([^"'\s]+))?\s*\1/gi,
    (_m, quote, op, slug, val) =>
      `data-nexus-mutate=${quote}var:${slug}:${op.toLowerCase()}${val ? `:${val}` : ""}${quote}`
  );
}

export function checkHtmlCssGuardrails({ html = "", css = "", js = "" } = {}) {
  const htmlStr = String(html || "");
  const cssStr = String(css || "");
  const jsStr = String(js || "");

  if (!htmlStr.trim()) {
    return { ok: false, error: '"html" must be a non-empty HTML fragment' };
  }
  if (htmlStr.length > HTML_CSS_LIMITS.htmlMax) {
    return { ok: false, error: `"html" exceeds maximum length of ${HTML_CSS_LIMITS.htmlMax} characters` };
  }
  if (cssStr.length > HTML_CSS_LIMITS.cssMax) {
    return { ok: false, error: `"css" exceeds maximum length of ${HTML_CSS_LIMITS.cssMax} characters` };
  }
  if (jsStr.length > HTML_CSS_LIMITS.jsMax) {
    return { ok: false, error: `"js" exceeds maximum length of ${HTML_CSS_LIMITS.jsMax} characters` };
  }

  for (const rule of FORBIDDEN_HTML_PATTERNS) {
    if (rule.pattern.test(htmlStr)) return { ok: false, error: rule.reason };
  }
  for (const rule of FORBIDDEN_CSS_PATTERNS) {
    if (rule.pattern.test(cssStr)) return { ok: false, error: rule.reason };
  }
function stripSafeJsStringsAndComments(js) {
  const len = js.length;
  let out = "";
  let i = 0;
  const templateBraceStack = [];
  while (i < len) {
    const ch = js[i];
    const next = i + 1 < len ? js[i + 1] : "";
    if (ch === "/" && next === "/") {
      out += " ";
      i += 2;
      while (i < len && js[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      out += " ";
      i += 2;
      while (i < len && !(js[i] === "*" && i + 1 < len && js[i + 1] === "/")) {
        if (js[i] === "\n") out += "\n";
        i += 1;
      }
      i = Math.min(len, i + 2);
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i += 1;
      while (i < len) {
        if (js[i] === "\\") { i += 2; continue; }
        if (js[i] === quote) { i += 1; break; }
        i += 1;
      }
      out += '""';
      continue;
    }
    if (ch === "`") {
      out += '""';
      i += 1;
      while (i < len) {
        if (js[i] === "\\") { i += 2; continue; }
        if (js[i] === "`") { i += 1; break; }
        if (js[i] === "$" && i + 1 < len && js[i + 1] === "{") {
          out += " ( ";
          i += 2;
          templateBraceStack.push(0);
          break;
        }
        if (js[i] === "\n") out += "\n";
        i += 1;
      }
      continue;
    }
    if (templateBraceStack.length > 0) {
      if (ch === "{") { templateBraceStack[templateBraceStack.length - 1] += 1; out += ch; i += 1; continue; }
      if (ch === "}") {
        const depth = templateBraceStack[templateBraceStack.length - 1];
        if (depth > 0) { templateBraceStack[templateBraceStack.length - 1] = depth - 1; out += ch; i += 1; continue; }
        templateBraceStack.pop();
        out += " ) ";
        i += 1;
        while (i < len) {
          if (js[i] === "\\") { i += 2; continue; }
          if (js[i] === "`") { i += 1; break; }
          if (js[i] === "$" && i + 1 < len && js[i + 1] === "{") {
            out += " ( ";
            i += 2;
            templateBraceStack.push(0);
            break;
          }
          if (js[i] === "\n") out += "\n";
          i += 1;
        }
        continue;
      }
    }
    out += ch;
    i += 1;
  }
  return out;
}

  if (jsStr.trim()) {
    if (/<\/\s*script/i.test(jsStr)) {
      return { ok: false, error: '"js" cannot contain closing </script> tags' };
    }
    const strippedJs = stripSafeJsStringsAndComments(jsStr);
    for (const rule of FORBIDDEN_SAFE_JS_PATTERNS) {
      if (rule.pattern.test(strippedJs)) return { ok: false, error: rule.reason };
    }
  }
  return { ok: true };
}

export function sanitizeViewHtml(html) {
  return String(html || "")
    .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*style\b[^>]*>[\s\S]*?<\s*\/\s*style\s*>/gi, "")
    .replace(/<\s*(?:iframe|object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, "")
    .replace(/\s+on[a-z]{2,}\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .trim();
}

export function sanitizeViewCss(css) {
  return String(css || "")
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/<\/\s*style\s*>/gi, "")
    .trim();
}

export function sanitizeViewJs(js) {
  return String(js || "")
    .replace(/<\/\s*script\s*>/gi, "")
    .trim();
}

export function extractViewBindingsManifest(html, icon) {
  const source = String(html || "");
  const variables = new Set();
  const labels = new Set();
  const vmFields = new Set();
  const vmPreviewPorts = new Set();
  const navTargets = new Set();
  const mutationTargets = new Set();

  for (const m of source.matchAll(/\bdata-bkn-bind\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const val = (m[1] || m[2] || "").trim();
    if (val.startsWith("var:") || val.startsWith("var.")) {
      const slug = val.slice(4).split(".")[0]?.trim();
      if (slug) variables.add(slug);
    } else if (val.startsWith("count:")) {
      const lbl = val.slice(6).trim();
      if (lbl) labels.add(lbl);
    } else if (val.startsWith("label.")) {
      const lbl = val.slice(6).split(".")[0]?.trim();
      if (lbl) labels.add(lbl);
    }
  }

  for (const m of source.matchAll(/\bdata-bkn-repeat\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const expr = (m[1] || m[2] || "").trim();
    for (const part of expr.split("|")) {
      const p = part.trim();
      if (p.startsWith("label:")) {
        const lbl = p.slice(6).trim();
        if (lbl) labels.add(lbl);
      } else if (p === "variables") {
        labels.add("Variable");
      }
    }
  }

  for (const m of source.matchAll(/\bdata-vm-bind\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const field = (m[1] || m[2] || "").trim();
    if (field) vmFields.add(field);
  }

  for (const m of source.matchAll(/<nexus-vm-preview\b[^>]*\bport\s*=\s*["'](\d+)["']/gi)) {
    const p = Number(m[1]);
    if (Number.isInteger(p) && p >= 1024 && p <= 65535) vmPreviewPorts.add(p);
  }

  for (const m of source.matchAll(/\bdata-nexus-nav\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const nav = (m[1] || m[2] || "").trim();
    if (nav) navTargets.add(nav);
  }

  for (const m of source.matchAll(/\bdata-nexus-mutate\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const spec = (m[1] || m[2] || "").trim();
    const varMatch = /^var:([^:]+):/i.exec(spec);
    if (varMatch && varMatch[1]) {
      variables.add(varMatch[1].trim());
      mutationTargets.add(varMatch[1].trim());
    }
  }

  for (const m of source.matchAll(/<nexus-timer\b[^>]*\blog-var\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const target = (m[1] || m[2] || "").trim();
    if (target) {
      variables.add(target);
      mutationTargets.add(target);
    }
  }

  for (const m of source.matchAll(/\bdata-nexus-submit\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)) {
    const spec = (m[1] || m[2] || "").trim();
    const subMatch = /^var\.(?:increment|set):([^:\s]+)/i.exec(spec);
    if (subMatch && subMatch[1]) {
      variables.add(subMatch[1].trim());
      mutationTargets.add(subMatch[1].trim());
    }
  }

  const manifest = {
    variables: [...variables],
    labels: [...labels],
    vmFields: [...vmFields],
    vmPreviewPorts: [...vmPreviewPorts],
    navTargets: [...navTargets],
    mutationTargets: [...mutationTargets],
  };

  if (typeof icon === "string" && icon.trim()) {
    manifest.icon = icon.trim().slice(0, 48);
  }
  return manifest;
}

export function applySourceEdits(source, edits) {
  let html = String(source.html || "");
  let css = String(source.css || "");
  let js = String(source.js || "");
  let applied = 0;

  if (!Array.isArray(edits)) {
    return { html, css, js, applied };
  }

  for (const edit of edits) {
    if (!edit || typeof edit.find !== "string" || edit.find.length === 0) continue;
    const replacement = typeof edit.replace === "string" ? edit.replace : "";
    const target = edit.target === "css" || edit.target === "js" ? edit.target : "html";
    if (target === "css") {
      if (css.includes(edit.find)) {
        css = css.split(edit.find).join(replacement);
        applied++;
      }
    } else if (target === "js") {
      if (js.includes(edit.find)) {
        js = js.split(edit.find).join(replacement);
        applied++;
      }
    } else {
      if (html.includes(edit.find)) {
        html = html.split(edit.find).join(replacement);
        applied++;
      }
    }
  }

  return { html, css, js, applied };
}

export function normalizeHeaderActions(raw) {
  if (!Array.isArray(raw)) return undefined;
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    if (out.length >= 6) break;
    if (!item || typeof item !== "object") continue;
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 48) : "";
    const label = typeof item.label === "string" ? item.label.trim().slice(0, 60) : "";
    const target = typeof item.target === "string" ? item.target.trim().slice(0, 160) : "";
    if (!id || !label || !target || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label,
      target,
      ...(typeof item.description === "string" && item.description.trim()
        ? { description: item.description.trim().slice(0, 140) }
        : {}),
      ...(typeof item.icon === "string" && item.icon.trim()
        ? { icon: item.icon.trim().slice(0, 48) }
        : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

export function renderSidebarCustomButtonHtml(spec) {
  const label = escapeHtmlText(String(spec.label || "Action").trim().slice(0, 60) || "Action");
  const variant = spec.variant === "primary" ? "ws-btn-primary" : spec.variant === "accent" ? "ws-sb-btn-accent" : "ws-sb-btn";
  const attrs = ['type="button"', `class="${variant}"`];

  const nav =
    spec.nav ||
    spec.target ||
    (typeof spec.page === "string" && spec.page.trim()
      ? spec.page.trim().startsWith("page:")
        ? spec.page.trim()
        : `page:${spec.page.trim()}`
      : "");
  const mutate =
    spec.mutate ||
    (typeof spec.variable === "string" && spec.variable.trim()
      ? spec.variable.trim().includes(":")
        ? spec.variable.trim()
        : `var:${spec.variable.trim()}:increment:1`
      : "");

  if (nav) {
    attrs.push(`data-nexus-nav="${escapeHtmlText(nav)}"`);
  } else if (mutate) {
    attrs.push(`data-nexus-mutate="${escapeHtmlText(mutate)}"`);
  } else if (spec.prompt && String(spec.prompt).trim()) {
    attrs.push(`data-nexus-action="prompt:${escapeHtmlText(String(spec.prompt).trim())}"`);
  } else if (spec.action && String(spec.action).trim()) {
    attrs.push(`data-nexus-action="${escapeHtmlText(String(spec.action).trim())}"`);
  } else {
    attrs.push('data-nexus-nav="graph"');
  }

  let badgeHtml = "";
  if (spec.bind_badge || spec.bindBadge) {
    const slug = escapeHtmlText(String(spec.bind_badge || spec.bindBadge).trim());
    badgeHtml = `<span class="ws-sb-badge" data-bkn-bind="var:${slug}.value">0</span>`;
  } else if (spec.badge) {
    badgeHtml = `<span class="ws-sb-badge">${escapeHtmlText(String(spec.badge).trim().slice(0, 24))}</span>`;
  }

  return `<button ${attrs.join(" ")}><span class="ws-sb-btn-label">${label}</span>${badgeHtml}</button>`;
}

export function injectSidebarCustomButtons(html, buttons) {
  if (!Array.isArray(buttons) || buttons.length === 0) return String(html || "");
  const snippets = buttons.map(renderSidebarCustomButtonHtml).join("\n      ");
  const source = String(html || "");
  const slotRegex = /(<[^>]*data-sidebar-slot\s*=\s*["']agent-actions["'][^>]*>)/i;
  if (slotRegex.test(source)) {
    return source.replace(slotRegex, `$1\n      ${snippets}`);
  }
  const block = `\n  <section class="ws-sb-group" data-sidebar-slot="agent-actions">\n    <div class="ws-sb-group-title">Quick Actions</div>\n    <div class="ws-sb-stack">\n      ${snippets}\n    </div>\n  </section>`;
  if (/<\/\s*nav\s*>\s*$/i.test(source)) {
    return source.replace(/<\/\s*nav\s*>\s*$/i, `${block}\n</nav>`);
  }
  return `${source}${block}`;
}

export const STARTER_SIDEBAR_TEMPLATES = [
  {
    id: "sidebar-agent-graph",
    title: "Blueprint Frontier",
    tagline: "Compact matte sidebar with Workspace, Pages, Documents, and Agent Actions",
    html: `<nav class="ws-sb-shell">
  <section class="ws-sb-group">
    <div class="ws-sb-group-title">Workspace</div>
    <div class="ws-sb-stack">
      <button type="button" class="ws-sb-btn" data-nexus-nav="graph"><span class="ws-sb-btn-label">Knowledge Graph</span></button>
      <button type="button" class="ws-sb-btn" data-nexus-nav="cockpit"><span class="ws-sb-btn-label">Agent Cockpit</span></button>
      <button type="button" class="ws-sb-btn" data-nexus-nav="documents"><span class="ws-sb-btn-label">Documents</span></button>
    </div>
  </section>
  <section class="ws-sb-group">
    <div class="ws-sb-group-title">Workspace Pages</div>
    <div class="ws-sb-stack" data-bkn-repeat="pages">
      <button type="button" class="ws-sb-btn" data-nexus-nav="page:{{id}}"><span class="ws-sb-btn-label">{{title}}</span></button>
    </div>
  </section>
  <section class="ws-sb-group">
    <div class="ws-sb-group-title">Quick Actions</div>
    <div class="ws-sb-stack" data-sidebar-slot="agent-actions"></div>
  </section>
</nav>`,
    css: `.ws-sb-shell { display: flex; flex-direction: column; gap: 12px; padding: 10px; color: var(--text-primary); }
.ws-sb-group { display: flex; flex-direction: column; gap: 4px; }
.ws-sb-group-title { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--accent); padding: 2px 6px; }
.ws-sb-stack { display: flex; flex-direction: column; gap: 3px; }
.ws-sb-btn, .ws-sb-btn-accent { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; height: 28px; padding: 0 8px; border-radius: 6px; border: 1px solid transparent; background: transparent; color: var(--text-primary); font-size: 13px; cursor: pointer; text-align: left; }
.ws-sb-btn:hover { background: var(--surface-elevated); border-color: var(--border); }
.ws-sb-btn-accent { background: var(--surface-elevated); border-color: var(--border); color: var(--accent); }
.ws-sb-badge { font-size: 11px; padding: 1px 6px; border-radius: 5px; background: var(--surface-elevated); border: 1px solid var(--border); color: var(--text-muted); }`,
  },
];

export function getSidebarTemplateById(id) {
  if (!id || typeof id !== "string") return undefined;
  return STARTER_SIDEBAR_TEMPLATES.find((t) => t.id === id.trim());
}

export function buildDefaultPageHtml(title, prompt) {
  const safeTitle = escapeHtmlText(title || "Workspace Page");
  const safePrompt = escapeHtmlText(prompt || "Interactive Blueprint Nexus workspace page.");
  return {
    html: `<main class="ws-view">
  <header class="ws-header">
    <div>
      <h1 class="ws-title">${safeTitle}</h1>
      <p class="ws-subtitle">${safePrompt}</p>
    </div>
  </header>
  <section class="ws-card">
    <div class="ws-card-title">Live Knowledge Graph</div>
    <div class="ws-list" data-bkn-repeat="label:Concept">
      <div class="ws-row">
        <span class="ws-row-title">{{name}}</span>
        <span class="ws-badge">{{label}}</span>
      </div>
    </div>
  </section>
</main>`,
    css: `.ws-view { display: flex; flex-direction: column; gap: 16px; padding: 24px; background: var(--bg); color: var(--text-primary); min-height: 100%; }
.ws-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ws-title { font-size: 20px; font-weight: 600; margin: 0; color: var(--text-primary); }
.ws-subtitle { font-size: 13px; margin: 4px 0 0; color: var(--text-muted); }
.ws-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.ws-card-title { font-size: 13px; font-weight: 600; color: var(--text-primary); }
.ws-list { display: flex; flex-direction: column; gap: 6px; }
.ws-row { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 6px; background: var(--surface-elevated); border: 1px solid var(--border); }
.ws-row-title { font-size: 13px; color: var(--text-primary); }
.ws-badge { font-size: 11px; padding: 2px 7px; border-radius: 5px; background: var(--surface); border: 1px solid var(--border); color: var(--text-muted); }`,
  };
}
