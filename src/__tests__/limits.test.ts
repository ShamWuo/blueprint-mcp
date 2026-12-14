import { describe, expect, it } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MCP_ADVERTISED_TOOLS } from "../contract";
import { MCP_LIMITS, clampMcpLimit, computeQueryGraphEdgeLimit } from "../limits";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - plain ESM JavaScript runtime mirror
import { MCP_LIMITS as BIN_MCP_LIMITS, clampMcpLimit as binClampMcpLimit } from "../../bin/limits.js";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - plain ESM JavaScript executor
import { createLocalStoreExecutors } from "../../bin/local-executors.js";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - plain ESM JavaScript core
import { verifyWorkspace } from "../../bin/core.js";

describe("MCP limits configuration & clamping", () => {
  it("keeps bin/limits.js strictly in sync with src/limits.ts", () => {
    expect(BIN_MCP_LIMITS).toEqual(MCP_LIMITS);
  });

  it("advertises bounded integer schemas on every tool limit and max_hops parameter", () => {
    const toolsWithBoundedParams = MCP_ADVERTISED_TOOLS.filter((tool) => {
      const props = tool.inputSchema?.properties || {};
      return Boolean(props.limit || props.max_hops);
    });

    expect(toolsWithBoundedParams.length).toBeGreaterThanOrEqual(8);

    for (const tool of toolsWithBoundedParams) {
      const props = tool.inputSchema.properties;
      for (const key of ["limit", "max_hops"]) {
        if (!props[key]) continue;
        const schema = props[key];
        expect(schema.type, `${tool.name}.${key}.type`).toBe("integer");
        expect(typeof schema.minimum, `${tool.name}.${key}.minimum`).toBe("number");
        expect(typeof schema.maximum, `${tool.name}.${key}.maximum`).toBe("number");
        expect(typeof schema.default, `${tool.name}.${key}.default`).toBe("number");
        expect(schema.minimum, `${tool.name}.${key} min >= 1`).toBeGreaterThanOrEqual(1);
        expect(schema.default, `${tool.name}.${key} default >= min`).toBeGreaterThanOrEqual(schema.minimum);
        expect(schema.maximum, `${tool.name}.${key} max >= default`).toBeGreaterThanOrEqual(schema.default);
      }
    }
  });

  it("clamps invalid, negative, zero, float, and oversized limits safely", () => {
    const bounds = { default: 50, min: 1, max: 200 };
    for (const clamp of [clampMcpLimit, binClampMcpLimit]) {
      expect(clamp(undefined, bounds)).toBe(50);
      expect(clamp(null, bounds)).toBe(50);
      expect(clamp("", bounds)).toBe(50);
      expect(clamp(Number.NaN, bounds)).toBe(50);
      expect(clamp(Number.POSITIVE_INFINITY, bounds)).toBe(50);
      expect(clamp(Number.NEGATIVE_INFINITY, bounds)).toBe(50);
      expect(clamp("not-a-number", bounds)).toBe(50);
      expect(clamp(0, bounds)).toBe(1);
      expect(clamp(-25, bounds)).toBe(1);
      expect(clamp(3.9, bounds)).toBe(3);
      expect(clamp("20", bounds)).toBe(20);
      expect(clamp(999999, bounds)).toBe(200);
    }
  });

  it("scales queryGraph edge limit proportionally without exceeding ceiling", () => {
    expect(computeQueryGraphEdgeLimit(10)).toBe(MCP_LIMITS.queryGraphEdges.default);
    expect(computeQueryGraphEdgeLimit(50)).toBe(200);
    expect(computeQueryGraphEdgeLimit(200)).toBe(MCP_LIMITS.queryGraphEdges.max);
  });

  it("bounds bkn_list_pages tighter when include_source is true", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "bkn-limits-pages-"));
    try {
      const pagesDir = path.join(tmpDir, ".bkn", "pages");
      await fs.mkdir(pagesDir, { recursive: true });
      for (let i = 0; i < 25; i++) {
        const id = `page-${String(i).padStart(2, "0")}`;
        await fs.writeFile(
          path.join(pagesDir, `${id}.json`),
          JSON.stringify({
            id,
            title: `Page ${i}`,
            view_kind: "page",
            code_html: `<div>Page ${i}</div>`,
            code_css: "",
            code_js: "",
            updated_at: new Date(2026, 0, 1 + i).toISOString(),
          }),
          "utf8"
        );
      }

      const executors = createLocalStoreExecutors(path.join(tmpDir, ".bkn"));

      // Metadata-only listing returns all 25 (default 50, max 100)
      const metaList = await executors.bkn_list_pages(null, {});
      expect(metaList.count).toBe(25);

      // Source listing defaults to 10
      const defaultSourceList = await executors.bkn_list_pages(null, { include_source: true });
      expect(defaultSourceList.count).toBe(MCP_LIMITS.listPagesWithSource.default);

      // Source listing clamps oversized limit (e.g. 100) to 20
      const cappedSourceList = await executors.bkn_list_pages(null, { include_source: true, limit: 100 });
      expect(cappedSourceList.count).toBe(MCP_LIMITS.listPagesWithSource.max);

      // Negative/zero limit clamps to 1
      const minList = await executors.bkn_list_pages(null, { limit: -5 });
      expect(minList.count).toBe(1);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it("scans past non-contract nodes before applying bkn_verify_workspace limit", async () => {
    const rows = [
      ...Array.from({ length: 30 }, (_, i) => ({
        uuid: `plain-${i}`,
        name: `Plain Node ${i}`,
        label: "Concept",
        properties: {},
      })),
      {
        uuid: "rule-1",
        name: "Rule With Contract",
        label: "Rule",
        properties: {
          verification: { type: "assertion", expression: "true" },
        },
      },
    ];

    let capturedLimit: number | null = null;
    const mockSupabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            or: () => ({
              limit: (n: number) => {
                capturedLimit = n;
                return Promise.resolve({ data: rows.slice(0, n), error: null });
              },
            }),
          }),
        }),
      }),
    };

    const result = await verifyWorkspace(mockSupabase, "11111111-1111-4111-8111-111111111111", null, 5);
    expect(capturedLimit).toBe(MCP_LIMITS.verifyWorkspaceScanCeiling);
    expect(result.total_contracts).toBe(1);
  });
});
