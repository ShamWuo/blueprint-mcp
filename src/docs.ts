/**
 * Centralized AI-agent documentation exposed by the Blueprint MCP server via:
 * - `initialize.instructions` (server-level orientation on connect)
 * - `resources/list` + `resources/read` (`blueprint://docs/*` markdown guides)
 *
 * Kept in one pure module and serialized into `bin/tool-contract.json` so both
 * the hosted HTTP handler (`src/handler.ts`) and the stdio server
 * (`bin/blueprint-mcp.js`) expose identical, up-to-date agent guidance.
 */

export interface MCPDocResource {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  text: string;
}

export const MCP_SERVER_INSTRUCTIONS = [
  "Blueprint Nexus (BKN) is a reactive epistemic Knowledge Graph + editable multi-file Workspace OS.",
  "1. ORIENTATION & SAFETY: Call `bkn_get_workspace_context` or `bkn_query_graph` first to inspect existing nodes, rules, decisions, variables, and pages. Before editing code or architecture, call `bkn_check_blast_radius` on the target file/entity to inspect governing Rules and active Decisions.",
  "2. GRAPH & REACTIVE STATE: Use `bkn_apply_patch` for batch node+edge creation, `bkn_create_node` for single nodes (labels: Rule, Decision, Insight, Concept, Goal, Task, Resource, Signal; node_class: entity, variable, file, document), and `bkn_mutate_variable` to increment/decrement/set/toggle/reset Variable nodes (which automatically fire `triggers` / `when_true` / `when_false` reactive edges).",
  "3. EDITABLE WORKSPACE OS (MULTI-FILE TYPESCRIPT/REACT): Every workspace has a full editable codebase (`package.json`, `src/Workspace.tsx`, `src/shell/*`, `src/surfaces/*`, `src/packages/*`, `src/styles/workspace.css`) built on platform `@blueprint-nexus/*` Kernel SDKs (no Tailwind CSS — style with `@blueprint-nexus/ui` and `src/styles/workspace.css` semantic tokens). Use `bkn_workspace_get_repo` to inspect files, `bkn_workspace_apply_patch` for atomic multi-file patches or hosted DeepSeek V4.1 Flash AI Architect edits, `bkn_workspace_validate` to compile/check security guardrails, `bkn_workspace_packages` to manage curated zero-egress libraries, fonts, and local `@workspace/*` packages, and `bkn_workspace_list_snapshots` / `bkn_workspace_restore_snapshot` for LKG Safe-Mode recovery. Read `blueprint://docs/workspace-os-sdk` before editing Workspace OS code.",
  "4. STANDALONE PAGES & SIDEBARS: `bkn_create_page`, `bkn_update_page`, and `bkn_set_sidebar` support TWO modes: (a) DIRECT CODE MODE — pass `html` (+ optional `css`, `js`) and OMIT `prompt` to persist your own HTML/CSS/Safe-JS immediately with zero server AI latency; (b) AI ARCHITECT MODE — pass `prompt` without `html`/`template_id` to have Blueprint's hosted View/Sidebar Architect generate it. Note: Standalone Pages/Sidebars run in a zero-egress sandbox with NO Tailwind CSS — write explicit CSS in `css` using semantic tokens and `.ws-*` design kit classes.",
  "5. READ THE SDK DOCS BEFORE WRITING UI CODE: Read MCP resources `blueprint://docs/workspace-os-sdk` (Workspace OS React/TSX SDK), `blueprint://docs/pages-and-sidebars-sdk` (HTML/CSS `window.nexus` SDK), and `blueprint://docs/bkn-graph-guide` (BKN graph & verification contract patterns).",
].join("\n");

export const PAGES_AND_SIDEBARS_SDK_DOC = `# Blueprint Nexus: Workspace Pages & Sidebars SDK

Use this reference when authoring custom HTML, CSS, and Safe Sandboxed JS via \`bkn_create_page\`, \`bkn_update_page\`, or \`bkn_set_sidebar\`.

---

## 1. Direct Code Mode vs. AI Architect Mode

- **Direct Code Mode (Fast, deterministic):** Pass \`html\` (plus optional \`css\` and \`js\`) and **omit \`prompt\`**. Your code is validated and saved immediately with no server-side AI generation.
- **AI Architect Mode (Hosted server only):** Pass \`prompt\` and omit \`html\` and \`template_id\`. Blueprint's hosted View/Sidebar Architect generates a validated HTML+CSS+JS view grounded in live workspace graph entities.

---

## 2. Sandbox & Security Guardrails (Validation Fails on Violation)

- **Forbidden in \`html\`:** \`<script>\`, \`<style>\`, \`<!DOCTYPE>\`, \`<html>\`, \`<head>\`, \`<body>\`, \`<iframe>\`, \`<object>\`, \`<embed>\`, \`<link>\`, \`<meta>\`, \`javascript:\` URLs, and inline event handlers (\`onclick=\`, \`onload=\`, \`onchange=\`, \`onsubmit=\`, etc.).
  - Put styles in \`css\` and interactive logic in \`js\` (using \`addEventListener\` or declarative \`data-nexus-*\` attributes).
- **Forbidden in \`css\`:** \`@import\` or remote \`url(https://...)\`.
- **Forbidden in \`js\`:** Your \`js\` runs inside an **opaque-origin, network-zero iframe** (no cookies, no parent DOM, no browser modals). Never call \`eval\`, the \`Function\` constructor, \`fetch\`, \`XMLHttpRequest\`, \`WebSocket\`, \`alert\`, \`confirm\`, \`prompt\`, \`document.cookie\`, \`localStorage\`, \`sessionStorage\`, \`window.open\`, or \`window.top\`.
  - Use \`window.nexus.http.*\` for HTTPS requests, \`window.nexus.state.*\` for persistence, and \`window.nexus.ui.toast()\` / \`window.nexus.ui.confirm()\` for UI feedback.

---

## 3. Styling Rules: No Tailwind CSS & Semantic CSS Tokens Only

- **No Tailwind CSS:** The zero-egress sandbox (\`connect-src 'none'\`) does **not** load Tailwind CSS or external CDNs like \`cdn.tailwindcss.com\`. Tailwind utility classes (e.g., \`flex\`, \`gap-4\`, \`p-6\`, \`bg-slate-900\`, \`text-white\`) will render **unstyled** unless you define them yourself. Always write explicit CSS rules in the \`css\` parameter or use the built-in \`.ws-*\` classes below.
- **Zero Hardcoded Colors:** Hardcoded \`#hex\`, \`rgb()/rgba()\`, \`hsl()/hsla()\`, or named colors (\`white\`, \`black\`, \`blue\`, \`red\`) outside \`box-shadow\` **fail validation**. Always use Blueprint semantic CSS variables (without hex fallbacks inside \`var(...)\`):

- **Surfaces & Borders:** \`var(--bg)\`, \`var(--surface)\`, \`var(--surface-hover)\`, \`var(--surface-elevated)\`, \`var(--border)\`, \`var(--border-subtle)\`, \`var(--border-strong)\`, \`var(--form-field-bg)\`, \`var(--form-field-border)\`
- **Accent & Contrast:** \`var(--accent)\`, \`var(--accent-hover)\`, \`var(--accent-fg)\`, \`var(--on-accent)\`
- **Text:** \`var(--text-primary)\`, \`var(--text-secondary)\`, \`var(--text-muted)\`, \`var(--text-subtle)\`, \`var(--text-faint)\`
- **Status Accents:** \`var(--fg-emerald-400)\`, \`var(--fg-amber-400)\`, \`var(--fg-rose-400)\`, \`var(--fg-blue-400)\`, \`var(--fg-purple-400)\`

---

## 4. Built-in Design Kit & Icons

- **Page Shells:** \`.ws-view\` (full-width scrollable dashboard/hub, \`max-width: 1600px\`) + \`.ws-view-header\`, or \`.ws-app\` (full-viewport app shell) + \`.ws-app-split\`, or \`.ws-canvas\` (freeform canvas).
- **Components:** \`.ws-card\`, \`.ws-btn\`, \`.ws-btn-primary\`, \`.ws-input\`, \`.ws-chip\`, \`.ws-chip-accent\`, \`.ws-progress-track\`, \`.ws-progress-fill\`, \`.ws-modal\`, \`.ws-prose\`.
- **Sidebar Classes:** \`.ws-sb\` (container), \`.ws-sb-btn\`, \`.ws-sb-btn-label\`, \`.ws-sb-badge\`.
- **Lucide Icons:** Emit \`<i data-lucide="file-text"></i>\` (or \`<i data-ws-icon="layout-grid"></i>\`) in HTML or JS \`innerHTML\` — auto-hydrated to crisp inline SVGs.

---

## 5. Declarative Host Bindings (Zero-JS or Alongside JS)

- **Scalar text:** \`<span data-bkn-bind="var:pushups.value">0</span>\`
  - Also supports: \`.target\`, \`.unit\`, \`.percent\`, \`count:Task\`, \`graph.nodeCount\`, \`graph.edgeCount\`, \`docs.count\`, \`docs.folderCount\`, \`workspace.name\`, \`<span data-vm-bind="status">ready</span>\` (\`fileCount\`, \`activeAgentCount\`, \`provider\`).
- **Repeaters:** \`<div data-bkn-repeat="label:Task|limit:20"><div>{{name}} ({{status}})</div></div>\`
  - Sources: \`variables\`, \`docs\`, \`pages\`, \`label:Task\`, \`label:Goal\`, \`label:Concept\`, \`resurface\`, \`tensions\`.
  - Placeholders: \`{{name}}\`, \`{{title}}\`, \`{{label}}\`, \`{{summary}}\`, \`{{preview}}\`, \`{{status}}\`, \`{{value}}\`, \`{{unit}}\`, \`{{target}}\`, \`{{percent}}\`, \`{{uuid}}\`, \`{{id}}\`.
  - Empty state: \`data-bkn-empty="No tasks yet"\`.
- **Click actions:**
  - \`data-nexus-nav="graph"\` | \`"pages"\` | \`"documents"\` | \`"chats"\` | \`"node:<uuid>"\` | \`"page:<uuidOrTitle>"\`
  - \`data-nexus-mutate="var:<slugOrUuid>:increment:1"\` (or \`decrement\`, \`set\`, \`toggle\`, \`reset\`)
  - \`data-nexus-action="agent.prompt:Summarize open tasks"\`
- **Forms & Client Filtering:**
  - \`<form data-nexus-submit="bkn.upsert_node:Task">\` or \`data-nexus-submit="var.increment:daily-pushups"\`
  - \`data-nexus-filter-input="group"\` + \`data-nexus-filter-list="group"\`, \`data-nexus-persist="unique-key"\`
- **Host Widgets:**
  - \`<nexus-timer mode="countdown" duration="1500" label="Deep Work" log-var="focus-minutes" log-unit="minutes" auto-log="true"></nexus-timer>\`
  - \`<nexus-clock format="datetime" label="Clock"></nexus-clock>\`
  - \`<nexus-vm-preview port="3000" path="/" height="460"></nexus-vm-preview>\`

---

## 6. \`window.nexus\` JavaScript SDK

### Graph (\`nexus.graph\`)
- \`nexus.graph.getNodes(label?)\` — **synchronous** array of \`{ uuid, name, label, summary, status, slug, value, target, unit, properties }\`
- \`nexus.graph.getVariables()\` — **synchronous** array of Variable nodes (\`v.slug\`, \`v.value\`, \`v.target\`, \`v.unit\`, \`v.properties.current_value\`)
- \`nexus.graph.getEdges(type?)\` — **synchronous** array of \`{ source_uuid, target_uuid, type, properties }\`
- \`nexus.graph.onUpdate((snapshot) => { ... })\` — live callback on graph updates
- \`await nexus.graph.mutateVariable(slugOrUuid, "increment"|"decrement"|"set"|"toggle"|"reset", { amount?, value?, unit? })\`
- \`await nexus.graph.upsertNode({ name, label, description, properties })\`
- \`await nexus.graph.linkNodes(sourceUuid, targetUuid, type?, snippet?)\`
- \`await nexus.graph.deleteNode(uuid)\`
- \`await nexus.graph.resetDay()\`

### Pages & Documents (\`nexus.pages\`, \`nexus.docs\`)
- \`nexus.pages.list()\` — **synchronous** array of \`{ id, title, icon, slug }\`
- \`nexus.pages.get(idOrTitle)\` — **synchronous** page lookup
- \`nexus.docs.list()\` — **synchronous** array of \`{ id, title, isFolder, parentId, pinned, slug, tags, preview, contentHtml, contentMarkdown, createdAt, updatedAt }\`
- \`nexus.docs.get(idOrSlug)\`
- \`await nexus.docs.create({ title, content?, isFolder?, parentId?, tags? })\`
- \`await nexus.docs.update(id, { title?, content?, parentId?, pinned?, tags? })\`
- \`await nexus.docs.delete(id)\`
- \`nexus.docs.onUpdate((docs) => { ... })\`
- \`nexus.docs.getActiveId()\` / \`await nexus.docs.setActive(id | null)\` / \`nexus.docs.onActiveChange((docId) => { ... })\`

### State & Cross-View Event Bus (\`nexus.state\`, \`nexus.bus\`)
- \`await nexus.state.get(key)\` / \`await nexus.state.set(key, value)\` — per-view persistent state (up to 512KB)
- \`await nexus.state.getShared(key)\` / \`await nexus.state.setShared(key, value)\` / \`nexus.state.onSharedChange(({ key, value }) => { ... })\` — synced live between Sidebar & Pages
- \`nexus.bus.emit(channel, data)\` / \`nexus.bus.on(channel, (data) => { ... })\` — real-time cross-view event bus

### Navigation & UI (\`nexus.nav\`, \`nexus.ui\`, \`nexus.icons\`, \`nexus.charts\`, \`nexus.markdown\`)
- \`nexus.nav.go("graph" | "pages" | "documents" | "chats" | "node:<uuid>" | "page:<uuidOrTitle>")\`
- \`nexus.nav.getActiveRoute()\`
- \`nexus.ui.toast(message)\`
- \`await nexus.ui.confirm(message, { title?, confirmLabel?, cancelLabel? })\`
- \`nexus.ui.chime("done" | "tick" | "alert")\`
- \`await nexus.ui.copy(text)\` — clipboard copy
- \`await nexus.ui.download({ filename, content, mimeType })\`
- \`nexus.icons.svg(name, size)\` — returns raw \`<svg>...</svg>\` HTML string
- \`nexus.charts.bar(items, { width?, height? })\` / \`nexus.charts.sparkline(values, { width?, height? })\` — returns SVG strings
- \`nexus.markdown.toHtml(md)\` / \`nexus.markdown.fromHtml(elOrHtml)\` / \`nexus.markdown.toLatex(title, md)\`

### AI, Workspace Operations, HTTP & Integrations
- \`await nexus.agent.ask(prompt)\` — user-triggered prompt to Nexus AI (only invoke on explicit click/submit)
- \`await nexus.ai.complete(prompt, { systemPrompt?, json?, maxTokens? })\` — returns \`{ ok, text, json }\`
- \`await nexus.workspace.listOperations()\` / \`await nexus.workspace.run(operationId, params)\`
- \`await nexus.http.get(url, { headers?, timeoutMs? })\` / \`await nexus.http.post(url, body, { headers?, timeoutMs? })\` / \`await nexus.http.request({ url, method?, headers?, body?, timeoutMs? })\` — SSRF-safe server proxy returning \`{ ok, status, statusText, contentType, json, text }\`
- \`await nexus.integrations.list(query?)\` / \`await nexus.integrations.run(action, params?, { connectionId? })\`
- \`await nexus.sandbox.runScript({ code?, scriptPath?, inputs? })\`
- \`await nexus.blueprint.searchWorkspaces(opts)\` / \`getWorkspacePreview(id)\` / \`forkWorkspace(id, opts)\` / \`openWorkspace(id, view)\` / \`listTemplates(query?)\`
- \`nexus.packages.list()\` / \`nexus.packages.has(id)\` — inspect preloaded curated sandbox packages

## 5. Curated Zero-Egress Sandbox Packages & Typography Packs
Pass \`packages: [...]\` (max 6) and/or \`fonts: [...]\` (max 3) to \`bkn_create_page\` or \`bkn_update_page\`. All assets are served from Blueprint's own origin (\`/api/sandbox-libs/*\`, \`/api/sandbox-fonts/*\`) with \`connect-src 'none'\` preserved:
- **Data Viz:** \`chart.js\` (\`Chart\`), \`d3\` (\`d3\`), \`echarts\` (\`echarts\`)
- **Motion:** \`gsap\` (\`gsap\`), \`animejs\` (\`anime\`)
- **3D & Canvas:** \`three\` (\`THREE\`), \`roughjs\` (\`rough\`), \`canvas-confetti\` (\`confetti\`)
- **Math, Diagrams & Code:** \`katex\` (\`katex\`), \`mermaid\` (\`mermaid\`), \`prismjs\` (\`Prism\`), \`marked\` (\`marked\`)
- **Physics & Audio:** \`matter-js\` (\`Matter\`), \`tone\` (\`Tone\`)
- **Typography Packs:** \`instrument-serif\` (\`--font-display\`), \`newsreader\` (\`--font-serif\`), \`fraunces\` (\`--font-display\`), \`space-grotesk\` (\`--font-display\`), \`syne\` (\`--font-display\`), \`ibm-plex-mono\` (\`--font-mono\`)

## 6. Visual Feedback Loop (\`bkn_preview_page\`) & Anti-Slop Craft
- After creating or updating a page, call \`bkn_preview_page({ page_id })\` (or pass inline \`html\`/\`css\`/\`js\`/\`packages\`/\`fonts\`) to inspect rendered PNG screenshots, horizontal overflow, clipped elements, zero-size canvases, loaded package globals, and runtime errors.
- Avoid the generic AI dashboard template (4-KPI bento + bordered 2-column card stack + pulsing LIVE dots + micro-dot grids). Choose an intentional compositional mode: Editorial Broadsheet, Swiss Typographic Index, Split-Pane Workbench (\`.ws-app\`), or Spatial Canvas (\`.ws-canvas\`).
`;

export const BKN_GRAPH_AND_REACTIVE_GUIDE_DOC = `# Blueprint Knowledge Network (BKN): Graph, Variables & Verification Guide

## 1. Node Taxonomy
- **Epistemic Labels:** \`Rule\`, \`Decision\`, \`Insight\`, \`Concept\`
- **Execution Labels:** \`Goal\`, \`Task\`, \`Resource\`, \`Signal\`
- **Operational \`node_class\`:**
  - \`entity\` (default): passive concept, rule, decision, task, or goal
  - \`variable\`: stateful counter/toggle/metric mutated via \`bkn_mutate_variable\`
  - \`file\`: codebase file node linked to architecture rules/decisions
  - \`document\`: rich-text workspace document

## 2. Typed & Reactive Edges (\`bkn_link_nodes\`, \`bkn_apply_patch\`)
- **Governance & Architecture:** \`governs\`, \`decided_by\`, \`supports\`, \`conflicts_with\`, \`implements\`, \`supersedes\`, \`aligns\`, \`requires\`, \`blocks\`, \`references\`
- **Reactive Logic:** \`triggers\`, \`when_true\`, \`when_false\` (evaluated automatically when a connected Variable node is mutated via \`bkn_mutate_variable\`)

## 3. Executable Verification Contracts (\`verification\` on \`bkn_create_node\` / \`bkn_apply_patch\`)
Attach runnable checks to \`Rule\` or \`Decision\` nodes and execute them with \`bkn_verify_node\` or \`bkn_verify_workspace\`:
- \`command\`: shell command (e.g. \`npm run typecheck\`)
- \`file_pattern\`: regex/substring invariant across matching files
- \`http\`: HTTP endpoint health/status check
- \`eval\`: JS expression check
- \`composite\`: array of sub-specs

## 4. Pre-Edit Safety (\`bkn_check_blast_radius\`)
Before editing a file, schema, or module, call \`bkn_check_blast_radius({ target: "path/or/entity" })\` to retrieve 1–2 hop governing \`Rule\`s, active \`Decision\`s, superseded ADRs, and impacted downstream nodes. Unratified provisional proposals are quarantined by default (\`include_provisional: false\`).
`;

export const WORKSPACE_OS_SDK_DOC = `# Blueprint Workspace OS: Full-Workspace TypeScript & React SDK

Use this reference when inspecting, patching, validating, or extending an editable Blueprint Workspace OS repository via \`bkn_workspace_get_repo\`, \`bkn_workspace_apply_patch\`, \`bkn_workspace_validate\`, \`bkn_workspace_packages\`, \`bkn_workspace_list_snapshots\`, and \`bkn_workspace_restore_snapshot\` (or \`workspace-os/<path>\` paths on \`bkn_*_file\`).

---

## 1. Repository Anatomy & Limits

A Workspace OS repo is a real multi-file TypeScript/React codebase compiled in-memory with Sucrase and executed inside a zero-egress opaque-origin iframe (\`connect-src 'none'\`) backed by Last-Known-Good (LKG) Safe-Mode recovery:

- \`package.json\` — Workspace manifest (\`name\`, \`version\`, \`entry\`, \`dependencies\`, \`aliases\`, \`fonts\`)
- \`src/Workspace.tsx\` — Root React entry component (default export)
- \`src/shell/FrontierSidebar.tsx\` — Editable Blueprint Frontier sidebar (42px icon rail + Home / Pages / Goals tabs + live inline trackers)
- \`src/surfaces/\` — Editable workspace surfaces (\`KnowledgeGraphSurface.tsx\`, \`AgentCockpitSurface.tsx\`, \`DocumentsSurface.tsx\`, \`PagesSurface.tsx\`, or custom surfaces)
- \`src/packages/<name>/index.ts\` — Local editable packages registered under \`aliases\` in \`package.json\` and imported as \`@workspace/<name>\`
- \`src/styles/workspace.css\` — Custom CSS using Blueprint semantic design tokens ONLY

**Limits:** Max 80 files, max 120 KB per file, max 1.2 MB total, max 6 curated sandbox packages, max 3 curated font packs. Allowed extensions: \`.ts\`, \`.tsx\`, \`.js\`, \`.jsx\`, \`.css\`, \`.json\`, \`.md\`.

---

## 2. First-Party Platform Packages (\`@blueprint-nexus/*\`)

Always available with zero installation:

### \`react\`, \`react-dom\`, \`react-dom/client\`
Standard React 18 hooks (\`useState\`, \`useEffect\`, \`useMemo\`, \`useCallback\`, \`useRef\`).

### \`@blueprint-nexus/bkn\`
Reactive Knowledge Graph hooks and mutations synced live with the host workspace:
- \`useBknGraph()\` — \`{ workspaceName, nodes, edges, mutateVariable, createNode, linkNodes, queryNodes }\`
- \`useBknVariables()\` — live array of Variable nodes (\`{ uuid, name, value, target, unit, properties }\`)
- \`useBknVariable(nameOrUuid)\` — single Variable lookup
- \`mutateVariable(target, "increment"|"decrement"|"set"|"toggle"|"reset", amount?)\`
- \`createNode({ name, label, properties })\`
- \`linkNodes({ sourceUuid, targetUuid, type })\`
- \`queryNodes({ label?, nodeClass?, search? })\`

### \`@blueprint-nexus/ui\`
Opaque-first matte Blueprint UI primitives driven by live Dark/Light CSS tokens:
- Layout & containers: \`Surface\`, \`Card\`, \`Stack\`, \`Row\`, \`Grid\`, \`EmptyState\`
- Controls & displays: \`Button\` (\`variant: "default"|"primary"|"ghost"\`, \`size: "sm"|"icon"\`), \`Badge\` (\`variant: "default"|"accent"\`), \`Input\`, \`Textarea\`, \`ProgressBar\`, \`BottomExecutionPill\`
- Branding & icons: \`BlueprintCubeLogo\`, \`Icon\` (\`home\`, \`flame\`, \`graph\`, \`file\`, \`plus\`, \`minus\`, \`check\`, \`sparkles\`, \`layers\`, \`code\`, \`rotate\`, \`folder\`, \`zap\`, \`activity\`, \`compass\`, \`settings\`, \`arrowUpRight\`, \`chevronDown\`)

### \`@blueprint-nexus/shell\`
Composable workspace shell & host studio hooks:
- \`WorkspaceShell\`, \`SidebarFrame\`, \`TopBarFrame\`, \`SectionGroup\`, \`NavItem\`, \`NativeSurfaceCard\`
- \`requestNativeSurface("graph" | "cockpit" | "documents" | "settings" | "integrations")\`
- \`openWorkspaceStudio("code" | "split" | "ai" | "packages" | "snapshots")\`

### \`@blueprint-nexus/agents\`
Documents, scoped persistence, Nexus AI, and UI utilities:
- \`useWorkspaceDocs()\` — \`{ docs, createDoc({ title, content }), openDoc(docId) }\`
- \`useWorkspaceState(key, initialValue)\` — persisted \`[value, setValue]\` tuple
- \`useNexusAI()\` — \`{ complete(prompt, opts?), loading }\`
- \`toast(message, ok?)\`, \`navigate(surface)\`

---

## 3. Local \`@workspace/*\` Packages, Curated Libraries & Fonts

- **Local editable packages:** Run \`bkn_workspace_packages({ action: "create_local", package_id: "streaks" })\` to scaffold \`src/packages/streaks/index.ts\` and register \`"@workspace/streaks": "src/packages/streaks/index.ts"\` in \`package.json\`.
- **Curated zero-egress third-party libraries (max 6):** Install via \`bkn_workspace_packages({ action: "install", package_id: "chart.js" })\` or \`{ op: "install_package", packageId: "chart.js" }\` in \`bkn_workspace_apply_patch\`:
  \`chart.js\`, \`d3\`, \`echarts\`, \`gsap\`, \`animejs\`, \`three\`, \`roughjs\`, \`canvas-confetti\`, \`katex\`, \`mermaid\`, \`prismjs\`, \`matter-js\`, \`tone\`, \`marked\`.
- **Curated typography packs (max 3):** Add via \`bkn_workspace_packages({ action: "add_font", font_id: "space-grotesk" })\`:
  \`instrument-serif\`, \`newsreader\`, \`fraunces\`, \`space-grotesk\`, \`syne\`, \`ibm-plex-mono\`.

---

## 4. Design System & Security Guardrails (Enforced by \`bkn_workspace_validate\`)

- **No Tailwind CSS:** Workspace OS compiles TSX in-memory with Sucrase in a zero-egress sandbox without a Tailwind CSS compiler. Do **not** rely on Tailwind utility classes (\`flex\`, \`gap-4\`, \`bg-slate-900\`); style components with \`@blueprint-nexus/ui\` primitives (\`Stack\`, \`Row\`, \`Grid\`, \`Card\`, \`Surface\`) and explicit CSS in \`src/styles/workspace.css\`.
- **Opaque-first matte surfaces & live Dark/Light theme sync:** Always style via semantic CSS custom properties (\`var(--bg)\`, \`var(--surface)\`, \`var(--surface-inset)\`, \`var(--surface-elevated)\`, \`var(--surface-hover)\`, \`var(--border)\`, \`var(--border-subtle)\`, \`var(--border-strong)\`, \`var(--accent)\`, \`var(--accent-fg)\`, \`var(--on-accent)\`, \`var(--text-primary)\`, \`var(--text-secondary)\`, \`var(--text-muted)\`, \`var(--fg-emerald-400)\`, \`var(--fg-amber-400)\`, \`var(--fg-rose-400)\`). Keep sidebar section headings Royal Blue (\`var(--accent-fg)\`), never cyan, and avoid translucent glass icon washes.
- **Forbidden code APIs:** \`eval\`, the \`Function\` constructor, \`fetch\`, \`XMLHttpRequest\`, \`WebSocket\`, \`EventSource\`, \`localStorage\`, \`sessionStorage\`, \`indexedDB\`, \`document.cookie\`, \`window.top\`, \`window.parent\`, \`window.opener\`, \`dangerouslySetInnerHTML\`, \`alert\`, \`confirm\`, \`prompt\`, and computed \`window["eval"]\` escapes.
- **Forbidden CSS rules:** \`@import\` and remote \`url(https://...)\`.
- **Safe Editing Workflow:**
  1. Call \`bkn_workspace_get_repo()\` to inspect files and \`package.json\`.
  2. Call \`bkn_workspace_apply_patch({ operations: [...] })\` (or pass \`instruction\` on hosted endpoints for DeepSeek V4.1 Flash AI Architect mode). By default \`reject_on_compile_error: true\` prevents saving broken builds.
  3. Every persisted change writes an immutable snapshot; if a runtime regression occurs, call \`bkn_workspace_restore_snapshot({ restore_lkg: true })\` to recover instantly.
`;

export const MCP_DOC_RESOURCES: MCPDocResource[] = [
  {
    uri: "blueprint://docs/workspace-os-sdk",
    name: "Workspace OS SDK (@blueprint-nexus/*, @workspace/*, Multi-File TSX & LKG)",
    description:
      "Complete reference for inspecting, patching, validating, and extending editable multi-file Blueprint Workspace OS repositories via bkn_workspace_* tools.",
    mimeType: "text/markdown",
    text: WORKSPACE_OS_SDK_DOC,
  },
  {
    uri: "blueprint://docs/pages-and-sidebars-sdk",
    name: "Pages & Sidebars SDK (window.nexus, .ws-* Design Kit, Bindings)",
    description:
      "Complete reference for authoring custom HTML+CSS+Safe JS Workspace Pages and Sidebars directly via bkn_create_page, bkn_update_page, and bkn_set_sidebar.",
    mimeType: "text/markdown",
    text: PAGES_AND_SIDEBARS_SDK_DOC,
  },
  {
    uri: "blueprint://docs/bkn-graph-guide",
    name: "BKN Graph, Reactive Variables & Verification Guide",
    description:
      "Reference for BKN node labels, node_class, typed/reactive edges, executable verification contracts, and blast-radius checks.",
    mimeType: "text/markdown",
    text: BKN_GRAPH_AND_REACTIVE_GUIDE_DOC,
  },
];

export function findMcpDocResource(uri: string): MCPDocResource | undefined {
  return MCP_DOC_RESOURCES.find((r) => r.uri === uri);
}
