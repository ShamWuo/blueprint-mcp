import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
// @ts-ignore
import { createLocalStoreExecutors } from "../../bin/local-executors.js";
// @ts-ignore
import { LocalBKNStore } from "../../bin/local-store.generated.js";
import { missingResultKeys } from "../contract";

describe("MCP Local-First File Store Executors", () => {
  let tmpDir: string;
  let bknDir: string;
  let executors: any;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "bkn-mcp-test-"));
    bknDir = path.join(tmpDir, ".bkn");
    executors = createLocalStoreExecutors(bknDir);
  });

  afterEach(async () => {
    try {
      await fs.rm(tmpDir, { recursive: true, force: true });
    } catch {}
  });

  it("lists local workspace and creates new nodes", async () => {
    const wsList = await executors.bkn_list_workspaces();
    expect(wsList).toHaveLength(1);
    expect(wsList[0].mode).toBe("local_filesystem");

    const created = await executors.bkn_create_node(null, {
      name: "Authentication Engine",
      label: "Decision",
      description: "JWT and SSR session verification logic.",
      metadata: { priority: "high" },
    });

    expect(created.success).toBe(true);
    expect(created.name).toBe("Authentication Engine");

    // Check the node file is the portable YAML the CLI also writes
    const nodeFile = path.join(bknDir, "nodes", "authentication-engine.yaml");
    const content = await fs.readFile(nodeFile, "utf8");
    expect(content).toContain("key: authentication-engine");
    expect(content).toContain("label: Decision");
    expect(content).toContain("JWT and SSR session verification logic.");
    expect(await fs.readFile(path.join(bknDir, "graph.yaml"), "utf8")).toContain("bkn_version: 1");
  });

  it("links nodes and queries the local graph", async () => {
    await executors.bkn_create_node(null, {
      name: "API Gateway",
      label: "Architecture",
      description: "Routes incoming requests to microservices.",
    });

    await executors.bkn_create_node(null, {
      name: "Billing Pipeline",
      label: "Workflow",
      description: "Stripe webhook and subscription reconciler.",
    });

    const link = await executors.bkn_link_nodes(null, {
      source_name: "api-gateway",
      target_name: "billing-pipeline",
      relationship_type: "depends_on",
      description: "Routes payment webhooks",
    });

    expect(link.success).toBe(true);
    expect(link.type).toBe("depends_on");

    // Query graph
    const queryRes = await executors.bkn_query_graph(null, {
      query: "billing",
    });

    expect(queryRes.nodes).toHaveLength(1);
    expect(queryRes.nodes[0].name).toBe("Billing Pipeline");
    expect(queryRes.relationships).toHaveLength(1);
  });

  it("writes, reads, and edits files in the project", async () => {
    const testFilePath = path.join(tmpDir, "config.ts");
    await executors.bkn_write_file(null, {
      path: testFilePath,
      content: "export const API_VERSION = 'v1';",
    });

    const read = await executors.bkn_read_file(null, { path: testFilePath });
    expect(read.content).toBe("export const API_VERSION = 'v1';");

    await executors.bkn_edit_file(null, {
      path: testFilePath,
      old_str: "'v1'",
      new_str: "'v2'",
    });

    const updated = await executors.bkn_read_file(null, { path: testFilePath });
    expect(updated.content).toBe("export const API_VERSION = 'v2';");
  });

  it("supports bkn_get_related_nodes and bkn_agent_boost in local mode with canonical result keys", async () => {
    const { missingResultKeys } = await import("../contract");
    const { logDecision } = await import("../../bin/core.js");

    await executors.bkn_create_node(null, {
      name: "Opaque Surface Rule",
      label: "Rule",
      description: "Never use transparent icon backgrounds.",
      verification: "npm run lint",
    });

    await executors.bkn_create_node(null, {
      name: "Sidebar Component",
      label: "Concept",
      description: "Primary workspace navigation rail.",
    });

    await executors.bkn_link_nodes(null, {
      source_name: "Opaque Surface Rule",
      target_name: "Sidebar Component",
      relationship_type: "governs",
    });

    const related = await executors.bkn_get_related_nodes(null, {
      node: "Opaque Surface Rule",
    });
    expect(missingResultKeys("bkn_get_related_nodes", related)).toEqual([]);
    expect(related.count).toBe(1);
    expect(related.related[0].name).toBe("Sidebar Component");

    const boost = await executors.bkn_agent_boost(null, {
      task: "Refactor Sidebar",
    });
    expect(missingResultKeys("bkn_agent_boost", boost)).toEqual([]);
    expect(boost.prompt_injection_markdown).toContain("Opaque Surface Rule");

    // Verify logDecision mirrors Decision node to .bkn when graph.yaml exists
    const logged = await logDecision(
      "Use Portable YAML for Local Memory",
      "Ensures zero-latency git-tracked agent recall",
      "Antigravity",
      { rootDir: tmpDir }
    );
    expect(logged.bknNodeKey).toBe("use-portable-yaml-for-local-memory");
    const mirrored = await executors.bkn_query_graph(null, {
      query: "Portable YAML",
    });
    expect(missingResultKeys("bkn_query_graph", mirrored)).toEqual([]);
    expect(mirrored.nodes.some((n: any) => n.name === "Use Portable YAML for Local Memory")).toBe(true);
  });

  it("creates, lists, updates, and deletes workspace pages and customizes/resets sidebars in local .bkn mode", async () => {
    const { missingResultKeys } = await import("../contract");

    const created = await executors.bkn_create_page(null, {
      title: "Daily Habits",
      html: '<main class="ws-view"><span data-bkn-bind="var:pushups.value">0</span><button data-nexus-mutate="increment:pushups:10">+10</button></main>',
      css: ".ws-view { padding: 16px; }",
      icon: "activity",
    });
    expect(missingResultKeys("bkn_create_page", created)).toEqual([]);
    expect(created.manifest.variables).toContain("pushups");
    expect(created.manifest.mutationTargets).toContain("pushups");

    const listed = await executors.bkn_list_pages(null, { include_source: true });
    expect(missingResultKeys("bkn_list_pages", listed)).toEqual([]);
    expect(listed.count).toBe(1);
    expect(listed.pages[0].page_id).toBe(created.page_id);
    expect(listed.pages[0].html).toContain("var:pushups:increment:10");

    const updated = await executors.bkn_update_page(null, {
      page_id: created.page_id,
      new_title: "Daily Strength",
      edits: [{ target: "html", find: "+10", replace: "+20" }],
    });
    expect(missingResultKeys("bkn_update_page", updated)).toEqual([]);
    expect(updated.title).toBe("Daily Strength");

    const afterUpdate = await executors.bkn_list_pages(null, { include_source: true });
    expect(afterUpdate.pages[0].html).toContain("+20");

    const initialSidebar = await executors.bkn_get_sidebar(null, {});
    expect(missingResultKeys("bkn_get_sidebar", initialSidebar)).toEqual([]);
    expect(initialSidebar.is_custom).toBe(false);

    const customizedSidebar = await executors.bkn_set_sidebar(null, {
      title: "Training Rail",
      add_buttons: [
        { label: "Daily Strength", page: created.page_id },
        { label: "Log Pushups", variable: "pushups", bind_badge: "pushups" },
      ],
      save_as_view: true,
    });
    expect(missingResultKeys("bkn_set_sidebar", customizedSidebar)).toEqual([]);
    expect(customizedSidebar.is_custom).toBe(true);
    expect(customizedSidebar.view_id).toBeTruthy();
    expect(customizedSidebar.sidebar.html).toContain(`page:${created.page_id}`);
    expect(customizedSidebar.sidebar.html).toContain("var:pushups:increment:1");

    const readSidebar = await executors.bkn_get_sidebar(null, {});
    expect(readSidebar.is_custom).toBe(true);
    expect(readSidebar.sidebar.title).toBe("Training Rail");

    const resetSidebar = await executors.bkn_set_sidebar(null, { reset: true });
    expect(missingResultKeys("bkn_set_sidebar", resetSidebar)).toEqual([]);
    expect(resetSidebar.is_custom).toBe(false);

    await expect(
      executors.bkn_create_page(null, {
        title: "Blocked Page",
        html: "<script>alert(1)</script>",
      })
    ).rejects.toThrow(/guardrail/i);

    const deleted = await executors.bkn_delete_page(null, { page_id: created.page_id });
    expect(missingResultKeys("bkn_delete_page", deleted)).toEqual([]);
    const remaining = await executors.bkn_list_pages(null, { view_kind: "page" });
    expect(remaining.count).toBe(0);
  });

  it("preserves node uuid in local bkn_check_blast_radius and enforces guardrails in bkn_preview_page", async () => {
    await executors.bkn_create_node(null, {
      name: "Auth Token Guard",
      label: "Rule",
      description: "Require scoped API keys.",
    });

    const blast = await executors.bkn_check_blast_radius(null, { target: "Auth Token Guard" });
    expect(blast.matched_nodes).toHaveLength(1);
    expect(blast.matched_nodes[0].uuid).toBe("auth-token-guard");
    expect(blast.governing_rules[0].uuid).toBe("auth-token-guard");

    const { LOCAL_ADVERTISED_EXECUTORS } = await import("../../bin/executors.js");
    const preview = await LOCAL_ADVERTISED_EXECUTORS.bkn_preview_page(null, {
      title: "Bad Preview",
      html: "<script>alert(1)</script>",
    });
    expect(preview.success).toBe(false);
    expect(preview.guardrail_error).toBeTruthy();

    const { createWorkspacePage } = await import("../../bin/core.js");
    const eqCalls: Array<[string, string]> = [];
    const fakeSupabase: any = {
      from() {
        const chain: any = {
          update() { return chain; },
          select() { return chain; },
          eq(col: string, val: string) {
            eqCalls.push([col, val]);
            return chain;
          },
          limit() { return chain; },
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return chain;
      },
    };

    await expect(
      createWorkspacePage(fakeSupabase, "11111111-1111-4111-8111-111111111111", {
        title: "Cross Tenant",
        page_id: "22222222-2222-4222-8222-222222222222",
      })
    ).rejects.toThrow(/not found in workspace/i);
    expect(eqCalls).toContainEqual(["blueprint_id", "11111111-1111-4111-8111-111111111111"]);
  });

  it("supports full local Workspace OS repo CRUD, packages, validation, snapshots, and workspace-os/* file bridge", async () => {
    const repo = await executors.bkn_workspace_get_repo(null, { include_compile_check: true });
    expect(missingResultKeys("bkn_workspace_get_repo", repo)).toEqual([]);
    expect(repo.seeded).toBe(true);
    expect(repo.compiled_ok).toBe(true);
    expect(repo.entry).toBe("bpw/shell/Workspace.tsx");

    // Scaffold a local @workspace/streaks package & install a curated package + font
    const createdPkg = await executors.bkn_workspace_packages(null, {
      action: "create_local",
      package_id: "streaks",
    });
    expect(missingResultKeys("bkn_workspace_packages", createdPkg)).toEqual([]);
    expect(createdPkg.local_packages.some((p: any) => p.alias === "@workspace/streaks")).toBe(true);

    const installed = await executors.bkn_workspace_packages(null, {
      action: "install",
      package_id: "chart.js",
    });
    expect(installed.installed_packages.some((p: any) => p.id === "chart.js")).toBe(true);

    const withFont = await executors.bkn_workspace_packages(null, {
      action: "add_font",
      font_id: "space-grotesk",
    });
    expect(withFont.installed_fonts.some((f: any) => f.id === "space-grotesk")).toBe(true);

    // Reject unsafe code with fetch()/eval() by default
    const rejected = await executors.bkn_workspace_apply_patch(null, {
      operations: [
        {
          op: "write",
          path: "bpw/surfaces/Unsafe.tsx",
          content: 'export function Bad() { fetch("https://evil.example"); return null; }\n',
        },
      ],
    });
    expect(missingResultKeys("bkn_workspace_apply_patch", rejected)).toEqual([]);
    expect(rejected.persisted).toBe(false);
    expect(rejected.compiled_ok).toBe(false);
    expect(rejected.diagnostics.some((d: any) => d.code === "FORBIDDEN_NETWORK_FETCH")).toBe(true);

    // Apply valid multi-file patch
    const patched = await executors.bkn_workspace_apply_patch(null, {
      operations: [
        {
          op: "write",
          path: "bpw/surfaces/StreakTag.tsx",
          content:
            'import React from "react";\nimport { streaksSummary } from "@workspace/streaks";\nexport function StreakTag() { return <span>{streaksSummary("Pushups", 7)}</span>; }\n',
        },
      ],
      label: "Added StreakTag",
    });
    expect(patched.persisted).toBe(true);
    expect(patched.compiled_ok).toBe(true);
    expect(patched.touched_paths).toContain("bpw/surfaces/StreakTag.tsx");

    // Verify workspace-os/* file bridge parity in local mode
    const listedBridge = await executors.bkn_list_files(null, { directory: "workspace-os/bpw/" });
    expect(listedBridge.files.some((f: any) => f.path === "workspace-os/bpw/surfaces/StreakTag.tsx")).toBe(true);
    const readBridge = await executors.bkn_read_file(null, { path: "workspace-os/bpw/surfaces/StreakTag.tsx" });
    expect(readBridge.content).toContain("streaksSummary");

    // Validate & list snapshots & restore LKG
    const validation = await executors.bkn_workspace_validate(null, {});
    expect(missingResultKeys("bkn_workspace_validate", validation)).toEqual([]);
    expect(validation.compiled_ok).toBe(true);

    const snaps = await executors.bkn_workspace_list_snapshots(null, {});
    expect(missingResultKeys("bkn_workspace_list_snapshots", snaps)).toEqual([]);
    expect(snaps.count).toBeGreaterThanOrEqual(4);
    expect(snaps.lkg_snapshot_id).toBeTruthy();

    const restored = await executors.bkn_workspace_restore_snapshot(null, { restore_lkg: true });
    expect(missingResultKeys("bkn_workspace_restore_snapshot", restored)).toEqual([]);
    expect(restored.compiled_ok).toBe(true);

    const reset = await executors.bkn_workspace_restore_snapshot(null, { reset_to_starter: true });
    expect(reset.compiled_ok).toBe(true);
    expect(reset.removed_count).toBeGreaterThanOrEqual(1);
  });
});
