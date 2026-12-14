import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
// Generated from packages/shared/src/lib/bkn-local-store.ts — see
// scripts/generate-mcp-local-store.mjs. Never hand-edit the generated file.
import { LocalBKNStore, toNodeKey } from "./local-store.generated.js";
import { MCP_LIMITS, clampMcpLimit } from "./limits.js";
import {
  runVerificationSpec,
  stripEmbeddingsFromPayload,
  listIntegrations,
  executeIntegration,
} from "./core.js";
import {
  connectFolder,
  disconnectFolder,
  listConnectedFolders,
  syncFolderToWorkspace,
} from "./folder-bridge.js";
import {
  HTML_CSS_LIMITS,
  STARTER_SIDEBAR_TEMPLATES,
  applySourceEdits,
  buildDefaultPageHtml,
  checkHtmlCssGuardrails,
  extractViewBindingsManifest,
  getSidebarTemplateById,
  injectSidebarCustomButtons,
  normalizeHeaderActions,
  normalizeInlineMutateAttributes,
  sanitizeViewCss,
  sanitizeViewHtml,
  sanitizeViewJs,
} from "./ui-views.js";
import {
  WORKSPACE_OS_LIMITS,
  WORKSPACE_OS_MCP_PREFIX,
  applyWorkspacePatchOperations,
  createLocalPackageScaffold,
  createStarterWorkspaceFiles,
  inferWorkspaceFileLanguage,
  isWorkspaceOsMcpPath,
  listWorkspacePackageInventory,
  normalizeWorkspacePath,
  parseWorkspacePackageJson,
  resolveCuratedFont,
  resolveCuratedPackage,
  stripWorkspaceOsPrefix,
  validateAndAnalyzeWorkspaceRepo,
} from "./workspace-os.js";

/**
 * Projects a stored node into the shape MCP tool results expose. The store
 * speaks the portable vocabulary (`title`, `content`); MCP clients have always
 * received `name` / `description`, so the rename happens here, once.
 */
function toMcpNode(node) {
  return {
    id: node.id,
    name: node.title,
    title: node.title,
    label: node.label,
    description: node.content,
    content: node.content,
    status: node.status,
    confidence: node.confidence,
    tags: node.tags || [],
    properties: stripEmbeddingsFromPayload(node.properties || {}),
  };
}

/**
 * Creates an executor map bound to a local `.bkn` directory.
 */
export function createLocalStoreExecutors(baseDir = ".bkn") {
  const store = new LocalBKNStore(baseDir);

  const wsOsDir = path.join(store.baseDir, "workspace-os");
  const wsOsFilesPath = path.join(wsOsDir, "files.json");
  const wsOsSnapshotsPath = path.join(wsOsDir, "snapshots.json");

  const loadLocalWorkspaceOsRepo = async () => {
    try {
      const raw = await fs.readFile(wsOsFilesPath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && Object.keys(parsed).length > 0) {
        return { files: parsed, seeded: false };
      }
    } catch {}
    return { files: createStarterWorkspaceFiles("Local Blueprint Workspace"), seeded: true };
  };

  const loadLocalWorkspaceOsSnapshots = async () => {
    try {
      const raw = await fs.readFile(wsOsSnapshotsPath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return [];
  };

  const persistLocalWorkspaceOs = async (nextFiles, meta = {}) => {
    await store.ensureDirectories();
    await fs.mkdir(wsOsDir, { recursive: true });
    await fs.writeFile(wsOsFilesPath, JSON.stringify(nextFiles, null, 2), "utf8");
    const snapshots = await loadLocalWorkspaceOsSnapshots();
    const snap = {
      id: `snap-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      label: String(meta.label || "Local Workspace Checkpoint").slice(0, 120),
      author_type: meta.authorType === "user" || meta.authorType === "system" ? meta.authorType : "ai",
      commit_message: String(meta.commitMessage || "").slice(0, 300),
      is_lkg: Boolean(meta.isLkg),
      created_at: new Date().toISOString(),
      files: nextFiles,
    };
    const nextSnaps = [snap, ...snapshots].slice(0, WORKSPACE_OS_LIMITS.maxSnapshots);
    await fs.writeFile(wsOsSnapshotsPath, JSON.stringify(nextSnaps, null, 2), "utf8");
    return snap.id;
  };

  return {
    bkn_list_workspaces: async () => {
      let workspaceName = "Local Workspace";
      let workspaceId = "local";
      try {
        const configRaw = await fs.readFile(store.configPath, "utf8");
        const cfg = JSON.parse(configRaw);
        if (cfg.workspaceName) workspaceName = cfg.workspaceName;
        if (cfg.workspaceId) workspaceId = cfg.workspaceId;
      } catch {}

      const workspaces = [
        {
          id: workspaceId,
          name: workspaceName,
          description: "Local File-Backed Workspace",
          mode: "local_filesystem",
          path: store.baseDir,
        },
      ];
      return Object.assign(workspaces, {
        workspaces,
        count: workspaces.length,
      });
    },

    bkn_create_workspace: async (_supabase, args = {}) => {
      await store.ensureDirectories();
      const cfg = {
        workspaceId: args.name ? String(args.name).toLowerCase().replace(/\s+/g, "-") : "local",
        workspaceName: args.name || "Local Workspace",
        description: args.description || "",
        template_id: args.template_id || null,
        created_at: new Date().toISOString(),
      };
      await fs.writeFile(store.configPath, JSON.stringify(cfg, null, 2), "utf8");
      const initialNodes = Array.isArray(args.initial_nodes) ? args.initial_nodes : [];
      for (const n of initialNodes) {
        if (n && n.name) {
          await store.saveNode({
            id: toNodeKey(n.name),
            title: n.name,
            label: n.label || "Concept",
            content: n.description || "",
            properties: n.metadata || {},
          });
        }
      }
      return {
        success: true,
        workspace: cfg,
        template_id: args.template_id || null,
        initial_nodes_count: initialNodes.length,
        message: `Local workspace '${cfg.workspaceName}' created at ${store.baseDir}.`,
      };
    },

    bkn_query_graph: async (_supabase, args = {}) => {
      const limit = clampMcpLimit(args.limit, MCP_LIMITS.queryGraph);
      const queryText = String(args.query || "").trim();
      const labelFilter = String(args.label || "").trim().toLowerCase();

      const allRes = await store.queryGraph("", "", 5000);
      const allNodes = allRes.nodes || [];
      const allEdges = allRes.edges || [];

      let selectedNodes = allNodes;
      let retrievalMode = "local_list";

      if (labelFilter) {
        selectedNodes = selectedNodes.filter((n) => String(n.label || "").toLowerCase() === labelFilter);
      }

      if (queryText) {
        retrievalMode = "local_keyword_graph";
        const STOPWORDS = new Set([
          "a", "an", "the", "and", "or", "to", "of", "in", "for", "on", "with", "at", "by", "from", "is", "are",
        ]);
        const qLower = queryText.toLowerCase();
        const tokens = qLower
          .split(/[^a-z0-9_.-]+/)
          .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

        const scored = selectedNodes
          .map((n) => {
            const title = String(n.title || n.name || "").toLowerCase();
            const content = String(n.content || n.description || "").toLowerCase();
            const src = String(n.properties?.source_path || "").toLowerCase();
            const tags = Array.isArray(n.tags) ? n.tags.join(" ").toLowerCase() : "";
            let score = 0;
            if (title.includes(qLower) || src.includes(qLower)) score += 1.0;
            if (content.includes(qLower)) score += 0.5;
            for (const tok of tokens) {
              if (title.includes(tok) || src.includes(tok)) score += 0.35;
              if (tags.includes(tok)) score += 0.25;
              if (content.includes(tok)) score += 0.15;
            }
            const isSuperseded = Boolean(
              n.properties?.is_superseded || String(n.status || "").toLowerCase() === "superseded"
            );
            if (isSuperseded && score > 0) {
              score -= 0.2;
            }
            return { node: n, score };
          })
          .filter((item) => item.score > 0)
          .sort((a, b) => b.score - a.score);

        // Return direct scored matches (with -0.20 supersession discounting); expand 1-hop
        // neighbors only when explicitly requested via include_neighbors=true.
        const byId = new Map(allNodes.map((n) => [n.id, n]));
        const ordered = scored.slice(0, limit).map((item) => item.node);
        if (args.include_neighbors === true && ordered.length < limit) {
          const seedIds = new Set(ordered.slice(0, 8).map((n) => n.id));
          const seen = new Set(ordered.map((n) => n.id));
          for (const e of allEdges) {
            if (ordered.length >= limit) break;
            const peerId = seedIds.has(e.source) ? e.target : seedIds.has(e.target) ? e.source : null;
            if (peerId && !seen.has(peerId)) {
              const neighbor = byId.get(peerId);
              if (neighbor && (!labelFilter || String(neighbor.label || "").toLowerCase() === labelFilter)) {
                ordered.push(neighbor);
                seen.add(peerId);
              }
            }
          }
        }
        selectedNodes = ordered;
      } else {
        selectedNodes = selectedNodes.slice(0, limit);
      }

      const selectedIdSet = new Set(selectedNodes.map((n) => n.id));
      const relationships = allEdges.filter((e) => selectedIdSet.has(e.source) || selectedIdSet.has(e.target));
      const nodes = selectedNodes.map(toMcpNode);
      return {
        nodes,
        relationships,
        count: nodes.length,
        relationship_count: relationships.length,
        retrieval_mode: retrievalMode,
        summary: `Found ${nodes.length} nodes and ${relationships.length} edges in local .bkn store.`,
      };
    },

    bkn_ingest_content: async (_supabase, args = {}) => {
      const title = args.source_name || "Ingested Note";
      const id = String(title).toLowerCase().replace(/[^\w-]/g, "-");
      const node = await store.saveNode({
        id,
        title,
        label: "Resource",
        content: String(args.content || ""),
        tags: ["ingest", String(args.source_type || "manual")],
      });
      return {
        success: true,
        node_id: node.id,
        name: node.title || node.name,
        nodesInserted: 1,
        edgesInserted: 0,
        message: `Ingested '${node.title || node.id}' into local .bkn store.`,
      };
    },

    bkn_create_node: async (_supabase, args = {}) => {
      const name = args.name || "Untitled Node";
      const id = String(name).toLowerCase().replace(/[^\w-]/g, "-");
      const props = { ...(args.metadata || {}) };
      if (args.verification !== undefined && args.verification !== null) {
        props.verification = args.verification;
      }
      const node = await store.saveNode({
        id,
        title: name,
        label: args.label || "Concept",
        content: args.description || "",
        properties: props,
      });
      return { success: true, node_id: node.id, name: node.title || node.name, label: node.label };
    },

    bkn_link_nodes: async (_supabase, args = {}) => {
      const source = args.source_id || args.source_uuid || args.source_name || "";
      const target = args.target_id || args.target_uuid || args.target_name || "";
      const rel = args.relationship_type || args.edge_type || "relates_to";
      const edge = await store.saveEdge({
        id: "",
        source,
        target,
        type: rel,
        ...(args.description ? { properties: { note: args.description } } : {}),
      });
      return {
        success: true,
        edge_id: edge.id,
        source: edge.source,
        target: edge.target,
        source_name: edge.source,
        target_name: edge.target,
        type: rel,
      };
    },

    bkn_get_workspace_context: async () => {
      const text = await store.getWorkspaceContext();
      const allNodes = await store.listNodes();
      const tasks = allNodes.filter((n) => String(n.label).toLowerCase() === "task").map(toMcpNode);
      return {
        context: text,
        workspace: { id: "local", name: "Local Workspace", mode: "local_filesystem", path: store.baseDir },
        docs: { context_markdown: text },
        tasks,
        knowledge_nodes_sample: allNodes.slice(0, 25).map(toMcpNode),
      };
    },

    bkn_push_telemetry: async (_supabase, args = {}) => {
      return {
        success: true,
        event: args.event_name,
        status: "logged_locally",
        message: `Logged telemetry event '${args.event_name}' locally.`,
      };
    },

    bkn_mutate_variable: async (_supabase, args = {}) => {
      const node = await store.getNode(args.node_identifier);
      if (!node) {
        throw new Error(`Variable node '${args.node_identifier}' not found in local store.`);
      }
      node.properties = node.properties || {};
      const previousValue = node.properties.current_value ?? node.properties.value ?? null;
      const step = typeof args.amount === "number" && Number.isFinite(args.amount) ? args.amount : 1;
      const op = args.operation || "set";
      let currentValue;
      switch (op) {
        case "increment":
          currentValue = (typeof previousValue === "number" ? previousValue : Number(previousValue) || 0) + step;
          break;
        case "decrement":
          currentValue = (typeof previousValue === "number" ? previousValue : Number(previousValue) || 0) - step;
          break;
        case "toggle":
          currentValue = !(previousValue === true);
          break;
        case "reset":
          currentValue = typeof previousValue === "boolean" ? false : 0;
          break;
        default:
          currentValue = args.value;
          break;
      }
      node.properties.value = currentValue;
      node.properties.current_value = currentValue;
      await store.saveNode(node);
      return {
        success: true,
        node_id: node.id,
        node_uuid: node.id,
        node_name: node.title || node.id,
        operation: op,
        previous_value: previousValue,
        current_value: currentValue,
        new_value: currentValue,
        message: `Mutated variable '${node.title || node.id}': ${op} -> ${JSON.stringify(currentValue)}.`,
      };
    },

    bkn_delete_node: async (_supabase, args = {}) => {
      const key = toNodeKey(args.node_identifier || "");
      const edges = await store.listEdges();
      const connected = edges.filter((e) => e.source === key || e.target === key);
      for (const edge of connected) {
        await store.deleteEdge(edge.id);
      }
      const success = await store.deleteNode(args.node_identifier);
      return {
        success,
        deleted_id: args.node_identifier,
        node_identifier: args.node_identifier,
        node_uuid: key,
        relationships_removed: connected.length,
        message: success
          ? `Deleted node '${args.node_identifier}' and ${connected.length} edge(s).`
          : `Node '${args.node_identifier}' not found.`,
      };
    },

    bkn_unlink_nodes: async (_supabase, args = {}) => {
      // Edges are keyed by (source, type, target) with no stored id, so resolve
      // the matches first; omitting the type removes every link between the pair.
      const source = toNodeKey(args.source_name || "");
      const target = toNodeKey(args.target_name || "");
      const type = args.relationship_type;
      const matches = (await store.listEdges()).filter(
        (edge) => edge.source === source && edge.target === target && (!type || edge.type === type)
      );

      let success = false;
      for (const match of matches) {
        if (await store.deleteEdge(match.id)) success = true;
      }
      return {
        success,
        source_name: args.source_name || source,
        target_name: args.target_name || target,
        type: type ?? null,
        message: `Removed ${matches.length} relationship(s) between '${source}' and '${target}'.`,
      };
    },

    bkn_get_subgraph: async (_supabase, args = {}) => {
      const rootId = args.parent_uuid ?? args.root_node_name ?? args.root_node_id ?? null;
      const res = await store.queryGraph(rootId || "", undefined, 50);
      const nodes = res.nodes.map(toMcpNode);
      return {
        root_id: rootId,
        parent_uuid: rootId,
        nodes,
        count: nodes.length,
        edges: res.edges,
      };
    },

    bkn_get_related_nodes: async (_supabase, args = {}) => {
      const anchorRef = args.node ?? args.node_identifier ?? args.node_name ?? args.node_uuid ?? "";
      const anchorNode = await store.getNode(anchorRef);
      const anchorKey = anchorNode ? anchorNode.id : toNodeKey(anchorRef);
      const anchorName = anchorNode ? (anchorNode.title || anchorNode.id) : String(anchorRef);
      const allNodes = await store.listNodes();
      const nodeByKey = new Map(allNodes.map((n) => [n.id, n]));
      const allEdges = await store.listEdges();
      const limit = clampMcpLimit(args.limit, MCP_LIMITS.getRelatedNodes);

      const related = [];
      for (const edge of allEdges) {
        if (edge.source === anchorKey || edge.target === anchorKey) {
          const isOutgoing = edge.source === anchorKey;
          const peerKey = isOutgoing ? edge.target : edge.source;
          const peer = nodeByKey.get(peerKey);
          related.push({
            direction: isOutgoing ? "outgoing" : "incoming",
            relationship_type: edge.type,
            node_uuid: peerKey,
            name: peer ? (peer.title || peer.id) : peerKey,
            label: peer ? peer.label : "Concept",
            description: peer ? peer.content : "",
          });
          if (related.length >= limit) break;
        }
      }

      return {
        success: true,
        node_uuid: anchorKey,
        node_name: anchorName,
        related,
        count: related.length,
      };
    },

    agent_traverse_node: async (_supabase, args = {}) => {
      const targetRef = args.target_node_uuid || args.target_node_name || args.node_name || "";
      const node = await store.getNode(targetRef);
      const toUuid = node ? node.id : String(targetRef);
      return {
        success: true,
        agent_id: args.agent_id || "local-agent",
        from_node_uuid: null,
        to_node_uuid: toUuid,
        reason: args.reason || "",
        node: node ? toMcpNode(node) : null,
        message: `Agent traversed to '${node ? (node.title || node.id) : toUuid}'.`,
      };
    },

    bkn_emit_signal: async (_supabase, args = {}) => {
      const title = args.title || args.signal_name || "Signal";
      const severity = args.severity || "info";
      const propagationMode = args.propagation_mode || "local";
      const signalUuid = `sig-${toNodeKey(title)}`;
      return {
        success: true,
        signal_uuid: signalUuid,
        title,
        signal: title,
        severity,
        propagation_mode: propagationMode,
        payload: args.payload,
        message: `Signal '${title}' emitted locally [${severity}].`,
      };
    },

    bkn_resolve_signal: async (_supabase, args = {}) => {
      const signalUuid = args.signal_uuid || args.signal_id || "sig-local";
      return {
        success: true,
        signal_id: signalUuid,
        signal_uuid: signalUuid,
        resolution_note: args.resolution_note || "",
        resolved_at: new Date().toISOString(),
        message: `Signal '${signalUuid}' resolved locally.`,
      };
    },

    bkn_list_signals: async () => {
      return { signals: [], count: 0 };
    },

    bkn_agent_boost: async (_supabase, args = {}) => {
      const allNodes = await store.listNodes();
      const allEdges = await store.listEdges();
      const invariants = [];
      const decisions = [];
      const contracts = [];
      const executableContracts = [];

      for (const n of allNodes) {
        if (n.properties?.is_superseded === true) continue;
        const l = String(n.label || "").toLowerCase();
        const verSpec = n.properties?.verification || n.properties?.facets?.verification;
        if (verSpec) {
          executableContracts.push({
            node_name: n.title || n.id,
            label: n.label,
            spec: verSpec,
          });
        }
        if (l === "rule" || l === "principle") {
          invariants.push({ rule: n.title || n.id, statement: n.content || "" });
        } else if (l === "decision") {
          decisions.push({ decision: n.title || n.id, rationale: n.content || "" });
        } else if (l === "concept" || l === "resource" || l === "component") {
          contracts.push({ name: n.title || n.id, kind: l, description: n.content || "" });
        }
      }

      const task = args.task || "General Code Task";
      const mdSections = [
        `# 🛡️ ARCHITECTURAL BOOST BRIEF: ${task}`,
        `> Grounded by Local Blueprint Knowledge Network (\`${store.baseDir}\`, ${allNodes.length} nodes, ${allEdges.length} edges)`,
        "",
        "## 1. Non-Negotiable Invariants & Rules (MUST PRESERVE)",
        ...invariants.slice(0, 25).map((r) => `- **\`${r.rule}\`**: ${r.statement}`),
        "",
        "## 2. Key Architecture Decisions & Rationale",
        ...decisions.slice(0, 25).map((d) => `- **\`${d.decision}\`**: ${d.rationale}`),
      ];

      return {
        success: true,
        task,
        workspace_id: "local",
        governing_invariants: invariants,
        decisions,
        contracts,
        executable_contracts: executableContracts,
        prompt_injection_markdown: mdSections.join("\n"),
      };
    },

    bkn_write_file: async (_supabase, args = {}) => {
      if (isWorkspaceOsMcpPath(args.path)) {
        const relPath = stripWorkspaceOsPrefix(args.path);
        if (!relPath) throw new Error(`Invalid Workspace OS path '${args.path}'.`);
        const content = String(args.content ?? "");
        const { files } = await loadLocalWorkspaceOsRepo();
        const nextFiles = { ...files, [relPath]: content };
        const analysis = validateAndAnalyzeWorkspaceRepo(nextFiles);
        await persistLocalWorkspaceOs(nextFiles, {
          label: `MCP Edit: ${relPath}`,
          authorType: "ai",
          commitMessage: args.description || "Local MCP bkn_write_file edit",
          isLkg: analysis.ok,
        });
        return {
          success: true,
          path: `${WORKSPACE_OS_MCP_PREFIX}${relPath}`,
          node_id: `workspace-os:${relPath}`,
          size_bytes: Buffer.byteLength(content, "utf8"),
          line_count: content.length === 0 ? 0 : content.split("\n").length,
          compiled_ok: analysis.ok,
          compile_diagnostics: analysis.diagnostics.filter((d) => d.severity === "error"),
        };
      }
      const targetPath = path.resolve(args.path);
      const content = String(args.content || "");
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, content, "utf8");
      const sizeBytes = Buffer.byteLength(content);
      const lineCount = content.length === 0 ? 0 : content.split("\n").length;
      return {
        success: true,
        path: args.path,
        node_id: toNodeKey(args.path),
        bytes: sizeBytes,
        size_bytes: sizeBytes,
        line_count: lineCount,
      };
    },

    bkn_read_file: async (_supabase, args = {}) => {
      if (isWorkspaceOsMcpPath(args.path)) {
        const relPath = stripWorkspaceOsPrefix(args.path);
        if (!relPath) throw new Error(`Invalid Workspace OS path '${args.path}'.`);
        const { files } = await loadLocalWorkspaceOsRepo();
        if (!Object.prototype.hasOwnProperty.call(files, relPath)) {
          throw new Error(`Workspace OS file '${args.path}' not found.`);
        }
        const content = files[relPath];
        return {
          success: true,
          path: `${WORKSPACE_OS_MCP_PREFIX}${relPath}`,
          content,
          language: inferWorkspaceFileLanguage(relPath),
          size_bytes: Buffer.byteLength(content, "utf8"),
          line_count: content.length === 0 ? 0 : content.split("\n").length,
          node_id: `workspace-os:${relPath}`,
        };
      }
      const targetPath = path.resolve(args.path);
      const content = await fs.readFile(targetPath, "utf8");
      const sizeBytes = Buffer.byteLength(content);
      const lineCount = content.length === 0 ? 0 : content.split("\n").length;
      return {
        success: true,
        path: args.path,
        content,
        language: args.language || "text",
        size_bytes: sizeBytes,
        line_count: lineCount,
        node_id: toNodeKey(args.path),
      };
    },

    bkn_edit_file: async (_supabase, args = {}) => {
      if (isWorkspaceOsMcpPath(args.path)) {
        const relPath = stripWorkspaceOsPrefix(args.path);
        if (!relPath) throw new Error(`Invalid Workspace OS path '${args.path}'.`);
        const { files } = await loadLocalWorkspaceOsRepo();
        if (!Object.prototype.hasOwnProperty.call(files, relPath)) {
          throw new Error(`Workspace OS file '${args.path}' not found.`);
        }
        let content = files[relPath];
        const targetStr = args.target ?? args.old_str;
        const replacementStr = args.replacement ?? args.new_str ?? "";
        if (!targetStr || !content.includes(targetStr)) {
          throw new Error(`Target string not found in '${args.path}'.`);
        }
        let replacementsMade = 1;
        if (args.all) {
          const parts = content.split(targetStr);
          replacementsMade = parts.length - 1;
          content = parts.join(replacementStr);
        } else {
          content = content.replace(targetStr, replacementStr);
        }
        const nextFiles = { ...files, [relPath]: content };
        const analysis = validateAndAnalyzeWorkspaceRepo(nextFiles);
        await persistLocalWorkspaceOs(nextFiles, {
          label: `MCP Edit: ${relPath}`,
          authorType: "ai",
          commitMessage: `Local MCP bkn_edit_file (${replacementsMade} replacement${replacementsMade === 1 ? "" : "s"})`,
          isLkg: analysis.ok,
        });
        return {
          success: true,
          path: `${WORKSPACE_OS_MCP_PREFIX}${relPath}`,
          replacements_made: replacementsMade,
          new_size_bytes: Buffer.byteLength(content, "utf8"),
          new_line_count: content.length === 0 ? 0 : content.split("\n").length,
          compiled_ok: analysis.ok,
          compile_diagnostics: analysis.diagnostics.filter((d) => d.severity === "error"),
        };
      }
      const targetPath = path.resolve(args.path);
      let content = await fs.readFile(targetPath, "utf8");
      const targetStr = args.target ?? args.old_str;
      const replacementStr = args.replacement ?? args.new_str ?? "";
      if (targetStr && content.includes(targetStr)) {
        let replacementsMade = 1;
        if (args.all) {
          const parts = content.split(targetStr);
          replacementsMade = parts.length - 1;
          content = parts.join(replacementStr);
        } else {
          content = content.replace(targetStr, replacementStr);
        }
        await fs.writeFile(targetPath, content, "utf8");
        const newSizeBytes = Buffer.byteLength(content);
        const newLineCount = content.length === 0 ? 0 : content.split("\n").length;
        return {
          success: true,
          path: args.path,
          modified: true,
          replacements_made: replacementsMade,
          new_size_bytes: newSizeBytes,
          new_line_count: newLineCount,
        };
      }
      throw new Error(`Target text to replace not found in ${args.path}`);
    },

    bkn_list_files: async (_supabase, args = {}) => {
      const limit = clampMcpLimit(args.limit, MCP_LIMITS.listFiles);
      const rawDir = typeof args.directory === "string" ? args.directory.trim() : "";
      if (rawDir && isWorkspaceOsMcpPath(rawDir)) {
        const subPrefix = rawDir.startsWith(WORKSPACE_OS_MCP_PREFIX)
          ? rawDir.slice(WORKSPACE_OS_MCP_PREFIX.length)
          : "";
        const { files: fileMap } = await loadLocalWorkspaceOsRepo();
        const files = Object.entries(fileMap)
          .filter(([p]) => !subPrefix || p.startsWith(subPrefix))
          .slice(0, limit)
          .map(([p, content]) => ({
            path: `${WORKSPACE_OS_MCP_PREFIX}${p}`,
            language: inferWorkspaceFileLanguage(p),
            size_bytes: Buffer.byteLength(content, "utf8"),
            line_count: content.length === 0 ? 0 : content.split("\n").length,
            node_id: `workspace-os:${p}`,
            updated_at: new Date().toISOString(),
          }));
        return { success: true, count: files.length, files };
      }
      const dirPath = path.resolve(args.directory || ".");
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      const files = entries.slice(0, limit).map((e) => ({
        name: e.name,
        path: path.join(args.directory || ".", e.name),
        isDirectory: e.isDirectory(),
        isFile: e.isFile(),
      }));
      return {
        success: true,
        directory: args.directory || ".",
        count: files.length,
        files,
      };
    },

    bkn_verify_node: async (_supabase, args = {}) => {
      const nodeName = args.node || args.node_name || args.node_identifier || "test_node";
      const node = await store.getNode(nodeName);
      const spec = args.spec || node?.properties?.verification;
      if (spec) {
        const res = await runVerificationSpec(spec, {
          filesChanged: args.files_changed || [],
          node: node
            ? { uuid: node.id, name: node.title || node.id, label: node.label, properties: node.properties }
            : { uuid: nodeName, name: nodeName, label: "Rule" },
        });
        return {
          success: true,
          node_name: node?.title || nodeName,
          verified: res.passed,
          duration_ms: res.durationMs,
          diagnostics: res.diagnostics,
          result: res,
        };
      }
      return {
        success: true,
        node_name: nodeName,
        verified: true,
        duration_ms: 1,
        diagnostics: `[Local Mode] Node '${nodeName}' has no executable contract; marked verified.`
      };
    },

    bkn_verify_workspace: async (_supabase, args = {}) => {
      const allNodes = await store.listNodes();
      const targetLabels = Array.isArray(args.labels) && args.labels.length > 0
        ? args.labels.map((l) => String(l).toLowerCase())
        : null;
      const limit = clampMcpLimit(args.limit, MCP_LIMITS.verifyWorkspace);
      const verifiable = allNodes
        .filter((n) => {
          if (targetLabels && !targetLabels.includes(String(n.label || "").toLowerCase())) return false;
          return Boolean(n.properties?.verification);
        })
        .slice(0, limit);
      if (verifiable.length === 0) {
        return {
          success: true,
          all_passed: true,
          total_contracts: 0,
          passed_contracts: 0,
          failed_contracts: 0,
          diagnostics: "[Local Mode] No active executable verification contracts found in local store."
        };
      }
      const nodeResults = [];
      let passedContracts = 0;
      let failedContracts = 0;
      for (const n of verifiable) {
        const res = await runVerificationSpec(n.properties.verification, {
          filesChanged: args.files_changed || [],
          node: { uuid: n.id, name: n.title || n.id, label: n.label, properties: n.properties },
        });
        if (res.passed) passedContracts++;
        else failedContracts++;
        nodeResults.push({
          node_name: n.title || n.id,
          label: n.label,
          verified: res.passed,
          duration_ms: res.durationMs,
          diagnostics: res.diagnostics,
        });
      }
      return {
        success: true,
        all_passed: failedContracts === 0,
        total_contracts: verifiable.length,
        passed_contracts: passedContracts,
        failed_contracts: failedContracts,
        diagnostics: `${passedContracts} of ${verifiable.length} verification contracts passed (${failedContracts} failed).`,
        node_results: nodeResults,
      };
    },

    bkn_list_integrations: async (supabase, args = {}) =>
      listIntegrations(
        supabase,
        args.workspace_id || "local",
        args.query || "",
        args.category || "",
        args.include_recipes ?? true
      ),

    bkn_execute_integration: async (supabase, args = {}) =>
      executeIntegration(
        supabase,
        args.workspace_id || "local",
        args.action,
        args.arguments || {},
        {
          userId: args.user_id,
          connectedAccountId: args.connected_account_id,
          ingestToGraph: args.ingest_to_graph === true,
        }
      ),

    bkn_connect_folder: async (_supabase, args = {}) =>
      connectFolder({
        folderPath: args.path,
        workspaceId: args.workspace_id || "local",
        workspaceName: args.workspace_name,
        include: args.include,
        ignore: args.ignore,
        maxFileSizeBytes: args.max_file_size_bytes,
      }),

    bkn_disconnect_folder: async (_supabase, args = {}) =>
      disconnectFolder({
        folderPath: args.path,
      }),

    bkn_list_folders: async () => listConnectedFolders(),

    bkn_sync_folder: async (_supabase, args = {}) =>
      syncFolderToWorkspace({
        folderPath: args.path,
        workspaceId: args.workspace_id || "local",
        dryRun: args.dry_run === true,
        force: args.force === true,
        writeFileFn: async (fileArgs) => {
          const content = String(fileArgs.content || "");
          const sizeBytes = Buffer.byteLength(content, "utf8");
          const lineCount = content.split("\n").length;
          const node = await store.upsertNode({
            title: fileArgs.path,
            label: "Resource",
            content,
            properties: {
              path: fileArgs.path,
              language: fileArgs.language || "text",
              size_bytes: sizeBytes,
              line_count: lineCount,
              is_code_file: true,
            },
          });
          return {
            success: true,
            path: fileArgs.path,
            node_id: node.id,
            size_bytes: sizeBytes,
            line_count: lineCount,
          };
        },
      }),

    bkn_create_page: async (_supabase, args = {}) => {
      await store.ensureDirectories();
      const pagesDir = path.join(store.baseDir, "pages");
      await fs.mkdir(pagesDir, { recursive: true });

      const workspaceId = args.workspace_id || "local";
      const title = String(args.title || "").trim().slice(0, HTML_CSS_LIMITS.titleMax);
      if (!title) throw new Error("Missing required parameter: 'title'");

      const viewKind = args.view_kind === "widget" ? "widget" : "page";
      const intentPrompt = String(args.prompt || title).trim().slice(0, 2000);
      const icon = typeof args.icon === "string" && args.icon.trim() ? args.icon.trim().slice(0, 48) : undefined;

      let rawHtml = typeof args.html === "string" ? args.html : "";
      let rawCss = typeof args.css === "string" ? args.css : "";
      const rawJs = typeof args.js === "string" ? args.js : "";

      if (!rawHtml.trim()) {
        const fallback = buildDefaultPageHtml(title, intentPrompt);
        rawHtml = fallback.html;
        if (!rawCss.trim()) rawCss = fallback.css;
      }

      rawHtml = normalizeInlineMutateAttributes(rawHtml);
      const guardrail = checkHtmlCssGuardrails({ html: rawHtml, css: rawCss, js: rawJs });
      if (!guardrail.ok) {
        throw new Error(`Workspace page guardrail rejected: ${guardrail.error}`);
      }

      const cleanHtml = sanitizeViewHtml(rawHtml);
      const cleanCss = sanitizeViewCss(rawCss);
      const cleanJs = rawJs.trim() ? sanitizeViewJs(rawJs) : "";
      const manifest = extractViewBindingsManifest(cleanHtml, icon);
      const now = new Date().toISOString();

      let pageId = typeof args.page_id === "string" && args.page_id.trim() ? args.page_id.trim() : null;
      let createdAt = now;
      let wasUpdated = false;

      if (!pageId && args.upsert === true) {
        try {
          const files = await fs.readdir(pagesDir);
          for (const f of files) {
            if (!f.endsWith(".json")) continue;
            const parsed = JSON.parse(await fs.readFile(path.join(pagesDir, f), "utf8"));
            if (parsed?.title && String(parsed.title).toLowerCase() === title.toLowerCase()) {
              pageId = parsed.id;
              createdAt = parsed.created_at || now;
              wasUpdated = true;
              break;
            }
          }
        } catch {}
      } else if (pageId) {
        wasUpdated = true;
      }

      if (!pageId) pageId = crypto.randomUUID();

      const record = {
        id: pageId,
        blueprint_id: workspaceId,
        title,
        intent_prompt: intentPrompt,
        render_mode: "html_css",
        view_kind: viewKind,
        code_html: cleanHtml,
        code_css: cleanCss,
        code_js: cleanJs || null,
        bindings_manifest: manifest,
        created_at: createdAt,
        updated_at: now,
      };
      await fs.writeFile(path.join(pagesDir, `${pageId}.json`), JSON.stringify(record, null, 2), "utf8");

      await store.saveNode({
        id: toNodeKey(`page-${title}`),
        title,
        label: "Page",
        content: intentPrompt,
        properties: { page_id: pageId, render_mode: "html_css", view_kind: viewKind, source: "workspace_page" },
      });

      return {
        success: true,
        page_id: pageId,
        title,
        render_mode: "html_css",
        view_kind: viewKind,
        workspace_id: workspaceId,
        manifest,
        updated: wasUpdated,
        message: wasUpdated
          ? `Updated local workspace page '${title}' (${pageId}).`
          : `Created local workspace page '${title}' (${pageId}).`,
      };
    },

    bkn_list_pages: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const pagesDir = path.join(store.baseDir, "pages");
      const viewKind = typeof args.view_kind === "string" ? args.view_kind.trim().toLowerCase() : "all";
      const includeSource = args.include_source === true;
      const limitBounds = includeSource ? MCP_LIMITS.listPagesWithSource : MCP_LIMITS.listPages;
      const limit = clampMcpLimit(args.limit, limitBounds);

      let entries = [];
      try {
        const files = await fs.readdir(pagesDir);
        for (const f of files) {
          if (!f.endsWith(".json")) continue;
          try {
            const parsed = JSON.parse(await fs.readFile(path.join(pagesDir, f), "utf8"));
            if (!parsed || typeof parsed !== "object") continue;
            if (viewKind !== "all" && (parsed.view_kind || "page") !== viewKind) continue;
            entries.push(parsed);
          } catch {}
        }
      } catch {}

      entries.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
      const pages = entries.slice(0, limit).map((row) => ({
        page_id: row.id,
        title: row.title,
        intent_prompt: row.intent_prompt || "",
        render_mode: row.render_mode || "html_css",
        view_kind: row.view_kind || "page",
        manifest: row.bindings_manifest || {},
        created_at: row.created_at || null,
        updated_at: row.updated_at || null,
        ...(includeSource
          ? {
              html: row.code_html || "",
              css: row.code_css || "",
              js: row.code_js || "",
            }
          : {}),
      }));

      return {
        success: true,
        workspace_id: workspaceId,
        pages,
        count: pages.length,
      };
    },

    bkn_update_page: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const pagesDir = path.join(store.baseDir, "pages");
      const pageIdArg = typeof args.page_id === "string" ? args.page_id.trim() : "";
      const titleArg = typeof args.title === "string" ? args.title.trim() : "";
      if (!pageIdArg && !titleArg) {
        throw new Error("Either 'page_id' or 'title' is required to update a workspace page.");
      }

      let existing = null;
      let filePath = null;
      try {
        const files = await fs.readdir(pagesDir);
        for (const f of files) {
          if (!f.endsWith(".json")) continue;
          const full = path.join(pagesDir, f);
          const parsed = JSON.parse(await fs.readFile(full, "utf8"));
          if (
            (pageIdArg && parsed?.id === pageIdArg) ||
            (!pageIdArg && titleArg && String(parsed?.title || "").toLowerCase() === titleArg.toLowerCase())
          ) {
            existing = parsed;
            filePath = full;
            break;
          }
        }
      } catch {}

      if (!existing || !filePath) {
        throw new Error(`Workspace page not found: '${pageIdArg || titleArg}'.`);
      }

      let nextTitle = existing.title;
      if (typeof args.new_title === "string" && args.new_title.trim()) {
        nextTitle = args.new_title.trim().slice(0, HTML_CSS_LIMITS.titleMax);
      } else if (pageIdArg && titleArg) {
        nextTitle = titleArg.slice(0, HTML_CSS_LIMITS.titleMax);
      }

      let nextHtml = typeof args.html === "string" ? args.html : existing.code_html || "";
      let nextCss = typeof args.css === "string" ? args.css : existing.code_css || "";
      let nextJs = typeof args.js === "string" ? args.js : existing.code_js || "";

      if (Array.isArray(args.edits) && args.edits.length > 0) {
        const edited = applySourceEdits({ html: nextHtml, css: nextCss, js: nextJs }, args.edits);
        nextHtml = edited.html;
        nextCss = edited.css;
        nextJs = edited.js;
      }

      nextHtml = normalizeInlineMutateAttributes(nextHtml);
      const guardrail = checkHtmlCssGuardrails({ html: nextHtml, css: nextCss, js: nextJs });
      if (!guardrail.ok) {
        throw new Error(`Workspace page guardrail rejected: ${guardrail.error}`);
      }

      const cleanHtml = sanitizeViewHtml(nextHtml);
      const cleanCss = sanitizeViewCss(nextCss);
      const cleanJs = nextJs.trim() ? sanitizeViewJs(nextJs) : "";
      const icon =
        typeof args.icon === "string" && args.icon.trim()
          ? args.icon.trim().slice(0, 48)
          : existing.bindings_manifest?.icon;
      const manifest = extractViewBindingsManifest(cleanHtml, icon);

      const updated = {
        ...existing,
        title: nextTitle,
        code_html: cleanHtml,
        code_css: cleanCss,
        code_js: cleanJs || null,
        bindings_manifest: manifest,
        updated_at: new Date().toISOString(),
      };
      await fs.writeFile(filePath, JSON.stringify(updated, null, 2), "utf8");

      return {
        success: true,
        page_id: updated.id,
        title: nextTitle,
        render_mode: "html_css",
        view_kind: updated.view_kind || "page",
        workspace_id: workspaceId,
        manifest,
        message: `Updated local workspace page '${nextTitle}' (${updated.id}).`,
      };
    },

    bkn_delete_page: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const pagesDir = path.join(store.baseDir, "pages");
      const pageIdArg = typeof args.page_id === "string" ? args.page_id.trim() : "";
      const titleArg = typeof args.title === "string" ? args.title.trim() : "";
      if (!pageIdArg && !titleArg) {
        throw new Error("Either 'page_id' or 'title' is required to delete a workspace page.");
      }

      let matched = null;
      try {
        const files = await fs.readdir(pagesDir);
        for (const f of files) {
          if (!f.endsWith(".json")) continue;
          const full = path.join(pagesDir, f);
          const parsed = JSON.parse(await fs.readFile(full, "utf8"));
          if (
            (pageIdArg && parsed?.id === pageIdArg) ||
            (!pageIdArg && titleArg && String(parsed?.title || "").toLowerCase() === titleArg.toLowerCase())
          ) {
            matched = parsed;
            await fs.rm(full, { force: true });
            break;
          }
        }
      } catch {}

      if (!matched) {
        return {
          success: true,
          page_id: pageIdArg || null,
          title: titleArg || null,
          workspace_id: workspaceId,
          message: `Local workspace page '${pageIdArg || titleArg}' was not found (already deleted).`,
        };
      }

      try {
        await store.deleteNode(toNodeKey(`page-${matched.title}`));
      } catch {}

      return {
        success: true,
        page_id: matched.id,
        title: matched.title,
        workspace_id: workspaceId,
        message: `Deleted local workspace page '${matched.title}' (${matched.id}).`,
      };
    },

    bkn_preview_page: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const html = typeof args.html === "string" ? args.html : "";
      const css = typeof args.css === "string" ? args.css : "";
      const js = typeof args.js === "string" ? args.js : "";
      const title = typeof args.title === "string" && args.title.trim() ? args.title.trim() : "Preview Page";
      const packages = Array.isArray(args.packages) ? args.packages : [];
      const fonts = Array.isArray(args.fonts) ? args.fonts : [];
      const guardrail = html.trim() ? checkHtmlCssGuardrails({ html, css, js }) : { ok: true };
      return {
        success: guardrail.ok,
        page_id: args.page_id || null,
        title,
        workspace_id: workspaceId,
        packages,
        fonts,
        guardrail_error: guardrail.ok ? null : guardrail.error,
        static_design_issues: [],
        static_design_warnings: [],
        interactivity_errors: [],
        interactivity_warnings: [],
        visual_capture_available: false,
        visual_capture_error: "Headless Chromium preview is available on the hosted MCP server.",
        dom_audit: null,
      };
    },

    bkn_get_sidebar: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const includeSource = args.include_source !== false;
      const sidebarFile = path.join(store.baseDir, "sidebar.json");
      let stored = null;
      try {
        stored = JSON.parse(await fs.readFile(sidebarFile, "utf8"));
      } catch {}

      const active = stored?.sidebarHtmlCss;
      const isCustom = Boolean(active && typeof active.html === "string" && active.html.trim().length > 0);
      const baseline = STARTER_SIDEBAR_TEMPLATES[0];
      const resolved = isCustom
        ? {
            title: String(active.title || "Custom Sidebar"),
            template_id: active.templateId || null,
            header_actions: Array.isArray(active.headerActions) ? active.headerActions : [],
            updated_at: active.updatedAt || null,
            ...(includeSource
              ? { html: active.html, css: active.css || "", js: active.js || "" }
              : {}),
          }
        : {
            title: baseline.title,
            template_id: baseline.id,
            header_actions: [],
            updated_at: null,
            ...(includeSource
              ? { html: baseline.html, css: baseline.css, js: "" }
              : {}),
          };

      return {
        success: true,
        workspace_id: workspaceId,
        is_custom: isCustom,
        sidebar: resolved,
        classic_layout: stored?.classicLayout || null,
        available_templates: STARTER_SIDEBAR_TEMPLATES.map((t) => ({
          id: t.id,
          title: t.title,
          tagline: t.tagline,
        })),
        message: isCustom
          ? `Loaded custom local sidebar '${resolved.title}'.`
          : `Local workspace is using default '${baseline.title}' sidebar baseline.`,
      };
    },

    bkn_set_sidebar: async (_supabase, args = {}) => {
      await store.ensureDirectories();
      const workspaceId = args.workspace_id || "local";
      const sidebarFile = path.join(store.baseDir, "sidebar.json");
      const now = new Date().toISOString();

      let stored = {};
      try {
        stored = JSON.parse(await fs.readFile(sidebarFile, "utf8")) || {};
      } catch {}

      if (args.classic_layout && typeof args.classic_layout === "object") {
        stored.classicLayout = args.classic_layout;
      }

      if (args.reset === true) {
        stored.sidebarHtmlCss = null;
        stored.sidebarViewId = null;
        stored.updatedAt = now;
        await fs.writeFile(sidebarFile, JSON.stringify(stored, null, 2), "utf8");
        return {
          success: true,
          workspace_id: workspaceId,
          is_custom: false,
          sidebar: null,
          view_id: null,
          message: "Reset local workspace sidebar to Blueprint's default sidebar.",
        };
      }

      const existingSidebar = stored.sidebarHtmlCss;
      const tpl = args.template_id ? getSidebarTemplateById(args.template_id) : undefined;
      const baseline = tpl || STARTER_SIDEBAR_TEMPLATES[0];

      const base =
        !tpl && existingSidebar && typeof existingSidebar.html === "string" && existingSidebar.html.trim()
          ? {
              title: String(existingSidebar.title || "Custom Sidebar"),
              templateId: existingSidebar.templateId,
              html: existingSidebar.html,
              css: typeof existingSidebar.css === "string" ? existingSidebar.css : "",
              js: typeof existingSidebar.js === "string" ? existingSidebar.js : "",
              headerActions: existingSidebar.headerActions,
            }
          : {
              title: baseline.title,
              templateId: baseline.id,
              html: baseline.html,
              css: baseline.css,
              js: "",
              headerActions: undefined,
            };

      const title = String(args.title || base.title || "Custom Sidebar").trim().slice(0, HTML_CSS_LIMITS.titleMax);
      let nextHtml = typeof args.html === "string" && args.html.trim() ? args.html : base.html;
      let nextCss = typeof args.css === "string" ? args.css : base.css;
      let nextJs = typeof args.js === "string" ? args.js : base.js;

      if (Array.isArray(args.add_buttons) && args.add_buttons.length > 0) {
        nextHtml = injectSidebarCustomButtons(nextHtml, args.add_buttons);
      }
      if (Array.isArray(args.edits) && args.edits.length > 0) {
        const edited = applySourceEdits({ html: nextHtml, css: nextCss, js: nextJs }, args.edits);
        nextHtml = edited.html;
        nextCss = edited.css;
        nextJs = edited.js;
      }

      nextHtml = normalizeInlineMutateAttributes(nextHtml);
      const guardrail = checkHtmlCssGuardrails({ html: nextHtml, css: nextCss, js: nextJs });
      if (!guardrail.ok) {
        throw new Error(`Workspace sidebar guardrail rejected: ${guardrail.error}`);
      }

      const cleanHtml = sanitizeViewHtml(nextHtml);
      const cleanCss = sanitizeViewCss(nextCss);
      const cleanJs = nextJs.trim() ? sanitizeViewJs(nextJs) : "";
      const headerActions = normalizeHeaderActions(args.header_actions) || base.headerActions;

      const sidebarConfig = {
        title,
        ...(base.templateId && !args.html ? { templateId: base.templateId } : {}),
        ...(tpl ? { templateId: tpl.id } : {}),
        html: cleanHtml,
        css: cleanCss,
        ...(cleanJs ? { js: cleanJs } : {}),
        ...(headerActions ? { headerActions } : {}),
        updatedAt: now,
      };

      let savedViewId = null;
      if (args.save_as_view === true) {
        const pagesDir = path.join(store.baseDir, "pages");
        await fs.mkdir(pagesDir, { recursive: true });
        savedViewId = crypto.randomUUID();
        const viewRecord = {
          id: savedViewId,
          blueprint_id: workspaceId,
          title,
          intent_prompt: String(args.prompt || title).trim().slice(0, 2000),
          render_mode: "html_css",
          view_kind: "sidebar",
          code_html: cleanHtml,
          code_css: cleanCss,
          code_js: cleanJs || null,
          bindings_manifest: extractViewBindingsManifest(cleanHtml),
          created_at: now,
          updated_at: now,
        };
        await fs.writeFile(path.join(pagesDir, `${savedViewId}.json`), JSON.stringify(viewRecord, null, 2), "utf8");
      }

      stored.sidebarHtmlCss = sidebarConfig;
      if (savedViewId) stored.sidebarViewId = savedViewId;
      stored.updatedAt = now;
      await fs.writeFile(sidebarFile, JSON.stringify(stored, null, 2), "utf8");

      return {
        success: true,
        workspace_id: workspaceId,
        is_custom: true,
        sidebar: sidebarConfig,
        view_id: savedViewId,
        message: `Updated local workspace sidebar '${title}'.`,
      };
    },

    bkn_check_blast_radius: async (_supabase, args = {}) => {
      const startedAt = Date.now();
      const target = String(args.target || "").trim();
      if (!target) {
        throw new Error("target is required for bkn_check_blast_radius");
      }
      const boundedHops = clampMcpLimit(args.max_hops, MCP_LIMITS.blastRadiusHops);
      const includeProvisional = args.include_provisional === true;

      const allRes = await store.queryGraph("", "", 5000);
      const allNodes = allRes.nodes || [];
      const allEdges = allRes.edges || [];

      const targetLower = target.toLowerCase();
      const targetBase = targetLower.split("/").pop() || targetLower;
      const targetTokens = targetLower.split(/[^a-z0-9_.-]+/).filter((t) => t.length >= 2);

      const scoreMatch = (n) => {
        const title = String(n.title || n.name || "").toLowerCase();
        const content = String(n.content || n.description || "").toLowerCase();
        const src = String(n.properties?.source_path || n.properties?.file_path || "").toLowerCase();
        if (title === targetLower || src === targetLower || String(n.id || "").toLowerCase() === targetLower) return 10;
        if (title.includes(targetLower) || src.includes(targetLower)) return 6;
        if (targetBase.length >= 3 && (title.includes(targetBase) || src.includes(targetBase))) return 4;
        let hits = 0;
        for (const tok of targetTokens) {
          if (title.includes(tok) || src.includes(tok)) hits += 2;
          else if (content.includes(tok)) hits += 1;
        }
        return hits >= 2 ? hits : 0;
      };

      const scoredMatches = allNodes
        .map((n) => ({ node: n, score: scoreMatch(n) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);
      const topScore = scoredMatches[0]?.score || 0;
      const matched = (topScore >= 10 ? scoredMatches.filter((x) => x.score >= 10) : scoredMatches)
        .slice(0, 8)
        .map((x) => x.node);

      const byId = new Map(allNodes.map((n) => [n.id, n]));
      const adj = new Map();
      for (const e of allEdges) {
        if (!adj.has(e.source)) adj.set(e.source, []);
        if (!adj.has(e.target)) adj.set(e.target, []);
        adj.get(e.source).push(e.target);
        adj.get(e.target).push(e.source);
      }

      const visitedDepth = new Map();
      const queue = [];
      for (const m of matched) {
        visitedDepth.set(m.id, 0);
        queue.push({ id: m.id, depth: 0 });
      }

      let head = 0;
      while (head < queue.length) {
        const { id, depth } = queue[head++];
        if (depth >= boundedHops) continue;
        // Prevent super-hub fan-out: do not expand outward from the root project hub node
        // into unrelated siblings on hop > 0.
        const currentNode = byId.get(id);
        const isRootHub =
          depth > 0 &&
          (Array.isArray(currentNode?.tags) && currentNode.tags.includes("root"));
        if (isRootHub) continue;

        for (const peer of adj.get(id) || []) {
          if (!visitedDepth.has(peer) && byId.has(peer)) {
            visitedDepth.set(peer, depth + 1);
            queue.push({ id: peer, depth: depth + 1 });
          }
        }
      }

      const compactBlastLocalNode = (node, hop) => {
        const full = toMcpNode(node);
        const rawDesc = typeof full.description === "string" ? full.description.trim() : "";
        return {
          uuid: full.uuid ?? full.id,
          name: full.name,
          label: full.label,
          ...(full.status ? { status: full.status } : {}),
          ...(rawDesc ? { description: rawDesc.length > 240 ? `${rawDesc.slice(0, 237)}...` : rawDesc } : {}),
          ...(hop !== undefined ? { hop } : {}),
        };
      };

      const governingRules = [];
      const activeDecisions = [];
      const supersededDecisions = [];
      const impactedNodes = [];
      let quarantinedProvisionalCount = 0;

      for (const [id, hop] of visitedDepth.entries()) {
        const node = byId.get(id);
        if (!node) continue;
        const label = String(node.label || "");
        const isProvisional = Boolean(node.properties?.is_provisional || String(node.status || "").toLowerCase() === "provisional");
        const isSuperseded = Boolean(node.properties?.is_superseded || String(node.status || "").toLowerCase() === "superseded");

        if (isProvisional && !includeProvisional && (label === "Rule" || label === "Decision")) {
          quarantinedProvisionalCount += 1;
          continue;
        }

        const mapped = compactBlastLocalNode(node, hop);
        if (label === "Rule") governingRules.push(mapped);
        else if (label === "Decision") {
          if (isSuperseded) supersededDecisions.push(mapped);
          else activeDecisions.push(mapped);
        } else if (hop > 0) {
          impactedNodes.push(mapped);
        }
      }

      return {
        success: true,
        target,
        matched_nodes: matched.map((m) => compactBlastLocalNode(m, 0)),
        impacted_nodes: impactedNodes,
        governing_rules: governingRules,
        active_decisions: activeDecisions,
        superseded_decisions: supersededDecisions,
        quarantined_provisional_count: quarantinedProvisionalCount,
        hop_count: boundedHops,
        duration_ms: Date.now() - startedAt,
      };
    },

    bkn_workspace_get_repo: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const { files: fileMap, seeded } = await loadLocalWorkspaceOsRepo();
      const parsedPkg = parseWorkspacePackageJson(fileMap);
      const pkg = parsedPkg.ok ? parsedPkg.pkg : parsedPkg.fallback;
      const limit = clampMcpLimit(args.limit, MCP_LIMITS.workspaceRepoFiles);
      const rawPath = typeof args.path === "string" ? args.path.trim() : "";
      const rawDir = typeof args.directory === "string" ? args.directory.trim().replace(/^\/+/, "") : "";
      const includeContent = args.include_content === true || Boolean(rawPath);

      let singleFile = null;
      if (rawPath) {
        const cleanTarget = isWorkspaceOsMcpPath(rawPath)
          ? stripWorkspaceOsPrefix(rawPath)
          : normalizeWorkspacePath(rawPath);
        if (!cleanTarget || !Object.prototype.hasOwnProperty.call(fileMap, cleanTarget)) {
          throw new Error(`Workspace OS file '${rawPath}' not found.`);
        }
        const content = fileMap[cleanTarget];
        singleFile = {
          path: cleanTarget,
          language: inferWorkspaceFileLanguage(cleanTarget),
          size_bytes: Buffer.byteLength(content, "utf8"),
          line_count: content.length === 0 ? 0 : content.split("\n").length,
          updated_at: null,
          content,
        };
      }

      const allPaths = Object.keys(fileMap).sort();
      const filteredPaths = allPaths
        .filter((p) => (singleFile ? p === singleFile.path : rawDir ? p.startsWith(rawDir) : true))
        .slice(0, limit);

      const files = filteredPaths.map((p) => {
        const content = fileMap[p];
        return {
          path: p,
          language: inferWorkspaceFileLanguage(p),
          size_bytes: Buffer.byteLength(content, "utf8"),
          line_count: content.length === 0 ? 0 : content.split("\n").length,
          updated_at: null,
          ...(includeContent ? { content } : {}),
        };
      });

      const inv = listWorkspacePackageInventory(fileMap);
      const validation = args.include_compile_check === true ? validateAndAnalyzeWorkspaceRepo(fileMap) : null;

      return {
        success: true,
        workspace_id: workspaceId,
        seeded,
        entry: pkg.entry || "bpw/shell/Workspace.tsx",
        package_json: pkg,
        file_count: allPaths.length,
        files,
        ...(singleFile ? { file: singleFile } : {}),
        local_packages: inv.local_packages,
        installed_packages: inv.installed_packages,
        fonts: inv.installed_fonts,
        ...(validation
          ? {
              compiled_ok: validation.ok,
              compile_ms: validation.compileMs,
              diagnostics: validation.diagnostics,
            }
          : {}),
      };
    },

    bkn_workspace_validate: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const { files: baseFiles } = await loadLocalWorkspaceOsRepo();
      let candidateFiles = { ...baseFiles };

      if (args.files && typeof args.files === "object" && !Array.isArray(args.files)) {
        for (const [k, v] of Object.entries(args.files)) {
          const norm = normalizeWorkspacePath(k);
          if (norm && typeof v === "string") candidateFiles[norm] = v;
        }
      }

      let patchErrors = [];
      if (Array.isArray(args.operations) && args.operations.length > 0) {
        const patched = applyWorkspacePatchOperations(candidateFiles, args.operations);
        candidateFiles = patched.files;
        patchErrors = patched.errors;
      }

      const analysis = validateAndAnalyzeWorkspaceRepo(candidateFiles);
      const diagnostics = [
        ...patchErrors.map((msg) => ({ severity: "error", file: "package.json", code: "PATCH_ERROR", message: msg })),
        ...analysis.diagnostics,
      ];
      const errorCount = diagnostics.filter((d) => d.severity === "error").length;
      const warningCount = diagnostics.filter((d) => d.severity === "warning").length;

      return {
        success: true,
        workspace_id: workspaceId,
        compiled_ok: errorCount === 0,
        entry_module: analysis.entryModule,
        file_count: analysis.fileCount,
        error_count: errorCount,
        warning_count: warningCount,
        diagnostics,
        packages: analysis.packages,
        fonts: analysis.fonts,
        aliases: analysis.aliases,
        compile_ms: analysis.compileMs,
      };
    },

    bkn_workspace_apply_patch: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const operations = Array.isArray(args.operations) ? args.operations : [];
      const instruction = typeof args.instruction === "string" ? args.instruction.trim() : "";
      const dryRun = args.dry_run === true;
      const rejectOnError = args.reject_on_compile_error !== false;

      if (operations.length === 0) {
        if (instruction) {
          throw new Error(
            "AI Workspace Architect (`instruction`) mode runs on the hosted MCP endpoint (/api/mcp/messages). In local mode, pass explicit `operations`."
          );
        }
        throw new Error("Provide either a non-empty `operations` array or `instruction` for bkn_workspace_apply_patch.");
      }

      const { files: baseFiles } = await loadLocalWorkspaceOsRepo();
      const patched = applyWorkspacePatchOperations(baseFiles, operations);
      const analysis = validateAndAnalyzeWorkspaceRepo(patched.files);
      const diagnostics = [
        ...patched.errors.map((msg) => ({ severity: "error", file: "package.json", code: "PATCH_ERROR", message: msg })),
        ...analysis.diagnostics,
      ];
      const compiledOk = patched.ok && analysis.ok;

      if (dryRun || (rejectOnError && !compiledOk)) {
        return {
          success: dryRun ? compiledOk : false,
          workspace_id: workspaceId,
          dry_run: dryRun,
          persisted: false,
          touched_paths: patched.touchedPaths,
          deleted_paths: patched.deletedPaths,
          file_count: Object.keys(patched.files).length,
          compiled_ok: compiledOk,
          diagnostics,
          snapshot_id: null,
          message: dryRun
            ? `Dry-run completed (${compiledOk ? "valid" : "errors found"}).`
            : "Patch rejected because validation failed (set reject_on_compile_error: false to save anyway).",
        };
      }

      const snapshotId = await persistLocalWorkspaceOs(patched.files, {
        label:
          typeof args.label === "string" && args.label.trim()
            ? args.label.trim()
            : `Local Patch (${patched.touchedPaths.length + patched.deletedPaths.length} files)`,
        authorType: "ai",
        commitMessage:
          typeof args.commit_message === "string" && args.commit_message.trim()
            ? args.commit_message.trim()
            : `Applied ${operations.length} Workspace OS operation(s)`,
        isLkg: compiledOk,
      });

      return {
        success: true,
        workspace_id: workspaceId,
        dry_run: false,
        persisted: true,
        touched_paths: patched.touchedPaths,
        deleted_paths: patched.deletedPaths,
        file_count: Object.keys(patched.files).length,
        compiled_ok: compiledOk,
        diagnostics,
        snapshot_id: snapshotId,
        message: `Applied ${operations.length} operation(s) to local Workspace OS (${patched.touchedPaths.length} written, ${patched.deletedPaths.length} deleted).`,
      };
    },

    bkn_workspace_packages: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const action = typeof args.action === "string" && args.action.trim() ? args.action.trim() : "list";
      const { files: baseFiles } = await loadLocalWorkspaceOsRepo();

      if (action === "list") {
        const inv = listWorkspacePackageInventory(baseFiles, args.query || "", args.category || "");
        return {
          success: true,
          workspace_id: workspaceId,
          action: "list",
          ...inv,
          message: `Found ${inv.local_packages.length} local @workspace/* package(s), ${inv.installed_packages.length} installed curated package(s), and ${inv.installed_fonts.length} font pack(s).`,
        };
      }

      const nextFiles = { ...baseFiles };
      const parsed = parseWorkspacePackageJson(nextFiles);
      const pkg = parsed.ok ? { ...parsed.pkg } : { ...parsed.fallback };
      const manifestPath = parsed.manifestPath;
      let message = "";

      if (action === "install") {
        const spec = resolveCuratedPackage(args.package_id);
        if (!spec) throw new Error(`Curated package '${args.package_id}' is not in the zero-egress sandbox registry.`);
        const curCount = Object.keys(pkg.dependencies || {}).filter((d) => resolveCuratedPackage(d)).length;
        if (!pkg.dependencies?.[spec.id] && curCount >= WORKSPACE_OS_LIMITS.maxPackages) {
          throw new Error(`Maximum of ${WORKSPACE_OS_LIMITS.maxPackages} curated sandbox packages reached.`);
        }
        pkg.dependencies = { ...(pkg.dependencies || {}), [spec.id]: spec.version };
        nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
        message = `Installed curated sandbox package '${spec.id}@${spec.version}'.`;
      } else if (action === "remove") {
        const rawId = String(args.package_id || "").trim();
        if (!rawId) throw new Error("Missing required parameter: 'package_id'");
        if (rawId.startsWith("@workspace/")) {
          const nextAliases = { ...(pkg.aliases || {}) };
          const targetPath = nextAliases[rawId];
          delete nextAliases[rawId];
          pkg.aliases = nextAliases;
          if (targetPath && Object.prototype.hasOwnProperty.call(nextFiles, targetPath)) {
            delete nextFiles[targetPath];
          }
          nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
          message = `Removed local package '${rawId}'.`;
        } else {
          const spec = resolveCuratedPackage(rawId);
          const key = spec ? spec.id : rawId;
          const nextDeps = { ...(pkg.dependencies || {}) };
          delete nextDeps[key];
          pkg.dependencies = nextDeps;
          nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
          message = `Removed package '${key}' from ${manifestPath}.`;
        }
      } else if (action === "create_local") {
        const scaffold = createLocalPackageScaffold(args.package_id, args.content, nextFiles);
        nextFiles[scaffold.filePath] = scaffold.content;
        pkg.aliases = { ...(pkg.aliases || {}), [scaffold.alias]: scaffold.filePath };
        nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
        message = `Created local editable package '${scaffold.alias}' at '${scaffold.filePath}'.`;
      } else if (action === "add_font") {
        const font = resolveCuratedFont(args.font_id || args.package_id);
        if (!font) throw new Error(`Font '${args.font_id || args.package_id}' is not in the curated typography registry.`);
        const existingFonts = Array.isArray(pkg.fonts) ? [...pkg.fonts] : [];
        if (!existingFonts.includes(font.id)) {
          if (existingFonts.length >= WORKSPACE_OS_LIMITS.maxFonts) {
            throw new Error(`Maximum of ${WORKSPACE_OS_LIMITS.maxFonts} curated typography packs reached.`);
          }
          existingFonts.push(font.id);
        }
        pkg.fonts = existingFonts;
        nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
        message = `Added curated typography pack '${font.id}' (${font.family}).`;
      } else if (action === "remove_font") {
        const font = resolveCuratedFont(args.font_id || args.package_id);
        const id = font ? font.id : String(args.font_id || args.package_id || "").trim();
        pkg.fonts = (Array.isArray(pkg.fonts) ? pkg.fonts : []).filter((f) => f !== id);
        nextFiles[manifestPath] = `${JSON.stringify(pkg, null, 2)}\n`;
        message = `Removed typography pack '${id}'.`;
      } else {
        throw new Error(`Unsupported package action '${action}'.`);
      }

      const analysis = validateAndAnalyzeWorkspaceRepo(nextFiles);
      await persistLocalWorkspaceOs(nextFiles, {
        label: `Package: ${action}`,
        authorType: "ai",
        commitMessage: message,
        isLkg: analysis.ok,
      });

      const inv = listWorkspacePackageInventory(nextFiles, args.query || "", args.category || "");
      return {
        success: true,
        workspace_id: workspaceId,
        action,
        ...inv,
        compiled_ok: analysis.ok,
        message,
      };
    },

    bkn_workspace_list_snapshots: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const includeFiles = args.include_files === true;
      const lkgOnly = args.lkg_only === true;
      const limit = clampMcpLimit(
        args.limit,
        includeFiles ? MCP_LIMITS.workspaceSnapshotsWithFiles : MCP_LIMITS.workspaceSnapshots
      );
      const all = await loadLocalWorkspaceOsSnapshots();
      const filtered = (lkgOnly ? all.filter((s) => s.is_lkg) : all).slice(0, limit);
      const snapshots = filtered.map((s) => ({
        id: s.id,
        label: s.label,
        author_type: s.author_type,
        commit_message: s.commit_message || "",
        is_lkg: Boolean(s.is_lkg),
        created_at: s.created_at,
        ...(includeFiles ? { files: s.files || {} } : {}),
      }));
      const lkgRow = snapshots.find((s) => s.is_lkg) || null;
      return {
        success: true,
        workspace_id: workspaceId,
        count: snapshots.length,
        lkg_snapshot_id: lkgRow ? lkgRow.id : null,
        snapshots,
      };
    },

    bkn_workspace_restore_snapshot: async (_supabase, args = {}) => {
      const workspaceId = args.workspace_id || "local";
      const snapshotId = typeof args.snapshot_id === "string" ? args.snapshot_id.trim() : "";
      const restoreLkg = args.restore_lkg === true;
      const resetToStarter = args.reset_to_starter === true;
      const { files: currentFiles } = await loadLocalWorkspaceOsRepo();

      let restoredFiles = null;
      let restoredLabel = "";
      let restoredSnapshotId = null;

      if (resetToStarter) {
        restoredFiles = createStarterWorkspaceFiles(args.workspace_name || "Local Blueprint Workspace");
        restoredLabel = "Frontier Starter Workspace";
      } else {
        const all = await loadLocalWorkspaceOsSnapshots();
        let targetSnap = null;
        if (snapshotId) {
          targetSnap = all.find((s) => s.id === snapshotId) || null;
          if (!targetSnap) throw new Error(`Local Workspace OS snapshot '${snapshotId}' not found.`);
        } else if (restoreLkg) {
          targetSnap = all.find((s) => s.is_lkg) || null;
          if (!targetSnap) throw new Error("No Last-Known-Good (LKG) snapshot found in local store.");
        } else {
          throw new Error("Specify `snapshot_id`, `restore_lkg: true`, or `reset_to_starter: true`.");
        }
        restoredFiles = targetSnap.files || {};
        restoredLabel = targetSnap.label || "Saved Snapshot";
        restoredSnapshotId = targetSnap.id;
      }

      const nextSet = new Set(Object.keys(restoredFiles));
      const removedCount = Object.keys(currentFiles).filter((p) => !nextSet.has(p)).length;
      const analysis = validateAndAnalyzeWorkspaceRepo(restoredFiles);
      const auditSnapId = await persistLocalWorkspaceOs(restoredFiles, {
        label: resetToStarter ? "Reset to Starter" : `Restored: ${restoredLabel}`,
        authorType: "system",
        commitMessage: resetToStarter
          ? "Reset local Workspace OS repository to Frontier starter seed"
          : `Restored local Workspace OS snapshot ${restoredSnapshotId || restoredLabel}`,
        isLkg: analysis.ok,
      });

      return {
        success: true,
        workspace_id: workspaceId,
        restored_snapshot_id: restoredSnapshotId || auditSnapId,
        restored_label: restoredLabel,
        file_count: Object.keys(restoredFiles).length,
        removed_count: removedCount,
        compiled_ok: analysis.ok,
        message: `Restored local Workspace OS repository to '${restoredLabel}' (${Object.keys(restoredFiles).length} files).`,
      };
    },
  };
}
