#!/usr/bin/env node
/**
 * pr-blast-radius — GitHub PR Blast-Radius & Contract Verification Check.
 *
 * Traces 1-to-2 hop governing Rules, active/superseded Decisions, and impacted
 * downstream surfaces for every changed file in a pull request against the
 * local `.bkn/` contract graph (zero API key required).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createLocalStoreExecutors } from "./local-executors.js";

export const PR_COMMENT_MARKER = "<!-- blueprint-nexus:pr-blast-radius -->";

function normalizeRelPath(p) {
  return String(p || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");
}

export function getChangedFilesFromGit(baseRef = "origin/main", cwd = process.cwd()) {
  try {
    const out = execFileSync("git", ["diff", "--name-only", `${baseRef}...HEAD`], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out
      .split(/\r?\n/)
      .map(normalizeRelPath)
      .filter(Boolean);
  } catch {
    const out = execFileSync("git", ["diff", "--name-only", "HEAD~1..HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out
      .split(/\r?\n/)
      .map(normalizeRelPath)
      .filter(Boolean);
  }
}

export async function analyzePrBlastRadius({
  storeDir,
  files = [],
  maxHops = 2,
  includeProvisional = false,
}) {
  const startedAt = Date.now();
  const changedFiles = [...new Set(files.map(normalizeRelPath).filter(Boolean))];
  const changedSet = new Set(changedFiles.map((f) => f.toLowerCase()));

  const executors = createLocalStoreExecutors(storeDir);

  const rulesById = new Map();
  const activeDecisionsById = new Map();
  const supersededDecisionsById = new Map();
  const impactedById = new Map();
  const fileReports = [];
  let quarantinedProvisionalCount = 0;

  for (const file of changedFiles) {
    const res = await executors.bkn_check_blast_radius(null, {
      target: file,
      max_hops: maxHops,
      include_provisional: includeProvisional,
    });

    quarantinedProvisionalCount += Number(res.quarantined_provisional_count || 0);

    for (const r of res.governing_rules || []) {
      const key = r.uuid || r.id || r.name;
      if (!rulesById.has(key)) rulesById.set(key, { ...r, triggered_by: [file] });
      else rulesById.get(key).triggered_by.push(file);
    }
    for (const d of res.active_decisions || []) {
      const key = d.uuid || d.id || d.name;
      if (!activeDecisionsById.has(key)) activeDecisionsById.set(key, { ...d, triggered_by: [file] });
      else activeDecisionsById.get(key).triggered_by.push(file);
    }
    for (const sd of res.superseded_decisions || []) {
      const key = sd.uuid || sd.id || sd.name;
      if (!supersededDecisionsById.has(key)) supersededDecisionsById.set(key, { ...sd, triggered_by: [file] });
      else supersededDecisionsById.get(key).triggered_by.push(file);
    }
    for (const imp of res.impacted_nodes || []) {
      const key = imp.uuid || imp.id || imp.name;
      if (!impactedById.has(key)) impactedById.set(key, { ...imp, triggered_by: [file] });
      else impactedById.get(key).triggered_by.push(file);
    }

    if ((res.matched_nodes || []).length > 0) {
      fileReports.push({
        file,
        matched_count: (res.matched_nodes || []).length,
        impacted_count: (res.impacted_nodes || []).length,
        rules_count: (res.governing_rules || []).length,
        decisions_count: (res.active_decisions || []).length,
        duration_ms: res.duration_ms,
      });
    }
  }

  const impactedNodes = [...impactedById.values()];
  const potentiallyMissedFiles = impactedNodes.filter((n) => {
    if (String(n.label || "") !== "File") return false;
    const candidate = normalizeRelPath(n.properties?.source_path || n.name || "").toLowerCase();
    return candidate && !changedSet.has(candidate);
  });

  return {
    success: true,
    files_checked: changedFiles.length,
    matched_files: fileReports.length,
    governing_rules: [...rulesById.values()],
    active_decisions: [...activeDecisionsById.values()],
    superseded_decisions: [...supersededDecisionsById.values()],
    impacted_nodes: impactedNodes,
    potentially_missed_files: potentiallyMissedFiles,
    quarantined_provisional_count: quarantinedProvisionalCount,
    file_reports: fileReports,
    duration_ms: Date.now() - startedAt,
  };
}

export function formatPrBlastRadiusMarkdown(report) {
  const lines = [
    PR_COMMENT_MARKER,
    "## Blueprint Nexus — Architectural Blast-Radius Check",
    "",
    `| Metric | Value |`,
    `| :--- | :--- |`,
    `| Changed files scanned | ${report.files_checked} (${report.matched_files} tracked in \`.bkn/\`) |`,
    `| Governing Rules triggered | ${report.governing_rules.length} |`,
    `| Active ADRs (Decisions) | ${report.active_decisions.length} |`,
    `| Potentially unverified downstream files | ${report.potentially_missed_files.length} |`,
    `| Quarantined provisional proposals | ${report.quarantined_provisional_count} (excluded until ratified) |`,
    `| Trace duration | ${report.duration_ms} ms |`,
    "",
  ];

  if (report.governing_rules.length > 0) {
    lines.push("### Governing Contract Rules (Verify Before Merge)");
    for (const rule of report.governing_rules) {
      const desc = rule.description ? ` — ${String(rule.description).replace(/\s+/g, " ").slice(0, 160)}` : "";
      lines.push(`- [ ] **${rule.name}** *(via \`${rule.triggered_by.slice(0, 3).join("`, `")}\`)*${desc}`);
    }
    lines.push("");
  }

  if (report.potentially_missed_files.length > 0) {
    lines.push("### Downstream Files in Blast Radius (Not Modified in This PR)");
    for (const fileNode of report.potentially_missed_files.slice(0, 15)) {
      lines.push(
        `- \`${fileNode.name}\` *(hop ${fileNode.hop ?? 1}, connected to \`${fileNode.triggered_by[0]}\`)*`
      );
    }
    lines.push("");
  }

  if (report.active_decisions.length > 0) {
    lines.push("### Active ADRs to Preserve");
    for (const adr of report.active_decisions.slice(0, 10)) {
      const desc = adr.description ? ` — ${String(adr.description).replace(/\s+/g, " ").slice(0, 140)}` : "";
      lines.push(`- **${adr.name}**${desc}`);
    }
    lines.push("");
  }

  if (report.superseded_decisions.length > 0) {
    lines.push(
      `> **Archaeology Note:** ${report.superseded_decisions.length} superseded ADR(s) sit in this blast radius (${report.superseded_decisions.map((d) => `\`${d.name}\``).join(", ")}). They are discounted and should **not** be enforced as active rules.`
    );
    lines.push("");
  }

  lines.push(
    "<sub>Generated offline from <code>.bkn/</code> via <code>@blueprint-nexus/mcp-server</code> · <a href=\"https://www.bluesc.org\">Blueprint Nexus</a></sub>"
  );

  return lines.join("\n") + "\n";
}

function parseCliArgs(argv) {
  const args = { maxHops: 2, format: "markdown", strict: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--path" || a === "--store") args.storeDir = argv[++i];
    else if (a === "--base") args.base = argv[++i];
    else if (a === "--files") args.files = argv[++i];
    else if (a === "--max-hops") args.maxHops = Number(argv[++i]) || 2;
    else if (a === "--format") args.format = argv[++i];
    else if (a === "--output" || a === "-o") args.output = argv[++i];
    else if (a === "--strict") args.strict = true;
  }
  return args;
}

async function main() {
  const args = parseCliArgs(process.argv);
  const storeDir = path.resolve(args.storeDir || path.join(process.cwd(), ".bkn"));
  if (!fs.existsSync(path.join(storeDir, "graph.yaml"))) {
    console.error(`[pr-blast-radius] No .bkn/graph.yaml found at ${storeDir}. Run 'npx @blueprint-nexus/mcp-server init' first.`);
    process.exit(0);
  }

  const files = args.files
    ? args.files.split(",").map(normalizeRelPath).filter(Boolean)
    : getChangedFilesFromGit(args.base || "origin/main", process.cwd());

  const report = await analyzePrBlastRadius({
    storeDir,
    files,
    maxHops: args.maxHops,
  });

  const outputText =
    args.format === "json"
      ? JSON.stringify(report, null, 2) + "\n"
      : formatPrBlastRadiusMarkdown(report);

  if (args.output) {
    await fsp.writeFile(path.resolve(args.output), outputText, "utf8");
  } else {
    process.stdout.write(outputText);
  }

  if (args.strict && report.potentially_missed_files.length > 0) {
    process.exit(2);
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  main().catch((err) => {
    console.error("[pr-blast-radius] error:", err);
    process.exit(1);
  });
}
