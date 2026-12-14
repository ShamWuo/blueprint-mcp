/**
 * Centralized, typed limit bounds and clamping helper for every MCP tool.
 *
 * Keeps default values, lower/upper bounds, and PostgREST batch ceilings in one
 * place so hosted Next.js handlers, stdio executors, local `.bkn/` executors,
 * and advertised JSON Schemas cannot drift or allow invalid/unbounded limits
 * (negative numbers, floats, NaN, huge queries, or oversized source dumps).
 */

export interface McpLimitBounds {
  readonly default: number;
  readonly min: number;
  readonly max: number;
}

export const MCP_LIMITS = Object.freeze({
  listWorkspaces: Object.freeze<McpLimitBounds>({ default: 50, min: 1, max: 200 }),
  queryGraph: Object.freeze<McpLimitBounds>({ default: 50, min: 1, max: 200 }),
  queryGraphEdges: Object.freeze<McpLimitBounds>({ default: 100, min: 1, max: 500 }),
  /** Keep PostgREST `.or(source_uuid.in.(...),target_uuid.in.(...))` URLs well below 8 KB. */
  queryGraphEdgeUuidBatchSize: 50,
  getRelatedNodes: Object.freeze<McpLimitBounds>({ default: 25, min: 1, max: 200 }),
  /** Keep PostgREST `.in('uuid', ...)` URLs well below 8 KB for high-degree hub nodes. */
  relatedNodesUuidBatchSize: 100,
  listSignals: Object.freeze<McpLimitBounds>({ default: 50, min: 1, max: 200 }),
  verifyWorkspace: Object.freeze<McpLimitBounds>({ default: 50, min: 1, max: 200 }),
  /** Max workspace nodes scanned when locating nodes with executable verification contracts. */
  verifyWorkspaceScanCeiling: 1000,
  listPages: Object.freeze<McpLimitBounds>({ default: 50, min: 1, max: 100 }),
  /** Tighter bounds when `include_source: true` returns full HTML/CSS/JS bundles. */
  listPagesWithSource: Object.freeze<McpLimitBounds>({ default: 10, min: 1, max: 20 }),
  getWorkspaceContextNodes: Object.freeze<McpLimitBounds>({ default: 25, min: 1, max: 200 }),
  listFiles: Object.freeze<McpLimitBounds>({ default: 200, min: 1, max: 500 }),
  blastRadiusHops: Object.freeze<McpLimitBounds>({ default: 2, min: 1, max: 3 }),
  workspaceRepoFiles: Object.freeze<McpLimitBounds>({ default: 80, min: 1, max: 80 }),
  workspaceSnapshots: Object.freeze<McpLimitBounds>({ default: 25, min: 1, max: 40 }),
  workspaceSnapshotsWithFiles: Object.freeze<McpLimitBounds>({ default: 5, min: 1, max: 10 }),
});

/**
 * Normalize and clamp an untrusted MCP `limit` (or `max_hops`) argument into a
 * safe integer within `[bounds.min, bounds.max]`.
 *
 * - Missing / empty / non-numeric / non-finite inputs fall back to `bounds.default`.
 * - Floats are truncated with `Math.floor`.
 * - Values below `bounds.min` (including `0` and negatives) clamp to `bounds.min`.
 * - Values above `bounds.max` clamp to `bounds.max`.
 */
export function clampMcpLimit(rawLimit: unknown, bounds: McpLimitBounds): number {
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

/**
 * Compute the edge fetch ceiling proportional to the requested node limit,
 * bounded by `MCP_LIMITS.queryGraphEdges`.
 */
export function computeQueryGraphEdgeLimit(nodeLimit: number): number {
  const scaled = Math.max(MCP_LIMITS.queryGraphEdges.default, nodeLimit * 4);
  return Math.min(scaled, MCP_LIMITS.queryGraphEdges.max);
}
