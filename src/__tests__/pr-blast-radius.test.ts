import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
// @ts-ignore
import { initLocalWorkspace } from "../../bin/local-init.js";
// @ts-ignore
import { createLocalStoreExecutors } from "../../bin/local-executors.js";
// @ts-ignore
import { analyzePrBlastRadius, formatPrBlastRadiusMarkdown, PR_COMMENT_MARKER } from "../../bin/pr-blast-radius.js";

describe("PR Blast-Radius & Contract Verification Check", () => {
  let repoDir: string;

  beforeEach(async () => {
    repoDir = await fs.mkdtemp(path.join(os.tmpdir(), "bkn-pr-blast-test-"));
    await fs.writeFile(
      path.join(repoDir, "package.json"),
      JSON.stringify({ name: "contract-demo", scripts: { test: "vitest run" } }, null, 2),
      "utf8"
    );
    await fs.mkdir(path.join(repoDir, "src"), { recursive: true });
    await fs.writeFile(
      path.join(repoDir, "src", "contract.ts"),
      "export const TOOL_COUNT = 37;\n",
      "utf8"
    );
    await fs.writeFile(
      path.join(repoDir, "src", "executors.ts"),
      "import { TOOL_COUNT } from './contract';\nexport const count = TOOL_COUNT;\n",
      "utf8"
    );
  });

  afterEach(async () => {
    await fs.rm(repoDir, { recursive: true, force: true });
  });

  it("identifies governing rules, missed downstream files, active vs superseded ADRs, and quarantined proposals", async () => {
    const init = await initLocalWorkspace({ rootDir: repoDir });
    const contractNode = init.nodesCreated.find(
      (n: any) => n.label === "File" && n.title === "src/contract.ts"
    );
    expect(contractNode).toBeDefined();

    const storeDir = path.join(repoDir, ".bkn");
    const executors = createLocalStoreExecutors(storeDir);

    await executors.bkn_create_node(null, {
      name: "Adding an MCP Tool Touches 8 Surfaces",
      label: "Rule",
      description: "Update tools.ts, contract.ts, core.js, executors.js, local-executors.js, messages-handler.ts, tool-contract.json, README.md.",
    });
    await executors.bkn_link_nodes(null, {
      source_name: "Adding an MCP Tool Touches 8 Surfaces",
      target_id: contractNode.key,
      relationship_type: "governs",
    });

    await executors.bkn_create_node(null, {
      name: "Plain-JS Local Executor Mirror",
      label: "Decision",
      description: "Keep bin/executors.js free of @blueprint-nexus/shared runtime imports.",
    });
    await executors.bkn_link_nodes(null, {
      source_name: "Plain-JS Local Executor Mirror",
      target_id: contractNode.key,
      relationship_type: "governs",
    });

    const legacyAdr = await executors.bkn_create_node(null, {
      name: "Legacy Static Tool List (2025)",
      label: "Decision",
      description: "Old hand-maintained tool list superseded by tool-contract.json.",
      metadata: { is_superseded: true },
    });
    await executors.bkn_link_nodes(null, {
      source_id: legacyAdr.node_id,
      target_id: contractNode.key,
      relationship_type: "governs",
    });

    await executors.bkn_create_node(null, {
      name: "Unratified Agent Draft Rule",
      label: "Rule",
      description: "Should remain quarantined until ratified.",
      metadata: { is_provisional: true },
    });
    await executors.bkn_link_nodes(null, {
      source_name: "Unratified Agent Draft Rule",
      target_id: contractNode.key,
      relationship_type: "governs",
    });

    const report = await analyzePrBlastRadius({
      storeDir,
      files: ["src/contract.ts"],
      maxHops: 2,
    });

    expect(report.success).toBe(true);
    expect(report.files_checked).toBe(1);
    expect(report.governing_rules.map((r: any) => r.name)).toContain("Adding an MCP Tool Touches 8 Surfaces");
    expect(report.governing_rules.map((r: any) => r.name)).not.toContain("Unratified Agent Draft Rule");
    expect(report.active_decisions.map((d: any) => d.name)).toContain("Plain-JS Local Executor Mirror");
    expect(report.superseded_decisions.map((d: any) => d.name)).toContain("Legacy Static Tool List (2025)");
    expect(report.potentially_missed_files.map((f: any) => f.name)).toContain("src/executors.ts");
    expect(report.quarantined_provisional_count).toBe(1);

    const md = formatPrBlastRadiusMarkdown(report);
    expect(md).toContain(PR_COMMENT_MARKER);
    expect(md).toContain("Adding an MCP Tool Touches 8 Surfaces");
    expect(md).toContain("`src/executors.ts`");
    expect(md).toContain("Plain-JS Local Executor Mirror");
    expect(md).toContain("Legacy Static Tool List (2025)");
  });
});
