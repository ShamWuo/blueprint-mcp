/**
 * Self-hosted executor map — the `--local` mirror of the hosted handler's
 * context (`apps/web/src/lib/mcp/messages-handler.ts`).
 *
 * The hosted endpoint and this bundle are the same MCP server over two
 * transports, so the split of "advertised tools" / "callable extras" / "tools
 * that only make sense against a local checkout" must match the contract exactly
 * (`src/contract.ts`); `src/__tests__/contract.test.ts` fails if it stops
 * matching. Each entry returns the canonical result keys for its tool.
 *
 * Transport concerns (JSON-RPC framing, argument validation) live in
 * `blueprint-mcp.js`; this file is pure tool dispatch, which is also what the
 * tool runner (`blueprint-cli.js`) uses.
 */
import {
  listWorkspaces,
  createWorkspace,
  getWorkspaceContext,
  queryGraph,
  createNode,
  linkNodes,
  applyPatch,
  ingestContent,
  pushTelemetry,
  getSubgraph,
  getRelatedNodes,
  deleteNode,
  unlinkNodes,
  mutateVariable,
  traverseAgentNode,
  stationAgent,
  emitSignal,
  resolveSignal,
  listSignals,
  writeFileNode,
  readFileNode,
  editFileNode,
  listFileNodes,
  getHotPath,
  logDecision,
  updateKnowledge,
  submitProposal,
  agentBoost,
  verifyNode,
  verifyWorkspace,
  listIntegrations,
  executeIntegration,
  createWorkspacePage,
  listWorkspacePages,
  updateWorkspacePage,
  deleteWorkspacePage,
  getWorkspaceSidebar,
  setWorkspaceSidebar,
  checkBlastRadius,
  getWorkspaceOsRepo,
  applyWorkspaceOsPatch,
  validateWorkspaceOsRepo,
  manageWorkspaceOsPackages,
  listWorkspaceOsSnapshots,
  restoreWorkspaceOsSnapshot,
} from "./core.js";
import {
  connectFolder,
  disconnectFolder,
  initLocalBpwWorkspace,
  listConnectedFolders,
  syncFolderToWorkspace,
  syncLocalBpwWorkspace,
} from "./folder-bridge.js";
import { createStarterWorkspaceFiles } from "./workspace-os.js";
import { serializeGraph } from "./graph-format.generated.js";
import { checkHtmlCssGuardrails } from "./ui-views.js";

/** Every advertised tool, in contract order. */
export const LOCAL_ADVERTISED_EXECUTORS = {
  bkn_list_workspaces: (supabase, args = {}) => listWorkspaces(supabase, args.limit),

  bkn_create_workspace: (supabase, args = {}) =>
    createWorkspace(supabase, args.name, args.description, {
      problem_statement: args.problem_statement,
      target_audience: args.target_audience,
      technologies: args.technologies,
      scope: args.scope,
      key_features: args.key_features,
      work_mode: args.work_mode,
      created_by: args.created_by,
      template_id: args.template_id,
      initial_nodes: args.initial_nodes,
    }),

  bkn_query_graph: (supabase, args = {}) =>
    queryGraph(supabase, args.workspace_id, args.query, args.label, args.limit, Boolean(args.verbose)),

  bkn_ingest_content: (supabase, args = {}) =>
    ingestContent(
      supabase,
      args.workspace_id,
      args.content,
      args.source_name || "mcp_external_app",
      args.source_type || "mcp_ingest"
    ),

  bkn_get_related_nodes: (supabase, args = {}) =>
    getRelatedNodes(
      supabase,
      args.workspace_id,
      args.node ?? args.node_identifier ?? args.node_name ?? args.node_uuid,
      args.limit
    ),

  bkn_create_node: (supabase, args = {}) =>
    createNode(
      supabase,
      args.workspace_id,
      args.name,
      args.label,
      args.description,
      args.metadata || {},
      args.node_class,
      args.verification
    ),

  bkn_link_nodes: (supabase, args = {}) =>
    linkNodes(
      supabase,
      args.workspace_id,
      args.source_id || args.source_uuid || args.source_name,
      args.target_id || args.target_uuid || args.target_name,
      args.relationship_type || args.edge_type,
      args.description || "",
      args.properties
    ),

  bkn_apply_patch: (supabase, args = {}) =>
    applyPatch(supabase, args.workspace_id, args.nodes || [], args.edges || []),

  bkn_get_workspace_context: (supabase, args = {}) =>
    getWorkspaceContext(
      supabase,
      args.workspace_id,
      args.include_docs ?? true,
      args.include_tasks ?? true
    ),

  bkn_push_telemetry: (supabase, args = {}) =>
    pushTelemetry(
      supabase,
      args.workspace_id,
      args.event_name,
      args.payload || {},
      args.severity || "info"
    ),

  bkn_mutate_variable: (supabase, args = {}) =>
    mutateVariable(
      supabase,
      args.workspace_id,
      args.node_identifier,
      args.operation,
      args.amount ?? null,
      args.value
    ),

  bkn_delete_node: (supabase, args = {}) =>
    deleteNode(supabase, args.workspace_id, args.node_identifier),

  bkn_unlink_nodes: (supabase, args = {}) =>
    unlinkNodes(
      supabase,
      args.workspace_id,
      args.source_name,
      args.target_name,
      args.relationship_type ?? null
    ),

  bkn_get_subgraph: (supabase, args = {}) =>
    getSubgraph(supabase, args.workspace_id, args.parent_uuid ?? null),

  agent_traverse_node: (supabase, args = {}) =>
    traverseAgentNode(
      supabase,
      args.workspace_id,
      args.target_node_uuid,
      args.reason || "",
      args.agent_id ?? null
    ),

  bkn_emit_signal: (supabase, args = {}) =>
    emitSignal(supabase, args.workspace_id, {
      title: args.title || args.signal_name,
      targetNodeUuid: args.target_node_uuid ?? null,
      severity: args.severity || "info",
      signalType: args.signal_type || "agent_alert",
      description: args.description || "",
      propagationMode: args.propagation_mode || "local",
      payload: args.payload || {},
      isPersistent: args.is_persistent === true,
    }),

  bkn_resolve_signal: (supabase, args = {}) =>
    resolveSignal(supabase, args.signal_uuid || args.signal_id, args.resolution_note || ""),

  bkn_list_signals: (supabase, args = {}) =>
    listSignals(supabase, args.workspace_id, args.target_node_uuid ?? null, args.limit),

  bkn_write_file: (supabase, args = {}) =>
    writeFileNode(
      supabase,
      args.workspace_id,
      args.path,
      args.content,
      args.language,
      args.description,
      args.label
    ),

  bkn_read_file: (supabase, args = {}) =>
    readFileNode(supabase, args.workspace_id, args.path),

  bkn_edit_file: (supabase, args = {}) =>
    editFileNode(
      supabase,
      args.workspace_id,
      args.path,
      args.target,
      args.replacement,
      args.all
    ),

  bkn_list_files: (supabase, args = {}) =>
    listFileNodes(supabase, args.workspace_id, args.directory, args.limit),

  bkn_verify_node: (supabase, args = {}) =>
    verifyNode(
      supabase,
      args.workspace_id,
      args.node || args.node_name || args.node_uuid,
      args.files_changed || [],
      args.custom_spec || null
    ),

  bkn_verify_workspace: (supabase, args = {}) =>
    verifyWorkspace(
      supabase,
      args.workspace_id,
      args.label || null,
      args.limit
    ),

  bkn_list_integrations: (supabase, args = {}) =>
    listIntegrations(
      supabase,
      args.workspace_id,
      args.query || "",
      args.category || "",
      args.include_recipes ?? true
    ),

  bkn_execute_integration: (supabase, args = {}) =>
    executeIntegration(
      supabase,
      args.workspace_id,
      args.action,
      args.arguments || {},
      {
        userId: args.user_id,
        connectedAccountId: args.connected_account_id,
        ingestToGraph: args.ingest_to_graph === true,
      }
    ),

  bkn_connect_folder: (_supabase, args = {}) =>
    connectFolder({
      folderPath: args.path,
      workspaceId: args.workspace_id,
      workspaceName: args.workspace_name,
      include: args.include,
      ignore: args.ignore,
      maxFileSizeBytes: args.max_file_size_bytes,
    }),

  bkn_disconnect_folder: (_supabase, args = {}) =>
    disconnectFolder({
      folderPath: args.path,
    }),

  bkn_list_folders: () => listConnectedFolders(),

  bkn_sync_folder: (supabase, args = {}) =>
    syncFolderToWorkspace({
      folderPath: args.path,
      workspaceId: args.workspace_id,
      dryRun: args.dry_run === true,
      force: args.force === true,
      writeFileFn: (fileArgs) =>
        writeFileNode(
          supabase,
          fileArgs.workspace_id,
          fileArgs.path,
          fileArgs.content,
          fileArgs.language
        ),
    }),

  bkn_create_page: (supabase, args = {}) =>
    createWorkspacePage(supabase, args.workspace_id, args),

  bkn_list_pages: (supabase, args = {}) =>
    listWorkspacePages(supabase, args.workspace_id, args),

  bkn_update_page: (supabase, args = {}) =>
    updateWorkspacePage(supabase, args.workspace_id, args),

  bkn_delete_page: (supabase, args = {}) =>
    deleteWorkspacePage(supabase, args.workspace_id, args),

  bkn_preview_page: async (_supabase, args = {}) => {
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
      workspace_id: args.workspace_id || "default",
      packages,
      fonts,
      guardrail_error: guardrail.ok ? null : guardrail.error,
      static_design_issues: [],
      static_design_warnings: [],
      interactivity_errors: [],
      interactivity_warnings: [],
      visual_capture_available: false,
      visual_capture_error:
        "Visual screenshot preview runs on the hosted MCP endpoint (/api/mcp/messages) with Chromium enabled.",
      dom_audit: null,
    };
  },

  bkn_get_sidebar: (supabase, args = {}) =>
    getWorkspaceSidebar(supabase, args.workspace_id, args),

  bkn_set_sidebar: (supabase, args = {}) =>
    setWorkspaceSidebar(supabase, args.workspace_id, args),

  bkn_check_blast_radius: (supabase, args = {}) =>
    checkBlastRadius(
      supabase,
      args.workspace_id,
      args.target,
      args.max_hops,
      args.include_provisional === true
    ),

  bkn_workspace_get_repo: (supabase, args = {}) =>
    getWorkspaceOsRepo(supabase, args.workspace_id, args),

  bkn_workspace_apply_patch: (supabase, args = {}) =>
    applyWorkspaceOsPatch(supabase, args.workspace_id, args),

  bkn_workspace_validate: (supabase, args = {}) =>
    validateWorkspaceOsRepo(supabase, args.workspace_id, args),

  bkn_workspace_packages: (supabase, args = {}) =>
    manageWorkspaceOsPackages(supabase, args.workspace_id, args),

  bkn_workspace_list_snapshots: (supabase, args = {}) =>
    listWorkspaceOsSnapshots(supabase, args.workspace_id, args),

  bkn_workspace_restore_snapshot: (supabase, args = {}) =>
    restoreWorkspaceOsSnapshot(supabase, args.workspace_id, args),
};

/** Callable but unadvertised, in both modes (see `MCP_EXTRA_TOOL_EXECUTORS`). */
export const LOCAL_EXTRA_EXECUTORS = {
  agent_station: (supabase, args = {}) =>
    stationAgent(
      supabase,
      args.workspace_id,
      args.agent_id,
      args.home_node_uuid ?? null,
      args.current_node_uuid ?? null
    ),
  bkn_agent_boost: (supabase, args = {}) =>
    agentBoost(
      supabase,
      args.workspace_id,
      args.task,
      args.target_entity || args.target_service
    ),
};

/**
 * Self-hosted only: these read the local checkout (`kernel/AGENTS.md`,
 * `kernel/notes/notes.md`) instead of the graph, so they cannot exist on the
 * hosted endpoint. Never advertised, so the advertised set stays identical in
 * both modes.
 */
export const LOCAL_REPO_TOOL_EXECUTORS = {
  get_hot_path: () => getHotPath(),
  log_decision: (_supabase, args = {}) =>
    logDecision(args.decision, args.outcome, args.owner || "Antigravity"),
  update_knowledge: (_supabase, args = {}) => updateKnowledge(args.filename, args.content),
  submit_proposal: (supabase, args = {}) =>
    submitProposal(
      supabase,
      args.workspace_id,
      args.title,
      args.description,
      args.contracts,
      args.test_plans,
      args.files_to_modify || []
    ),

  bkn_workspace_init_local: async (supabase, args = {}) => {
    const folderPath = args.path || process.cwd();
    const workspaceId = args.workspace_id || process.env.BLUEPRINT_WORKSPACE_ID || "local";
    const workspaceName = args.workspace_name || "Blueprint Workspace";
    let files = createStarterWorkspaceFiles(workspaceName, { workspaceId });
    let graphFiles = {};

    if (supabase && workspaceId !== "local") {
      try {
        const repo = await getWorkspaceOsRepo(supabase, workspaceId, { include_content: true });
        if (repo && Array.isArray(repo.files) && repo.files.length > 0) {
          files = Object.fromEntries(repo.files.map((f) => [f.path, f.content ?? ""]));
        }
        const [{ data: nodes }, { data: edges }] = await Promise.all([
          supabase.from("bkn_nodes").select("*").eq("blueprint_id", workspaceId).or("is_archived.is.null,is_archived.eq.false"),
          supabase.from("bkn_edges").select("*").eq("blueprint_id", workspaceId),
        ]);
        const serialized = serializeGraph(nodes || [], edges || [], {
          workspace: workspaceName,
          blueprintId: workspaceId,
          dir: "bpw/knowledge-graph",
        });
        graphFiles = Object.fromEntries(serialized.files.map((f) => [f.path, f.content]));
      } catch {
        // Fall back to starter files cleanly in offline mode
      }
    }

    return initLocalBpwWorkspace({
      folderPath,
      workspaceId,
      files,
      graphFiles,
      overwrite: args.overwrite === true,
    });
  },

  bkn_workspace_sync_local: async (supabase, args = {}) => {
    const folderPath = args.path || process.cwd();
    const workspaceId = args.workspace_id || process.env.BLUEPRINT_WORKSPACE_ID || "local";
    const workspaceName = args.workspace_name || "Blueprint Workspace";
    let onlineFiles = createStarterWorkspaceFiles(workspaceName, { workspaceId });

    if (supabase && workspaceId !== "local") {
      const repo = await getWorkspaceOsRepo(supabase, workspaceId, { include_content: true });
      const codeMap = Object.fromEntries((repo?.files || []).map((f) => [f.path, f.content ?? ""]));
      const [{ data: nodes }, { data: edges }] = await Promise.all([
        supabase.from("bkn_nodes").select("*").eq("blueprint_id", workspaceId).or("is_archived.is.null,is_archived.eq.false"),
        supabase.from("bkn_edges").select("*").eq("blueprint_id", workspaceId),
      ]);
      const serialized = serializeGraph(nodes || [], edges || [], {
        workspace: workspaceName,
        blueprintId: workspaceId,
        dir: "bpw/knowledge-graph",
      });
      const graphMap = Object.fromEntries(serialized.files.map((f) => [f.path, f.content]));
      onlineFiles = { ...codeMap, ...graphMap };
    }

    return syncLocalBpwWorkspace({
      folderPath,
      workspaceId,
      direction: args.direction || "bidirectional",
      dryRun: args.dry_run === true,
      onlineFiles,
      writeOnlineFilesFn:
        supabase && workspaceId !== "local"
          ? async (codeFiles, changedPaths) => {
              const operations = changedPaths
                .filter((p) => Object.prototype.hasOwnProperty.call(codeFiles, p))
                .map((p) => ({ op: "write", path: p, content: codeFiles[p] }));
              if (operations.length > 0) {
                await applyWorkspaceOsPatch(supabase, workspaceId, {
                  operations,
                  label: "CLI Local bpw/ Sync",
                  commit_message: `Pushed ${operations.length} file(s) from local bpw/`,
                });
              }
            }
          : undefined,
    });
  },
};

/** Everything this bundle can execute, advertised or not. */
export const LOCAL_TOOL_EXECUTORS = {
  ...LOCAL_ADVERTISED_EXECUTORS,
  ...LOCAL_EXTRA_EXECUTORS,
  ...LOCAL_REPO_TOOL_EXECUTORS,
};
