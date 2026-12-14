/**
 * Plain-JS runtime mirror of `src/limits.ts` for the standalone `bin/` scripts
 * (`core.js`, `executors.js`, `local-executors.js`).
 *
 * `src/__tests__/contract.test.ts` asserts this object matches `MCP_LIMITS` from
 * `src/limits.ts` so the two can never drift.
 */

export const MCP_LIMITS = Object.freeze({
  listWorkspaces: Object.freeze({ default: 50, min: 1, max: 200 }),
  queryGraph: Object.freeze({ default: 50, min: 1, max: 200 }),
  queryGraphEdges: Object.freeze({ default: 100, min: 1, max: 500 }),
  queryGraphEdgeUuidBatchSize: 50,
  getRelatedNodes: Object.freeze({ default: 25, min: 1, max: 200 }),
  relatedNodesUuidBatchSize: 100,
  listSignals: Object.freeze({ default: 50, min: 1, max: 200 }),
  verifyWorkspace: Object.freeze({ default: 50, min: 1, max: 200 }),
  verifyWorkspaceScanCeiling: 1000,
  listPages: Object.freeze({ default: 50, min: 1, max: 100 }),
  listPagesWithSource: Object.freeze({ default: 10, min: 1, max: 20 }),
  getWorkspaceContextNodes: Object.freeze({ default: 25, min: 1, max: 200 }),
  listFiles: Object.freeze({ default: 200, min: 1, max: 500 }),
  blastRadiusHops: Object.freeze({ default: 2, min: 1, max: 3 }),
  workspaceRepoFiles: Object.freeze({ default: 80, min: 1, max: 80 }),
  workspaceSnapshots: Object.freeze({ default: 25, min: 1, max: 40 }),
  workspaceSnapshotsWithFiles: Object.freeze({ default: 5, min: 1, max: 10 }),
});

/**
 * Normalize and clamp an untrusted MCP `limit` (or `max_hops`) argument into a
 * safe integer within `[bounds.min, bounds.max]`.
 */
export function clampMcpLimit(rawLimit, bounds) {
  if (rawLimit === undefined || rawLimit === null || rawLimit === "") {
    return bounds.default;
  }
  const parsed = typeof rawLimit === "number" ? rawLimit : Number(rawLimit);
  if (!Number.isFinite(parsed)) {
    return bounds.default;
  }
  const integer = Math.floor(parsed);
  if (integer < bounds.min) return bounds.min;
  if (integer > bounds.max) return bounds.max;
  return integer;
}

export function computeQueryGraphEdgeLimit(nodeLimit) {
  const scaled = Math.max(MCP_LIMITS.queryGraphEdges.default, nodeLimit * 4);
  return Math.min(scaled, MCP_LIMITS.queryGraphEdges.max);
}
