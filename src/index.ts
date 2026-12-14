export * from "./limits";
export * from "./tools";
export * from "./contract";
export * from "./handler";
import { MCP_LIMITS } from "./limits";

export interface BlueprintClientOptions {
  apiKey: string;
  baseUrl?: string;
}

export class BlueprintMCPClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(options: BlueprintClientOptions) {
    this.apiKey = options.apiKey;
    // Default to the hosted service: `new BlueprintMCPClient({ apiKey })` is the
    // documented first call, and defaulting to localhost made it fail for anyone
    // who was not already running the stack. Self-hosters pass `baseUrl`.
    this.baseUrl = (options.baseUrl || "https://www.bluesc.org").replace(/\/$/, "");
  }

  private async request(method: string, params?: Record<string, any>) {
    const res = await fetch(`${this.baseUrl}/api/mcp/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method,
        params
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`MCP Request Failed (${res.status}): ${errText}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(`MCP Error (${data.error.code}): ${data.error.message}`);
    }

    return data.result;
  }

  async callTool(name: string, args: Record<string, any>) {
    return this.request("tools/call", { name, arguments: args });
  }

  async listWorkspaces(limit: number = MCP_LIMITS.listWorkspaces.default) {
    return this.callTool("bkn_list_workspaces", { limit });
  }

  async createWorkspace(name: string, description?: string, options?: Record<string, any>) {
    return this.callTool("bkn_create_workspace", { name, description, ...options });
  }

  async queryGraph(query?: string, label?: string, limit: number = MCP_LIMITS.queryGraph.default) {
    return this.callTool("bkn_query_graph", { query, label, limit });
  }

  async ingestContent(content: string, sourceName: string = "external_app", sourceType: string = "mcp_sdk") {
    return this.callTool("bkn_ingest_content", { content, source_name: sourceName, source_type: sourceType });
  }

  async createNode(name: string, label: string, description: string, metadata?: Record<string, any>, nodeClass?: string) {
    return this.callTool("bkn_create_node", { name, label, description, metadata, node_class: nodeClass });
  }

  async linkNodes(sourceName: string, targetName: string, relationshipType: string, description?: string) {
    return this.callTool("bkn_link_nodes", { source_name: sourceName, target_name: targetName, relationship_type: relationshipType, description });
  }

  async getWorkspaceContext(includeDocs: boolean = true, includeTasks: boolean = true) {
    return this.callTool("bkn_get_workspace_context", { include_docs: includeDocs, include_tasks: includeTasks });
  }

  async pushTelemetry(eventName: string, payload: Record<string, any>, severity: string = "info") {
    return this.callTool("bkn_push_telemetry", { event_name: eventName, severity, payload });
  }

  async mutateVariable(
    nodeIdentifier: string,
    operation: "increment" | "decrement" | "set" | "toggle" | "reset",
    options?: { amount?: number; value?: any; workspaceId?: string }
  ) {
    return this.callTool("bkn_mutate_variable", {
      node_identifier: nodeIdentifier,
      operation,
      amount: options?.amount,
      value: options?.value,
      workspace_id: options?.workspaceId,
    });
  }

  async getSubgraph(parentUuid?: string | null, workspaceId?: string) {
    return this.callTool("bkn_get_subgraph", { parent_uuid: parentUuid, workspace_id: workspaceId });
  }

  async traverseNode(targetNodeUuid: string, reason?: string, agentId?: string) {
    return this.callTool("agent_traverse_node", { target_node_uuid: targetNodeUuid, reason, agent_id: agentId });
  }

  async stationAgent(agentId: string, homeNodeUuid?: string, currentNodeUuid?: string) {
    return this.callTool("agent_station", { agent_id: agentId, home_node_uuid: homeNodeUuid, current_node_uuid: currentNodeUuid });
  }

  async emitSignal(options: {
    title: string;
    targetNodeUuid?: string;
    severity?: "info" | "warning" | "critical" | "success";
    signalType?: string;
    description?: string;
    propagationMode?: "local" | "downstream" | "upstream" | "broadcast";
    payload?: Record<string, any>;
    isPersistent?: boolean;
    workspaceId?: string;
  }) {
    return this.callTool("bkn_emit_signal", {
      title: options.title,
      target_node_uuid: options.targetNodeUuid,
      severity: options.severity,
      signal_type: options.signalType,
      description: options.description,
      propagation_mode: options.propagationMode,
      payload: options.payload,
      is_persistent: options.isPersistent,
      workspace_id: options.workspaceId,
    });
  }

  async resolveSignal(signalUuid: string, resolutionNote?: string) {
    return this.callTool("bkn_resolve_signal", {
      signal_uuid: signalUuid,
      resolution_note: resolutionNote,
    });
  }

  async listSignals(options?: { targetNodeUuid?: string; limit?: number; workspaceId?: string }) {
    return this.callTool("bkn_list_signals", {
      target_node_uuid: options?.targetNodeUuid,
      limit: options?.limit,
      workspace_id: options?.workspaceId,
    });
  }

  async writeFile(
    path: string,
    content: string,
    options?: { language?: string; description?: string; label?: string; workspaceId?: string }
  ) {
    return this.callTool("bkn_write_file", {
      path,
      content,
      language: options?.language,
      description: options?.description,
      label: options?.label,
      workspace_id: options?.workspaceId,
    });
  }

  async readFile(path: string, options?: { workspaceId?: string }) {
    return this.callTool("bkn_read_file", {
      path,
      workspace_id: options?.workspaceId,
    });
  }

  async editFile(
    path: string,
    target: string,
    replacement: string,
    options?: { all?: boolean; workspaceId?: string }
  ) {
    return this.callTool("bkn_edit_file", {
      path,
      target,
      replacement,
      all: options?.all,
      workspace_id: options?.workspaceId,
    });
  }

  async listFiles(options?: { directory?: string; workspaceId?: string }) {
    return this.callTool("bkn_list_files", {
      directory: options?.directory,
      workspace_id: options?.workspaceId,
    });
  }

  async listIntegrations(options?: {
    workspaceId?: string;
    query?: string;
    category?: string;
    includeRecipes?: boolean;
  }) {
    return this.callTool("bkn_list_integrations", {
      workspace_id: options?.workspaceId,
      query: options?.query,
      category: options?.category,
      include_recipes: options?.includeRecipes,
    });
  }

  async executeIntegration(
    action: string,
    args?: Record<string, any>,
    options?: {
      workspaceId?: string;
      userId?: string;
      connectedAccountId?: string;
      ingestToGraph?: boolean;
    }
  ) {
    return this.callTool("bkn_execute_integration", {
      action,
      arguments: args || {},
      workspace_id: options?.workspaceId,
      user_id: options?.userId,
      connected_account_id: options?.connectedAccountId,
      ingest_to_graph: options?.ingestToGraph,
    });
  }

  async connectFolder(
    path: string,
    options?: {
      workspaceId?: string;
      workspaceName?: string;
      include?: string[];
      ignore?: string[];
      maxFileSizeBytes?: number;
    }
  ) {
    return this.callTool("bkn_connect_folder", {
      path,
      workspace_id: options?.workspaceId,
      workspace_name: options?.workspaceName,
      include: options?.include,
      ignore: options?.ignore,
      max_file_size_bytes: options?.maxFileSizeBytes,
    });
  }

  async disconnectFolder(path: string) {
    return this.callTool("bkn_disconnect_folder", { path });
  }

  async listFolders() {
    return this.callTool("bkn_list_folders", {});
  }

  async syncFolder(
    path: string,
    options?: { workspaceId?: string; dryRun?: boolean; force?: boolean }
  ) {
    return this.callTool("bkn_sync_folder", {
      path,
      workspace_id: options?.workspaceId,
      dry_run: options?.dryRun,
      force: options?.force,
    });
  }

  async createPage(options: {
    title: string;
    workspaceId?: string;
    html?: string;
    css?: string;
    js?: string;
    prompt?: string;
    templateId?: string;
    icon?: string;
    viewKind?: "page" | "widget";
    pageId?: string;
    upsert?: boolean;
  }) {
    return this.callTool("bkn_create_page", {
      title: options.title,
      workspace_id: options.workspaceId,
      html: options.html,
      css: options.css,
      js: options.js,
      prompt: options.prompt,
      template_id: options.templateId,
      icon: options.icon,
      view_kind: options.viewKind,
      page_id: options.pageId,
      upsert: options.upsert,
    });
  }

  async listPages(options?: {
    workspaceId?: string;
    viewKind?: "all" | "page" | "widget" | "sidebar";
    includeSource?: boolean;
    limit?: number;
  }) {
    return this.callTool("bkn_list_pages", {
      workspace_id: options?.workspaceId,
      view_kind: options?.viewKind,
      include_source: options?.includeSource,
      limit: options?.limit,
    });
  }

  async updatePage(options: {
    pageId?: string;
    title?: string;
    newTitle?: string;
    workspaceId?: string;
    html?: string;
    css?: string;
    js?: string;
    icon?: string;
    edits?: Array<{ target?: "html" | "css" | "js"; find: string; replace: string }>;
    prompt?: string;
  }) {
    return this.callTool("bkn_update_page", {
      page_id: options.pageId,
      title: options.title,
      new_title: options.newTitle,
      workspace_id: options.workspaceId,
      html: options.html,
      css: options.css,
      js: options.js,
      icon: options.icon,
      edits: options.edits,
      prompt: options.prompt,
    });
  }

  async deletePage(options: { pageId?: string; title?: string; workspaceId?: string }) {
    return this.callTool("bkn_delete_page", {
      page_id: options.pageId,
      title: options.title,
      workspace_id: options.workspaceId,
    });
  }

  async getSidebar(options?: { workspaceId?: string; includeSource?: boolean }) {
    return this.callTool("bkn_get_sidebar", {
      workspace_id: options?.workspaceId,
      include_source: options?.includeSource,
    });
  }

  async setSidebar(options: {
    workspaceId?: string;
    title?: string;
    templateId?: string;
    html?: string;
    css?: string;
    js?: string;
    prompt?: string;
    addButtons?: Array<{
      label: string;
      icon?: string;
      nav?: string;
      page?: string;
      mutate?: string;
      variable?: string;
      prompt?: string;
      action?: string;
      badge?: string;
      bind_badge?: string;
      variant?: "default" | "accent" | "primary";
    }>;
    edits?: Array<{ target?: "html" | "css" | "js"; find: string; replace: string }>;
    headerActions?: Array<{
      id: string;
      label: string;
      description?: string;
      icon?: string;
      target: string;
    }>;
    saveAsView?: boolean;
    classicLayout?: Record<string, any>;
    reset?: boolean;
  }) {
    return this.callTool("bkn_set_sidebar", {
      workspace_id: options.workspaceId,
      title: options.title,
      template_id: options.templateId,
      html: options.html,
      css: options.css,
      js: options.js,
      prompt: options.prompt,
      add_buttons: options.addButtons,
      edits: options.edits,
      header_actions: options.headerActions,
      save_as_view: options.saveAsView,
      classic_layout: options.classicLayout,
      reset: options.reset,
    });
  }

  async getWorkspaceRepo(options?: {
    workspaceId?: string;
    path?: string;
    directory?: string;
    includeContent?: boolean;
    includeCompileCheck?: boolean;
    limit?: number;
  }) {
    return this.callTool("bkn_workspace_get_repo", {
      workspace_id: options?.workspaceId,
      path: options?.path,
      directory: options?.directory,
      include_content: options?.includeContent,
      include_compile_check: options?.includeCompileCheck,
      limit: options?.limit,
    });
  }

  async applyWorkspacePatch(options: {
    workspaceId?: string;
    operations?: Array<{
      op: "write" | "patch" | "delete" | "install_package" | "remove_package";
      path?: string;
      content?: string;
      find?: string;
      replace?: string;
      packageId?: string;
    }>;
    instruction?: string;
    label?: string;
    commitMessage?: string;
    dryRun?: boolean;
    rejectOnCompileError?: boolean;
  }) {
    return this.callTool("bkn_workspace_apply_patch", {
      workspace_id: options.workspaceId,
      operations: options.operations,
      instruction: options.instruction,
      label: options.label,
      commit_message: options.commitMessage,
      dry_run: options.dryRun,
      reject_on_compile_error: options.rejectOnCompileError,
    });
  }

  async validateWorkspaceRepo(options?: {
    workspaceId?: string;
    files?: Record<string, string>;
    operations?: Array<{
      op: "write" | "patch" | "delete" | "install_package" | "remove_package";
      path?: string;
      content?: string;
      find?: string;
      replace?: string;
      packageId?: string;
    }>;
  }) {
    return this.callTool("bkn_workspace_validate", {
      workspace_id: options?.workspaceId,
      files: options?.files,
      operations: options?.operations,
    });
  }

  async manageWorkspacePackages(options?: {
    workspaceId?: string;
    action?: "list" | "install" | "remove" | "create_local" | "add_font" | "remove_font";
    packageId?: string;
    fontId?: string;
    content?: string;
    query?: string;
    category?: string;
  }) {
    return this.callTool("bkn_workspace_packages", {
      workspace_id: options?.workspaceId,
      action: options?.action,
      package_id: options?.packageId,
      font_id: options?.fontId,
      content: options?.content,
      query: options?.query,
      category: options?.category,
    });
  }

  async listWorkspaceSnapshots(options?: {
    workspaceId?: string;
    lkgOnly?: boolean;
    includeFiles?: boolean;
    limit?: number;
  }) {
    return this.callTool("bkn_workspace_list_snapshots", {
      workspace_id: options?.workspaceId,
      lkg_only: options?.lkgOnly,
      include_files: options?.includeFiles,
      limit: options?.limit,
    });
  }

  async restoreWorkspaceSnapshot(options: {
    workspaceId?: string;
    snapshotId?: string;
    restoreLkg?: boolean;
    resetToStarter?: boolean;
    workspaceName?: string;
  }) {
    return this.callTool("bkn_workspace_restore_snapshot", {
      workspace_id: options.workspaceId,
      snapshot_id: options.snapshotId,
      restore_lkg: options.restoreLkg,
      reset_to_starter: options.resetToStarter,
      workspace_name: options.workspaceName,
    });
  }
}

