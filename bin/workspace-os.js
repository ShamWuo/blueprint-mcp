/**
 * Standalone Workspace OS repository validator, patch engine, package/font
 * manager, and Frontier starter seed for `@blueprint-nexus/mcp-server`.
 *
 * Kept dependency-free so the published npm bundle (`bin/core.js` and
 * `bin/local-executors.js`) enforces the exact same security boundaries,
 * limits, curated catalogs, and canonical result shapes as the hosted
 * `@blueprint-nexus/shared` Workspace OS engine without importing monorepo
 * TypeScript modules.
 */

export const WORKSPACE_OS_MCP_PREFIX = "workspace-os/";
export const BPW_ROOT_DIR = "bpw";
export const BPW_MANIFEST_PATH = "bpw/bpw.json";
export const BPW_ENTRY_PATH = "bpw/shell/Workspace.tsx";

export const WORKSPACE_OS_LIMITS = Object.freeze({
  maxFiles: 250,
  maxFileBytes: 120_000,
  maxTotalBytes: 2_400_000,
  maxPathLength: 180,
  maxSnapshots: 40,
  maxPackages: 6,
  maxFonts: 3,
});

export const ALLOWED_WORKSPACE_FILE_EXTENSIONS = Object.freeze([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".css",
  ".json",
  ".yaml",
  ".yml",
  ".md",
]);

export const KERNEL_SDK_PACKAGES = Object.freeze([
  {
    id: "@blueprint-nexus/bkn",
    short_name: "@bkn",
    description: "Live reactive Knowledge Graph hooks and mutations (useBknGraph, useBknVariables, mutateVariable, createNode, linkNodes).",
  },
  {
    id: "@blueprint-nexus/ui",
    short_name: "@ui",
    description: "Opaque-first matte Blueprint UI primitives (Surface, Card, Button, Badge, Input, ProgressBar, BottomExecutionPill, BlueprintCubeLogo, Icon).",
  },
  {
    id: "@blueprint-nexus/shell",
    short_name: "@shell",
    description: "Composable workspace shell & host studio bridge (WorkspaceShell, SidebarFrame, TopBarFrame, SectionGroup, NavItem, NativeSurfaceCard, openWorkspaceStudio).",
  },
  {
    id: "@blueprint-nexus/agents",
    short_name: "@agents",
    description: "Documents CRUD, persisted state, Nexus AI, toast, and navigation (useWorkspaceDocs, useWorkspaceState, useNexusAI, toast, navigate).",
  },
]);

export const FIRST_PARTY_MODULE_SET = new Set([
  "react",
  "react-dom",
  "react-dom/client",
  ...KERNEL_SDK_PACKAGES.map((p) => p.id),
]);

export const CURATED_SANDBOX_PACKAGES = Object.freeze([
  { id: "chart.js", name: "Chart.js", version: "4.4.7", category: "viz", globalName: "Chart", description: "Responsive Canvas charts (line, bar, radar, doughnut, scatter).", aliases: ["chartjs", "chart"] },
  { id: "d3", name: "D3.js", version: "7.9.0", category: "viz", globalName: "d3", description: "Data-driven SVG & Canvas visualizations, scales, and custom charts.", aliases: ["d3js", "d3.js"] },
  { id: "echarts", name: "Apache ECharts", version: "5.6.0", category: "viz", globalName: "echarts", description: "Rich interactive charting suite (heatmaps, sankey, gauges, calendars).", aliases: ["apache-echarts"] },
  { id: "gsap", name: "GSAP", version: "3.12.7", category: "motion", globalName: "gsap", description: "High-precision 60fps timeline & stagger animations.", aliases: ["greensock"] },
  { id: "animejs", name: "Anime.js", version: "3.2.2", category: "motion", globalName: "anime", description: "Lightweight spring, SVG path, and staggered keyframe animation engine.", aliases: ["anime", "anime.js"] },
  { id: "three", name: "Three.js", version: "0.149.0", category: "3d", globalName: "THREE", description: "WebGL 3D scenes, custom shaders, and interactive spatial models.", aliases: ["threejs", "three.js"] },
  { id: "roughjs", name: "Rough.js", version: "4.6.6", category: "canvas", globalName: "rough", description: "Hand-drawn, sketchy SVG and Canvas primitives for diagrams and whiteboards.", aliases: ["rough", "rough.js"] },
  { id: "canvas-confetti", name: "Canvas Confetti", version: "1.9.3", category: "canvas", globalName: "confetti", description: "Lightweight celebratory particle bursts for habit completions and milestones.", aliases: ["confetti"] },
  { id: "katex", name: "KaTeX", version: "0.16.11", category: "math", globalName: "katex", description: "Fast, publication-grade LaTeX math typesetting.", aliases: ["latex", "math"] },
  { id: "mermaid", name: "Mermaid", version: "11.4.1", category: "diagrams", globalName: "mermaid", description: "Declarative flowcharts, sequence diagrams, state machines, and ER diagrams.", aliases: ["mermaidjs", "mermaid.js"] },
  { id: "prismjs", name: "Prism.js", version: "1.29.0", category: "code", globalName: "Prism", description: "Lightweight syntax highlighting for code notebooks and technical docs.", aliases: ["prism"] },
  { id: "matter-js", name: "Matter.js", version: "0.20.0", category: "physics", globalName: "Matter", description: "2D rigid-body physics engine for tactile interactive simulations.", aliases: ["matter", "matterjs"] },
  { id: "tone", name: "Tone.js", version: "14.8.49", category: "audio", globalName: "Tone", description: "Web Audio synthesis, focus soundscapes, and interactive instruments.", aliases: ["tonejs", "tone.js"] },
  { id: "marked", name: "Marked", version: "15.0.6", category: "markdown", globalName: "marked", description: "Fast GFM Markdown parser for rich previews and editorial tools.", aliases: ["markedjs"] },
]);

export const CURATED_SANDBOX_FONTS = Object.freeze([
  { id: "instrument-serif", family: "Instrument Serif", category: "serif", cssVar: "--font-display", description: "High-contrast condensed editorial serif.", aliases: ["instrument", "editorial-serif"] },
  { id: "newsreader", family: "Newsreader", category: "serif", cssVar: "--font-serif", description: "Warm literary serif built for long-form reading and briefs.", aliases: ["literary-serif"] },
  { id: "fraunces", family: "Fraunces", category: "serif", cssVar: "--font-display", description: "Expressive old-style soft serif for creative hubs.", aliases: ["soft-serif"] },
  { id: "space-grotesk", family: "Space Grotesk", category: "sans", cssVar: "--font-display", description: "Crisp geometric neo-grotesk for technical workbenches.", aliases: ["grotesk", "geometric-sans"] },
  { id: "syne", family: "Syne", category: "display", cssVar: "--font-display", description: "Bold avant-garde display face for creative studios.", aliases: ["avant-garde"] },
  { id: "ibm-plex-mono", family: "IBM Plex Mono", category: "mono", cssVar: "--font-mono", description: "Precision Swiss-technical monospace for engineering readouts.", aliases: ["plex-mono"] },
]);

const PACKAGE_BY_KEY = new Map();
for (const pkg of CURATED_SANDBOX_PACKAGES) {
  PACKAGE_BY_KEY.set(pkg.id.toLowerCase(), pkg);
  for (const alias of pkg.aliases || []) {
    PACKAGE_BY_KEY.set(alias.toLowerCase(), pkg);
  }
}

const FONT_BY_KEY = new Map();
for (const font of CURATED_SANDBOX_FONTS) {
  FONT_BY_KEY.set(font.id.toLowerCase(), font);
  FONT_BY_KEY.set(font.family.toLowerCase(), font);
  for (const alias of font.aliases || []) {
    FONT_BY_KEY.set(alias.toLowerCase(), font);
  }
}

export function resolveCuratedPackage(rawId) {
  if (!rawId || typeof rawId !== "string") return null;
  const key = rawId.trim().toLowerCase();
  return key ? PACKAGE_BY_KEY.get(key) || null : null;
}

export function resolveCuratedFont(rawId) {
  if (!rawId || typeof rawId !== "string") return null;
  const key = rawId.trim().toLowerCase();
  return key ? FONT_BY_KEY.get(key) || null : null;
}

export function isWorkspaceOsMcpPath(rawPath) {
  const clean = String(rawPath || "").trim().replace(/^\/+/, "");
  return clean === "workspace-os" || clean.startsWith(WORKSPACE_OS_MCP_PREFIX);
}

export function stripWorkspaceOsPrefix(rawPath) {
  const clean = String(rawPath || "").trim().replace(/^\/+/, "");
  if (!clean.startsWith(WORKSPACE_OS_MCP_PREFIX)) return null;
  return normalizeWorkspacePath(clean.slice(WORKSPACE_OS_MCP_PREFIX.length));
}

export function normalizeWorkspacePath(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  if (!trimmed || trimmed.length > WORKSPACE_OS_LIMITS.maxPathLength) return null;
  if (trimmed.startsWith("/") || trimmed.includes("\0")) return null;
  const segments = trimmed.split("/");
  if (segments.some((s) => !s || s === "." || s === "..")) return null;
  if (!/^[a-zA-Z0-9._/@-]+$/.test(trimmed)) return null;
  return segments.join("/");
}

export function inferWorkspaceFileLanguage(filePath) {
  const lower = String(filePath || "").toLowerCase();
  if (lower.endsWith(".tsx")) return "tsx";
  if (lower.endsWith(".ts")) return "ts";
  if (lower.endsWith(".jsx")) return "jsx";
  if (lower.endsWith(".js")) return "js";
  if (lower.endsWith(".css")) return "css";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".md")) return "md";
  return "text";
}

export function hasAllowedWorkspaceExtension(filePath) {
  const lower = String(filePath || "").toLowerCase();
  return ALLOWED_WORKSPACE_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function resolveWorkspaceManifestPath(files) {
  if (files && typeof files[BPW_MANIFEST_PATH] === "string") return BPW_MANIFEST_PATH;
  if (files && typeof files["bpw.json"] === "string") return "bpw.json";
  if (files && typeof files["package.json"] === "string") return "package.json";
  const keys = files ? Object.keys(files) : [];
  return keys.some((k) => k.startsWith("bpw/")) || keys.length === 0
    ? BPW_MANIFEST_PATH
    : "package.json";
}

export function parseWorkspacePackageJson(files) {
  const manifestPath = resolveWorkspaceManifestPath(files);
  const fallbackEntry = manifestPath.startsWith("bpw/") ? BPW_ENTRY_PATH : "src/Workspace.tsx";
  const fallback = {
    name: "my-blueprint-workspace",
    version: "0.2.0",
    entry: fallbackEntry,
    dependencies: {},
    aliases: {},
    fonts: [],
  };
  const raw = files && typeof files[manifestPath] === "string" ? files[manifestPath] : "";
  if (!raw) return { ok: true, pkg: fallback, manifestPath };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: `Invalid ${manifestPath}: must be a JSON object`, fallback, manifestPath };
    }
    const pkg = {
      ...parsed,
      name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim().slice(0, 80) : fallback.name,
      version: typeof parsed.version === "string" && parsed.version.trim() ? parsed.version.trim().slice(0, 24) : fallback.version,
      entry: typeof parsed.entry === "string" && parsed.entry.trim() ? parsed.entry.trim().slice(0, 160) : fallback.entry,
      dependencies: parsed.dependencies && typeof parsed.dependencies === "object" && !Array.isArray(parsed.dependencies)
        ? { ...parsed.dependencies }
        : {},
      aliases: parsed.aliases && typeof parsed.aliases === "object" && !Array.isArray(parsed.aliases)
        ? { ...parsed.aliases }
        : {},
      fonts: Array.isArray(parsed.fonts)
        ? parsed.fonts.filter((f) => typeof f === "string" && f.trim()).slice(0, WORKSPACE_OS_LIMITS.maxFonts)
        : [],
    };
    return { ok: true, pkg, manifestPath };
  } catch (err) {
    return {
      ok: false,
      error: `${manifestPath} parse error: ${err instanceof Error ? err.message : "invalid JSON"}`,
      fallback,
      manifestPath,
    };
  }
}

const FORBIDDEN_CODE_PATTERNS = [
  { code: "FORBIDDEN_EVAL", regex: new RegExp("\\beva" + "l\\s*\\("), message: "Dynamic evaluation is forbidden inside Workspace OS code." },
  { code: "FORBIDDEN_FUNCTION_CTOR", regex: new RegExp("\\bnew\\s+Func" + "tion\\s*\\("), message: "Dynamic Function constructor is forbidden inside Workspace OS code." },
  { code: "FORBIDDEN_COOKIE", regex: /\bdocument\s*\.\s*cookie\b/, message: "`document.cookie` is blocked; workspace auth lives in the Blueprint Kernel." },
  { code: "FORBIDDEN_PARENT_ACCESS", regex: /\b(?:window|globalThis|self)\s*\.\s*(?:top|parent|opener)\b/, message: "Direct parent/top window access is blocked; use `@blueprint-nexus/*` SDK hooks." },
  { code: "FORBIDDEN_NETWORK_FETCH", regex: /\b(?:fetch\s*\(|(?:new\s+)?(?:XMLHttpRequest|WebSocket|EventSource)\b)/, message: "Direct browser network APIs are blocked by zero-egress CSP; use `@blueprint-nexus/agents`." },
  { code: "FORBIDDEN_STORAGE", regex: /\b(?:localStorage|sessionStorage|indexedDB)\b/, message: "Direct browser storage is blocked; use `useWorkspaceState` from `@blueprint-nexus/agents`." },
  { code: "FORBIDDEN_DANGEROUS_HTML", regex: /\bdangerouslySetInnerHTML\b/, message: "`dangerouslySetInnerHTML` is forbidden; compose React JSX elements directly." },
  {
    code: "FORBIDDEN_BRACKET_ESCAPE",
    regex: /\b(?:window|globalThis|self)\s*\[\s*["'`](?:eval|Function|fetch|localStorage|sessionStorage|top|parent|opener|cookie)["'`]\s*\]/,
    message: "Computed window property escapes are blocked inside Workspace OS code.",
  },
  { code: "FORBIDDEN_MODAL", regex: /\b(?:window\s*\.\s*)?(?:alert|confirm|prompt)\s*\(/, message: "Native browser modal dialogs are blocked; use `toast()` from `@blueprint-nexus/agents`." },
];

const FORBIDDEN_CSS_PATTERNS = [
  { code: "FORBIDDEN_CSS_IMPORT", regex: /@import\b/i, message: "`@import` in CSS is blocked by zero-egress CSP; declare fonts in `package.json`." },
  { code: "FORBIDDEN_CSS_REMOTE_URL", regex: /url\s*\(\s*['"]?\s*https?:\/\//i, message: "Remote `url(https://...)` references are blocked by zero-egress CSP." },
];

function stripLineAndBlockComments(source) {
  return String(source || "")
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
}

function stripStringsAndComments(source) {
  const s = String(source || "");
  const len = s.length;
  let out = "";
  let i = 0;
  while (i < len) {
    const ch = s[i];
    const next = i + 1 < len ? s[i + 1] : "";
    if (ch === "/" && next === "/") {
      out += " ";
      i += 2;
      while (i < len && s[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      out += " ";
      i += 2;
      while (i < len && !(s[i] === "*" && i + 1 < len && s[i + 1] === "/")) {
        if (s[i] === "\n") out += "\n";
        i++;
      }
      i = Math.min(len, i + 2);
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      const q = ch;
      out += '""';
      i++;
      while (i < len) {
        if (s[i] === "\\") { i += 2; continue; }
        if (s[i] === "\n") out += "\n";
        if (s[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function findLineNumber(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++;
  }
  return line;
}

export function validateWorkspaceFile(rawPath, content) {
  const diagnostics = [];
  const normalized = normalizeWorkspacePath(rawPath);
  if (!normalized) {
    diagnostics.push({
      severity: "error",
      file: String(rawPath || ""),
      code: "INVALID_PATH",
      message: `Invalid workspace path "${rawPath}". Use clean repo-relative paths without "..".`,
    });
    return diagnostics;
  }
  if (!hasAllowedWorkspaceExtension(normalized)) {
    diagnostics.push({
      severity: "error",
      file: normalized,
      code: "UNSUPPORTED_EXTENSION",
      message: `Unsupported file extension in "${normalized}". Allowed: ${ALLOWED_WORKSPACE_FILE_EXTENSIONS.join(", ")}.`,
    });
    return diagnostics;
  }
  const str = typeof content === "string" ? content : String(content ?? "");
  const bytes = Buffer.byteLength(str, "utf8");
  if (bytes > WORKSPACE_OS_LIMITS.maxFileBytes) {
    diagnostics.push({
      severity: "error",
      file: normalized,
      code: "FILE_TOO_LARGE",
      message: `File "${normalized}" (${bytes} bytes) exceeds limit of ${WORKSPACE_OS_LIMITS.maxFileBytes} bytes.`,
    });
    return diagnostics;
  }

  const lower = normalized.toLowerCase();
  if (lower.endsWith(".ts") || lower.endsWith(".tsx") || lower.endsWith(".js") || lower.endsWith(".jsx")) {
    const commentStripped = stripLineAndBlockComments(str);
    const cleaned = stripStringsAndComments(str);
    for (const rule of FORBIDDEN_CODE_PATTERNS) {
      const target = rule.code === "FORBIDDEN_BRACKET_ESCAPE" ? commentStripped : cleaned;
      const match = rule.regex.exec(target);
      if (match) {
        diagnostics.push({
          severity: "error",
          file: normalized,
          line: findLineNumber(target, match.index),
          code: rule.code,
          message: rule.message,
        });
      }
    }
  } else if (lower.endsWith(".css")) {
    const cleaned = stripLineAndBlockComments(str);
    for (const rule of FORBIDDEN_CSS_PATTERNS) {
      const match = rule.regex.exec(cleaned);
      if (match) {
        diagnostics.push({
          severity: "error",
          file: normalized,
          line: findLineNumber(cleaned, match.index),
          code: rule.code,
          message: rule.message,
        });
      }
    }
  } else if (lower.endsWith(".json")) {
    try {
      JSON.parse(str);
    } catch (err) {
      diagnostics.push({
        severity: "error",
        file: normalized,
        code: "JSON_PARSE_ERROR",
        message: err instanceof Error ? err.message : "Invalid JSON",
      });
    }
  }

  return diagnostics;
}

function resolveRelativePath(fromFile, specifier, files) {
  const baseParts = fromFile.split("/").slice(0, -1);
  for (const seg of specifier.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      if (baseParts.length === 0) return null;
      baseParts.pop();
    } else {
      baseParts.push(seg);
    }
  }
  const base = baseParts.join("/");
  const candidates = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}.jsx`,
    `${base}.js`,
    `${base}.json`,
    `${base}.yaml`,
    `${base}.yml`,
    `${base}.css`,
    `${base}/index.tsx`,
    `${base}/index.ts`,
    `${base}/index.jsx`,
    `${base}/index.js`,
  ];
  for (const c of candidates) {
    if (Object.prototype.hasOwnProperty.call(files, c)) return c;
  }
  return null;
}

function extractImportSpecifiers(source) {
  const cleaned = stripLineAndBlockComments(source);
  const specifiers = [];
  const importRe = /\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  let m;
  while ((m = importRe.exec(cleaned)) !== null) {
    const spec = m[1] || m[2];
    if (spec) specifiers.push({ spec, index: m.index });
  }
  return specifiers;
}

export function validateAndAnalyzeWorkspaceRepo(rawFiles) {
  const startedAt = Date.now();
  const files = {};
  const diagnostics = [];
  let totalBytes = 0;

  for (const [rawPath, content] of Object.entries(rawFiles || {})) {
    const normalized = normalizeWorkspacePath(rawPath);
    if (!normalized) {
      diagnostics.push({
        severity: "error",
        file: rawPath,
        code: "INVALID_PATH",
        message: `Invalid workspace path "${rawPath}".`,
      });
      continue;
    }
    const str = typeof content === "string" ? content : String(content ?? "");
    files[normalized] = str;
    totalBytes += Buffer.byteLength(str, "utf8");
    diagnostics.push(...validateWorkspaceFile(normalized, str));
  }

  const fileCount = Object.keys(files).length;
  if (fileCount === 0) {
    diagnostics.push({
      severity: "error",
      file: "package.json",
      code: "EMPTY_WORKSPACE",
      message: "Workspace repository has no files.",
    });
  }
  if (fileCount > WORKSPACE_OS_LIMITS.maxFiles) {
    diagnostics.push({
      severity: "error",
      file: "package.json",
      code: "TOO_MANY_FILES",
      message: `Workspace has ${fileCount} files, exceeding the limit of ${WORKSPACE_OS_LIMITS.maxFiles}.`,
    });
  }
  if (totalBytes > WORKSPACE_OS_LIMITS.maxTotalBytes) {
    diagnostics.push({
      severity: "error",
      file: "package.json",
      code: "WORKSPACE_TOO_LARGE",
      message: `Workspace total size (${totalBytes} bytes) exceeds limit of ${WORKSPACE_OS_LIMITS.maxTotalBytes} bytes.`,
    });
  }

  const parsedPkg = parseWorkspacePackageJson(files);
  const pkg = parsedPkg.ok ? parsedPkg.pkg : parsedPkg.fallback;
  const manifestPath = parsedPkg.manifestPath;
  if (!parsedPkg.ok) {
    diagnostics.push({
      severity: "error",
      file: manifestPath,
      code: "PACKAGE_JSON_INVALID",
      message: parsedPkg.error,
    });
  }

  const entryModule = normalizeWorkspacePath(pkg.entry) || BPW_ENTRY_PATH;
  if (!Object.prototype.hasOwnProperty.call(files, entryModule)) {
    diagnostics.push({
      severity: "error",
      file: manifestPath,
      code: "MISSING_ENTRY",
      message: `Entry module "${entryModule}" does not exist in the workspace repository.`,
    });
  }

  // Resolve curated packages & fonts declared in package.json
  const packages = [];
  const installedIds = new Set();
  for (const depId of Object.keys(pkg.dependencies || {})) {
    if (FIRST_PARTY_MODULE_SET.has(depId) || depId.startsWith("@workspace/")) continue;
    const spec = resolveCuratedPackage(depId);
    if (!spec) {
      diagnostics.push({
        severity: "warning",
        file: "package.json",
        code: "UNSUPPORTED_PACKAGE",
        message: `Package "${depId}" is not in the curated zero-egress sandbox registry.`,
      });
    } else if (!installedIds.has(spec.id)) {
      installedIds.add(spec.id);
      packages.push({ id: spec.id, name: spec.name, version: spec.version, globalName: spec.globalName });
    }
  }
  if (packages.length > WORKSPACE_OS_LIMITS.maxPackages) {
    diagnostics.push({
      severity: "error",
      file: "package.json",
      code: "TOO_MANY_PACKAGES",
      message: `Declared ${packages.length} curated packages; maximum allowed is ${WORKSPACE_OS_LIMITS.maxPackages}.`,
    });
  }

  const fonts = [];
  for (const rawFont of pkg.fonts || []) {
    const f = resolveCuratedFont(rawFont);
    if (f) {
      fonts.push({ id: f.id, family: f.family, cssVar: f.cssVar });
    } else {
      diagnostics.push({
        severity: "warning",
        file: "package.json",
        code: "UNSUPPORTED_FONT",
        message: `Font "${rawFont}" is not in the curated self-hosted typography registry.`,
      });
    }
  }

  // Build local @workspace/* aliases
  const aliases = {};
  for (const [aliasName, targetPath] of Object.entries(pkg.aliases || {})) {
    const norm = normalizeWorkspacePath(targetPath);
    if (norm) aliases[aliasName] = norm;
  }
  for (const p of Object.keys(files)) {
    const m = /^(?:bpw|src)\/packages\/([a-zA-Z0-9._-]+)\/index\.(?:tsx?|jsx?)$/.exec(p);
    if (m && m[1]) {
      const key = `@workspace/${m[1]}`;
      if (!aliases[key]) aliases[key] = p;
    }
    if (p === "bpw/knowledge-graph/bkn.ts" && !aliases["@workspace/bkn"]) {
      aliases["@workspace/bkn"] = p;
    }
  }

  // Check static import resolution across code files
  for (const [filePath, content] of Object.entries(files)) {
    const lower = filePath.toLowerCase();
    if (!lower.endsWith(".ts") && !lower.endsWith(".tsx") && !lower.endsWith(".js") && !lower.endsWith(".jsx")) {
      continue;
    }
    const specs = extractImportSpecifiers(content);
    for (const { spec, index } of specs) {
      if (FIRST_PARTY_MODULE_SET.has(spec)) continue;
      if (spec.startsWith(".")) {
        const resolved = resolveRelativePath(filePath, spec, files);
        if (!resolved) {
          diagnostics.push({
            severity: "error",
            file: filePath,
            line: findLineNumber(content, index),
            code: "UNRESOLVED_IMPORT",
            message: `Cannot resolve relative import "${spec}" from "${filePath}".`,
          });
        }
        continue;
      }
      if (spec.startsWith("@workspace/")) {
        const target = aliases[spec];
        if (!target || !Object.prototype.hasOwnProperty.call(files, target)) {
          diagnostics.push({
            severity: "error",
            file: filePath,
            line: findLineNumber(content, index),
            code: "UNRESOLVED_LOCAL_PACKAGE",
            message: `Local package "${spec}" is not mapped to an existing file in package.json aliases or src/packages/.`,
          });
        }
        continue;
      }
      const curated = resolveCuratedPackage(spec);
      if (curated) {
        if (!installedIds.has(curated.id)) {
          diagnostics.push({
            severity: "error",
            file: filePath,
            line: findLineNumber(content, index),
            code: "PACKAGE_NOT_INSTALLED",
            message: `Package "${curated.id}" is imported in "${filePath}" but not listed in package.json dependencies.`,
          });
        }
        continue;
      }
      diagnostics.push({
        severity: "error",
        file: filePath,
        line: findLineNumber(content, index),
        code: "UNSUPPORTED_IMPORT",
        message: `Import "${spec}" is not an allowed platform, local @workspace/*, or curated sandbox package.`,
      });
    }
  }

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warningCount = diagnostics.filter((d) => d.severity === "warning").length;

  return {
    ok: errorCount === 0,
    entryModule,
    fileCount,
    errorCount,
    warningCount,
    diagnostics,
    packageJson: pkg,
    packages,
    fonts,
    aliases,
    compileMs: Math.max(1, Date.now() - startedAt),
  };
}

export function applyWorkspacePatchOperations(baseFiles, operations) {
  const nextFiles = { ...baseFiles };
  const touched = new Set();
  const deleted = new Set();
  const errors = [];

  for (const op of Array.isArray(operations) ? operations : []) {
    if (!op || typeof op !== "object") {
      errors.push("Invalid patch operation (must be an object).");
      continue;
    }
    if (op.op === "write") {
      const norm = normalizeWorkspacePath(op.path);
      if (!norm) {
        errors.push(`Invalid file path "${op.path}"`);
        continue;
      }
      nextFiles[norm] = typeof op.content === "string" ? op.content : String(op.content ?? "");
      touched.add(norm);
      deleted.delete(norm);
      continue;
    }
    if (op.op === "patch") {
      const norm = normalizeWorkspacePath(op.path);
      if (!norm) {
        errors.push(`Invalid file path "${op.path}"`);
        continue;
      }
      const existing = nextFiles[norm];
      if (typeof existing !== "string") {
        errors.push(`Cannot patch missing file "${norm}"`);
        continue;
      }
      if (typeof op.find !== "string" || !op.find) {
        errors.push(`Patch on "${norm}" requires a non-empty "find" string`);
        continue;
      }
      if (!existing.includes(op.find)) {
        errors.push(`Patch find target not found in "${norm}"`);
        continue;
      }
      nextFiles[norm] = existing.replace(op.find, typeof op.replace === "string" ? op.replace : "");
      touched.add(norm);
      continue;
    }
    if (op.op === "delete") {
      const norm = normalizeWorkspacePath(op.path);
      if (!norm) {
        errors.push(`Invalid file path "${op.path}"`);
        continue;
      }
      if (norm === "package.json" || norm === BPW_MANIFEST_PATH || norm === BPW_ENTRY_PATH) {
        errors.push(`Cannot delete protected core file ${norm}`);
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(nextFiles, norm)) {
        delete nextFiles[norm];
        deleted.add(norm);
        touched.delete(norm);
      }
      continue;
    }
    if (op.op === "install_package" || op.op === "remove_package") {
      const pkgId = String(op.packageId || op.package_id || "").trim();
      if (!pkgId) {
        errors.push(`Operation "${op.op}" requires packageId`);
        continue;
      }
      const parsed = parseWorkspacePackageJson(nextFiles);
      const pkg = parsed.ok ? { ...parsed.pkg } : { ...parsed.fallback };
      const deps = { ...(pkg.dependencies || {}) };
      if (op.op === "install_package") {
        const spec = resolveCuratedPackage(pkgId);
        if (!spec) {
          errors.push(`Curated package "${pkgId}" is not available in the zero-egress sandbox registry.`);
          continue;
        }
        deps[spec.id] = spec.version;
      } else {
        const spec = resolveCuratedPackage(pkgId);
        delete deps[spec ? spec.id : pkgId];
      }
      pkg.dependencies = deps;
      nextFiles[parsed.manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
      touched.add(parsed.manifestPath);
      continue;
    }
    errors.push(`Unsupported operation "${op.op}"`);
  }

  return {
    ok: errors.length === 0,
    files: nextFiles,
    touchedPaths: Array.from(touched),
    deletedPaths: Array.from(deleted),
    errors,
  };
}

export function slugifyLocalPackageName(rawName) {
  const stripped = String(rawName || "")
    .trim()
    .replace(/^@workspace\//i, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return stripped || "";
}

export function createLocalPackageScaffold(rawName, customContent, files = null) {
  const slug = slugifyLocalPackageName(rawName);
  if (!slug) {
    throw new Error("Provide a valid local package name (e.g., 'streaks' or '@workspace/streaks').");
  }
  const alias = `@workspace/${slug}`;
  const isLegacy = files && !Object.keys(files).some((k) => k.startsWith("bpw/")) && Object.keys(files).length > 0;
  const filePath = isLegacy ? `src/packages/${slug}/index.ts` : `bpw/packages/${slug}/index.ts`;
  const camel = slug.replace(/-([a-z0-9])/g, (_, ch) => ch.toUpperCase());
  const content =
    typeof customContent === "string" && customContent.trim()
      ? customContent
      : [
          `/** Local editable workspace package: ${alias} */`,
          `export function ${camel}Summary(label: string, count: number): string {`,
          `  return \`\${label}: \${count}\`;`,
          `}`,
          ``,
        ].join("\n");
  return { slug, alias, filePath, content };
}

export function listWorkspacePackageInventory(files, query = "", category = "") {
  const parsed = parseWorkspacePackageJson(files);
  const pkg = parsed.ok ? parsed.pkg : parsed.fallback;
  const q = String(query || "").trim().toLowerCase();
  const cat = String(category || "").trim().toLowerCase();

  const localPackages = [];
  const seenAliases = new Set();
  for (const [alias, targetPath] of Object.entries(pkg.aliases || {})) {
    seenAliases.add(alias);
    localPackages.push({
      alias,
      path: targetPath,
      exists: Object.prototype.hasOwnProperty.call(files, targetPath),
    });
  }
  for (const p of Object.keys(files)) {
    const m = /^(?:bpw|src)\/packages\/([a-zA-Z0-9._-]+)\/index\.(?:tsx?|jsx?)$/.exec(p);
    if (m && m[1]) {
      const alias = `@workspace/${m[1]}`;
      if (!seenAliases.has(alias)) {
        seenAliases.add(alias);
        localPackages.push({ alias, path: p, exists: true });
      }
    }
  }

  const installedIds = new Set();
  const installedPackages = [];
  for (const [depId, version] of Object.entries(pkg.dependencies || {})) {
    if (FIRST_PARTY_MODULE_SET.has(depId) || depId.startsWith("@workspace/")) continue;
    const spec = resolveCuratedPackage(depId);
    const id = spec ? spec.id : depId;
    if (installedIds.has(id)) continue;
    installedIds.add(id);
    installedPackages.push({
      id,
      name: spec ? spec.name : depId,
      version: spec ? spec.version : String(version),
      category: spec ? spec.category : "custom",
      globalName: spec ? spec.globalName : null,
    });
  }

  const installedFontIds = new Set((pkg.fonts || []).map((f) => {
    const spec = resolveCuratedFont(f);
    return spec ? spec.id : String(f).toLowerCase();
  }));
  const installedFonts = CURATED_SANDBOX_FONTS.filter((f) => installedFontIds.has(f.id)).map((f) => ({
    id: f.id,
    family: f.family,
    category: f.category,
    cssVar: f.cssVar,
  }));

  const catalog = CURATED_SANDBOX_PACKAGES.filter((item) => {
    if (cat && item.category.toLowerCase() !== cat) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  }).map((item) => ({
    id: item.id,
    name: item.name,
    version: item.version,
    category: item.category,
    globalName: item.globalName,
    description: item.description,
    installed: installedIds.has(item.id),
  }));

  const fontCatalog = CURATED_SANDBOX_FONTS.map((f) => ({
    id: f.id,
    family: f.family,
    category: f.category,
    cssVar: f.cssVar,
    description: f.description,
    installed: installedFontIds.has(f.id),
  }));

  return {
    kernel_packages: KERNEL_SDK_PACKAGES.map((k) => ({ ...k })),
    local_packages: localPackages,
    installed_packages: installedPackages,
    installed_fonts: installedFonts,
    catalog,
    font_catalog: fontCatalog,
  };
}

export function createStarterWorkspaceFiles(workspaceName = "Blueprint Workspace", options = {}) {
  const safeName = String(workspaceName || "Blueprint Workspace").trim() || "Blueprint Workspace";
  const manifest = {
    schemaVersion: 2,
    rootDir: BPW_ROOT_DIR,
    ...(options?.workspaceId ? { workspaceId: options.workspaceId } : {}),
    name: safeName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "blueprint-workspace",
    version: "0.2.0",
    description: `${safeName} — Portable Blueprint Workspace OS repository (bpw/)`,
    entry: BPW_ENTRY_PATH,
    dependencies: {
      "@blueprint-nexus/bkn": "workspace:*",
      "@blueprint-nexus/ui": "workspace:*",
      "@blueprint-nexus/shell": "workspace:*",
      "@blueprint-nexus/agents": "workspace:*",
    },
    aliases: {
      "@workspace/kit": "bpw/packages/workspace-kit/index.ts",
      "@workspace/bkn": "bpw/knowledge-graph/bkn.ts",
    },
    fonts: [],
    sync: {
      includeGraph: true,
      mode: "bidirectional",
    },
  };

  return {
    [BPW_MANIFEST_PATH]: `${JSON.stringify(manifest, null, 2)}\n`,
    "bpw/knowledge-graph/bkn.ts": `export { useBknGraph, useBknVariables, useBknVariable, mutateVariable, createNode, updateNode, deleteNode, linkNodes, queryNodes } from "@blueprint-nexus/bkn";\n`,
    "bpw/packages/workspace-kit/index.ts": `export function formatProgress(value: number, target?: number): string {\n  if (!target || target <= 0) return String(value);\n  const pct = Math.min(100, Math.round((value / target) * 100));\n  return \`\${value} / \${target} (\${pct}%)\`;\n}\n`,
    "bpw/styles/workspace.css": `.ws-root {\n  display: flex;\n  height: 100%;\n  background: var(--bg);\n  color: var(--text-primary);\n}\n`,
    [BPW_ENTRY_PATH]: [
      `import React from "react";`,
      `import { useBknGraph, useBknVariables } from "@workspace/bkn";`,
      `import { Badge, Button, Card, Stack } from "@blueprint-nexus/ui";`,
      `import { WorkspaceShell, openWorkspaceStudio } from "@blueprint-nexus/shell";`,
      `import { formatProgress } from "@workspace/kit";`,
      `import "../styles/workspace.css";`,
      ``,
      `export default function Workspace() {`,
      `  const { workspaceName, nodes, mutateVariable } = useBknGraph();`,
      `  const variables = useBknVariables();`,
      ``,
      `  return (`,
      `    <WorkspaceShell>`,
      `      <div className="blueprint-grid" style={{ flex: 1, padding: 24, overflow: "auto" }}>`,
      `        <Stack gap={16}>`,
      `          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>`,
      `            <div>`,
      `              <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{workspaceName}</h1>`,
      `              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{nodes.length} graph nodes</span>`,
      `            </div>`,
      `            <Button variant="primary" size="sm" onClick={() => openWorkspaceStudio("code")}>`,
      `              Open Code`,
      `            </Button>`,
      `          </div>`,
      `          {variables.map((v) => (`,
      `            <Card key={v.uuid} style={{ padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>`,
      `              <div>`,
      `                <div style={{ fontSize: 13, fontWeight: 600 }}>{v.name}</div>`,
      `                <Badge>{formatProgress(Number(v.value ?? 0), v.target)}</Badge>`,
      `              </div>`,
      `              <Button size="sm" variant="primary" onClick={() => mutateVariable(v.name, "increment", 1)}>+1</Button>`,
      `            </Card>`,
      `          ))}`,
      `        </Stack>`,
      `      </div>`,
      `    </WorkspaceShell>`,
      `  );`,
      `}`,
      ``,
    ].join("\n"),
  };
}
