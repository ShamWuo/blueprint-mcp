import { MCP_LIMITS } from "./limits";

export interface MCPToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface MCPToolDefinition {
  name: string;
  description: string;
  annotations: MCPToolAnnotations;
  inputSchema: {
    type: "object";
    properties: Record<string, any>;
    required?: string[];
  };
}

export const MCP_TOOLS: MCPToolDefinition[] = [
  {
    name: "bkn_list_workspaces",
    description: "List all available workspaces in Blueprint Nexus with their node counts, descriptions, and modification timestamps.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.listWorkspaces.min,
          maximum: MCP_LIMITS.listWorkspaces.max,
          default: MCP_LIMITS.listWorkspaces.default,
          description: `Maximum number of workspaces to return (default: ${MCP_LIMITS.listWorkspaces.default}, max: ${MCP_LIMITS.listWorkspaces.max}).`
        }
      }
    }
  },
  {
    name: "bkn_create_workspace",
    description: "Create a new project workspace in Blueprint Nexus with automatic registration of ownership, workspace settings, documentation, and initial Knowledge Graph (BKN) nodes.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Name or title of the workspace (required)."
        },
        description: {
          type: "string",
          description: "Charter, vision, or architectural summary of the workspace."
        },
        problem_statement: {
          type: "string",
          description: "Core problem or market opportunity addressed by this workspace."
        },
        target_audience: {
          type: "string",
          description: "Target user personas, market segment, or customer profiles."
        },
        technologies: {
          type: "array",
          items: { type: "string" },
          description: "Tech stack, frameworks, or tools used in this workspace."
        },
        scope: {
          type: "string",
          enum: ["small", "medium", "large"],
          description: "Estimated scope or scale (default: 'medium')."
        },
        key_features: {
          type: "array",
          items: { type: "string" },
          description: "Key product capabilities or deliverables."
        },
        work_mode: {
          type: "string",
          enum: ["solo", "team", "swarm"],
          description: "Workspace collaboration mode (default: 'solo')."
        },
        created_by: {
          type: "string",
          description: "Optional UUID of the user who owns this workspace. Defaults to API key owner or admin."
        },
        template_id: {
          type: "string",
          enum: [
            "autonomous-app-builder",
            "deep-research-synthesis",
            "founder-gtm-product-os",
            "personal-productivity-os",
            "proactive-daily-briefing",
            "normative-halo-rule-compiler",
            "verification-receipts-gate",
            "adversarial-scar-tissue-red-team",
            "outcome-weighted-salience",
            "mutation-tested-prose-contracts"
          ],
          description: "Optional starter Knowledge Graph Template ID to pre-seed architecture specs, rules, directed edges, and Cloud Sandbox verification routines."
        },
        initial_nodes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              label: { type: "string" },
              description: { type: "string" },
              metadata: { type: "object" }
            },
            required: ["name", "label"]
          },
          description: "Optional array of initial Knowledge Graph nodes to seed into the workspace BKN."
        }
      },
      required: ["name"]
    }
  },
  {
    name: "bkn_query_graph",
    description: "Search and retrieve nodes and edges from the workspace Knowledge Graph (BKN). Returns nodes, properties, and typed relationships.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description:
            "Workspace (blueprint) id to search. Defaults to BLUEPRINT_WORKSPACE_ID, then the .bkn/config.json binding, then the workspace bound to the API key; when several workspaces are visible the call fails with their names instead of guessing."
        },
        query: {
          type: "string",
          description: "Optional text query to match node names, descriptions, or properties."
        },
        label: {
          type: "string",
          description: "Optional category filter: 'Rule', 'Decision', 'Insight', 'Concept' (or execution types 'Goal', 'Task', 'Resource', 'Signal')."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.queryGraph.min,
          maximum: MCP_LIMITS.queryGraph.max,
          default: MCP_LIMITS.queryGraph.default,
          description: `Max number of nodes to return (default: ${MCP_LIMITS.queryGraph.default}, max: ${MCP_LIMITS.queryGraph.max}).`
        },
        verbose: {
          type: "boolean",
          description: "When false (default), returns compact token-efficient node summaries and edges. Set true for full raw properties and metadata."
        }
      }
    }
  },
  {
    name: "bkn_apply_patch",
    description: "Create or update multiple BKN nodes (Variables, Logic gates, Rules with verification contracts, Tasks, Goals, Concepts) and wire typed/reactive edges between them in a single call.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        },
        nodes: {
          type: "array",
          description: "Nodes to create or update before linking edges.",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              label: { type: "string" },
              description: { type: "string" },
              metadata: { type: "object" },
              node_class: {
                type: "string",
                enum: ["file", "variable", "document", "signal", "workflow", "entity"]
              },
              verification: {}
            },
            required: ["name", "label"]
          }
        },
        edges: {
          type: "array",
          description: "Directed typed/reactive edges to link between nodes in this patch or existing workspace nodes.",
          items: {
            type: "object",
            properties: {
              source_name: { type: "string" },
              target_name: { type: "string" },
              relationship_type: { type: "string" },
              description: { type: "string" },
              properties: { type: "object" }
            },
            required: ["source_name", "target_name", "relationship_type"]
          }
        }
      }
    }
  },
  {
    name: "bkn_ingest_content",
    description: "Universal Graph Ingestion engine. Analyzes raw unstructured text, application logs, specs, or code snippets, extracts entities and relationships, and automatically upserts them into the workspace Knowledge Graph.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "The raw text, markdown document, code, or unstructured string to ingest into the Knowledge Graph."
        },
        source_name: {
          type: "string",
          description: "Name or identifier of the source (e.g., 'mobile-app-logs', 'linear-webhook', 'user-doc.md')."
        },
        source_type: {
          type: "string",
          description: "Category of the source (default: 'mcp_external_app')."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        }
      },
      required: ["content"]
    }
  },
  {
    name: "bkn_create_node",
    description: "Explicitly create or update a single Knowledge Node in the workspace Knowledge Graph, optionally attaching an executable verification contract.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        },
        name: {
          type: "string",
          description: "Name or title of the node (e.g., 'Auth Token Expiration Exception')."
        },
        label: {
          type: "string",
          description: "Taxonomy label for the node: 'Rule', 'Decision', 'Insight', 'Concept' (or execution types 'Goal', 'Task', 'Resource', 'Signal')."
        },
        node_class: {
          type: "string",
          enum: ["file", "variable", "document", "signal", "workflow", "entity"],
          description: "Optional operational class governing node behavior (e.g. 'file' for code files, 'variable' for counters/state, 'document' for rich text, 'entity' for passive concepts)."
        },
        description: {
          type: "string",
          description: "Detailed description or context for this node."
        },
        verification: {
          description: "Optional polymorphic executable verification contract (command string, array of specs, or object with type: 'command' | 'eval' | 'file_pattern' | 'http' | 'composite') run by bkn_verify_node and bkn_verify_workspace."
        },
        metadata: {
          type: "object",
          description: "Optional key-value JSON object containing custom properties, external IDs, or telemetry."
        }
      },
      required: ["name", "label", "description"]
    }
  },
  {
    name: "bkn_link_nodes",
    description: "Create a directed, typed edge between two existing nodes in the workspace Knowledge Graph.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        },
        source_name: {
          type: "string",
          description: "Name of the source node."
        },
        target_name: {
          type: "string",
          description: "Name of the target node."
        },
        relationship_type: {
          type: "string",
          description: "Type of relationship: 'governs', 'decided_by', 'supports', 'conflicts_with', 'implements', 'supersedes', 'aligns', 'requires', 'blocks', 'triggers', 'when_true', 'when_false', 'references'."
        },
        description: {
          type: "string",
          description: "Rationale or explanation of why these nodes are linked."
        },
        properties: {
          type: "object",
          description: "Optional structured edge metadata for reactive triggers (e.g. { condition, action, target_status, target_mutation, logic_branch })."
        }
      },
      required: ["source_name", "target_name", "relationship_type"]
    }
  },
  {
    name: "bkn_get_workspace_context",
    description: "Fetch comprehensive context about the workspace, including executive summary, tech spec, open user stories, tasks, and key Knowledge Graph nodes.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        include_docs: {
          type: "boolean",
          description: "Whether to include full technical spec and executive summary (default: true)."
        },
        include_tasks: {
          type: "boolean",
          description: "Whether to include task epics and milestones (default: true)."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        }
      }
    }
  },
  {
    name: "bkn_push_telemetry",
    description: "Stream runtime telemetry, errors, or application events from an external app directly into the workspace's activity and audit log.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        event_name: {
          type: "string",
          description: "Short event identifier (e.g. 'payment_gateway_timeout', 'user_signup_failed')."
        },
        severity: {
          type: "string",
          description: "Severity level: 'info', 'warning', 'error', 'critical'."
        },
        payload: {
          type: "object",
          description: "JSON payload containing diagnostic data, stack trace, or state variables."
        }
      },
      required: ["event_name", "payload"]
    }
  },
  {
    name: "bkn_mutate_variable",
    description: "Mutate a Variable Node (e.g. increment daily push-ups counter, toggle smart light switch, or reset state) in the workspace Knowledge Graph. Automatically evaluates and fires connected reactive edge triggers.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        node_identifier: {
          type: "string",
          description: "UUID or exact name of the Variable Node to mutate."
        },
        operation: {
          type: "string",
          enum: ["increment", "decrement", "set", "toggle", "reset"],
          description: "Mutation operation to perform."
        },
        amount: {
          type: "number",
          description: "Optional numeric step for increment/decrement (default: 1)."
        },
        value: {
          description: "New value when using the 'set' operation."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["node_identifier", "operation"]
    }
  },
  {
    name: "bkn_delete_node",
    description: "Delete or archive a node in the workspace Knowledge Graph (BKN) and sever all connected relationships.",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        node_identifier: {
          type: "string",
          description: "UUID or exact name of the node to delete."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["node_identifier"]
    }
  },
  {
    name: "bkn_unlink_nodes",
    description: "Delete a directed relationship (edge) between two nodes in the workspace Knowledge Graph.",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        source_name: {
          type: "string",
          description: "Name or UUID of the source node."
        },
        target_name: {
          type: "string",
          description: "Name or UUID of the target node."
        },
        relationship_type: {
          type: "string",
          description: "Optional relationship type."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["source_name", "target_name"]
    }
  },
  {
    name: "bkn_get_subgraph",
    description: "Retrieve nodes scoped to a parent_uuid (or root if omitted) for fractal subgraph exploration.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        parent_uuid: {
          type: "string",
          description: "Optional parent node UUID. Omit or pass null to fetch top-level root nodes."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      }
    }
  },
  {
    name: "bkn_get_related_nodes",
    description: "List the nodes directly connected to one anchor node, with the relationship type and direction. Walks the graph outward from an entity so an agent can read its neighbourhood without pulling the whole workspace.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        node: {
          type: "string",
          description: "Anchor node: its exact name or uuid."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.getRelatedNodes.min,
          maximum: MCP_LIMITS.getRelatedNodes.max,
          default: MCP_LIMITS.getRelatedNodes.default,
          description: `Max related nodes to return (default: ${MCP_LIMITS.getRelatedNodes.default}, max: ${MCP_LIMITS.getRelatedNodes.max}).`
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID (defaults to bound .bkn/config.json or active workspace)."
        }
      },
      required: ["node"]
    }
  },
  {
    name: "agent_traverse_node",
    description: "Move an autonomous agent along a connected edge to a neighboring node, updating its topological location and streaming its traversal trail.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        target_node_uuid: {
          type: "string",
          description: "UUID of the destination node."
        },
        reason: {
          type: "string",
          description: "Reason or operational intent for traversing to this node."
        },
        agent_id: {
          type: "string",
          description: "Optional agent ID."
        }
      },
      required: ["target_node_uuid"]
    }
  },
  {
    name: "bkn_emit_signal",
    description: "Emit an active graph signal onto a target node or the workspace, broadcasting across the graph and alerting resident agents.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Title of the signal (e.g. 'Auth Rate Limit Exceeded' or 'MRR Milestone Achieved')."
        },
        target_node_uuid: {
          type: "string",
          description: "Optional UUID of the target knowledge node to attach this signal to."
        },
        severity: {
          type: "string",
          enum: ["info", "warning", "critical", "success"],
          description: "Severity level of the signal (default: 'info')."
        },
        signal_type: {
          type: "string",
          description: "Category of signal: 'agent_alert', 'metric_threshold', 'webhook_event', 'human_blocker', 'temporal_deadline'."
        },
        description: {
          type: "string",
          description: "Detailed diagnostic narrative or explanation."
        },
        propagation_mode: {
          type: "string",
          enum: ["local", "downstream", "upstream", "broadcast"],
          description: "Propagation ripple mode across graph topology (default: 'local')."
        },
        payload: {
          type: "object",
          description: "Arbitrary structured JSON metadata/diagnostics."
        },
        is_persistent: {
          type: "boolean",
          description: "If true, also mirrors as a persistent Signal node in the Knowledge Graph."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["title"]
    }
  },
  {
    name: "bkn_resolve_signal",
    description: "Mark an active graph signal as resolved, recording resolution notes and timestamps.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        signal_uuid: {
          type: "string",
          description: "UUID of the signal to resolve."
        },
        resolution_note: {
          type: "string",
          description: "Explanation of how the alert/blocker was resolved."
        }
      },
      required: ["signal_uuid"]
    }
  },
  {
    name: "bkn_list_signals",
    description: "List active and unacknowledged signals for the workspace or a specific node, ordered by severity.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        target_node_uuid: {
          type: "string",
          description: "Optional UUID of the node to filter signals for."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.listSignals.min,
          maximum: MCP_LIMITS.listSignals.max,
          default: MCP_LIMITS.listSignals.default,
          description: `Maximum number of signals to retrieve (default: ${MCP_LIMITS.listSignals.default}, max: ${MCP_LIMITS.listSignals.max}).`
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      }
    }
  },
  {
    name: "bkn_write_file",
    description: "Create or overwrite a file node in the workspace Knowledge Graph (or prefix `path` with `workspace-os/` to edit a file inside the live Blueprint Workspace OS codebase). For atomic multi-file Workspace OS edits, package changes, or AI Architect refactors, prefer `bkn_workspace_apply_patch`.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Relative file path of the code or text file (e.g., 'src/app/page.tsx', 'package.json', or 'workspace-os/src/Workspace.tsx' to write directly to Workspace OS)."
        },
        label: {
          type: "string",
          description: "Optional semantic role of the file (e.g. 'Goal' if this code satisfies a project milestone, 'Rule' if it enforces an architecture guardrail, 'Task', or default 'Resource')."
        },
        content: {
          type: "string",
          description: "Full content of the file. Supports arbitrarily large code files and text documents."
        },
        language: {
          type: "string",
          description: "Optional programming language or format identifier (e.g., 'typescript', 'javascript', 'python', 'json', 'markdown', 'html', 'css')."
        },
        description: {
          type: "string",
          description: "Optional summary of the file's architectural role or functionality."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["path", "content"]
    }
  },
  {
    name: "bkn_read_file",
    description: "Read a file node's content and metadata from the workspace Knowledge Graph by path (or prefix `path` with `workspace-os/` to read a Workspace OS source file).",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Relative file path or node name to retrieve (e.g., 'src/app/page.tsx' or 'workspace-os/src/Workspace.tsx')."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["path"]
    }
  },
  {
    name: "bkn_edit_file",
    description: "Surgically edit a file node's content using exact target string search-and-replace, avoiding full rewrites of large code files (supports `workspace-os/<path>` for live Workspace OS source files).",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Relative file path of the file node to edit."
        },
        target: {
          type: "string",
          description: "The exact substring to find and replace in the file (must match exactly including whitespace)."
        },
        replacement: {
          type: "string",
          description: "The replacement string to substitute in place of target. Use empty string to delete target."
        },
        all: {
          type: "boolean",
          description: "Whether to replace all occurrences of target (default: false, replaces first occurrence)."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      },
      required: ["path", "target", "replacement"]
    }
  },
  {
    name: "bkn_list_files",
    description: "List all file and code nodes in the workspace Knowledge Graph, with paths, languages, and size metrics (pass `directory: 'workspace-os/'` to list Workspace OS source files, or use `bkn_workspace_get_repo`).",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        directory: {
          type: "string",
          description: "Optional directory prefix to filter file paths (e.g., 'src/', 'components/')."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.listFiles.min,
          maximum: MCP_LIMITS.listFiles.max,
          default: MCP_LIMITS.listFiles.default,
          description: `Maximum number of files to return (default: ${MCP_LIMITS.listFiles.default}, max: ${MCP_LIMITS.listFiles.max}).`
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        }
      }
    }
  },
  {
    name: "bkn_verify_node",
    description: "Execute a node's verification harness (command, eval script, file pattern, HTTP, or composite pipeline) to validate that active code satisfies the node's architectural invariants, rules, or contracts.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        node: {
          type: "string",
          description: "Name or UUID of the node containing the executable verification contract."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        },
        files_changed: {
          type: "array",
          items: { type: "string" },
          description: "Optional list of files modified during the current task, passed into script/file_pattern checks."
        },
        custom_spec: {
          description: "Optional custom verification spec to test against the node (overrides node properties for dry-runs)."
        }
      },
      required: ["node"]
    }
  },
  {
    name: "bkn_verify_workspace",
    description: "Scan and execute all executable verification contracts (rules, decisions, constraints) in the workspace to produce a comprehensive governance and invariant pass/fail report.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        },
        label: {
          type: "string",
          description: "Optional label filter (e.g. 'Rule', 'Decision', 'Component'). Defaults to all nodes with verification contracts."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.verifyWorkspace.min,
          maximum: MCP_LIMITS.verifyWorkspace.max,
          default: MCP_LIMITS.verifyWorkspace.default,
          description: `Maximum number of contract-bearing nodes to verify (default: ${MCP_LIMITS.verifyWorkspace.default}, max: ${MCP_LIMITS.verifyWorkspace.max}).`
        }
      }
    }
  },
  {
    name: "bkn_list_integrations",
    description: "List connected external SaaS integrations (Composio) for the workspace, their 1-turn action recipes (Gmail, Slack, GitHub, Linear, Notion, Google Calendar, etc.), and optionally search the 800+ app catalog.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        },
        query: {
          type: "string",
          description: "Optional keyword query to search available apps or actions (e.g., 'slack', 'email', 'linear', 'calendar')."
        },
        category: {
          type: "string",
          description: "Optional integration category filter (e.g., 'Productivity', 'Developer Tools', 'Communication')."
        },
        include_recipes: {
          type: "boolean",
          description: "Whether to include 1-turn parameter recipes for connected toolkits (default: true)."
        }
      }
    }
  },
  {
    name: "bkn_execute_integration",
    description: "Execute an external SaaS integration action via Composio (e.g., 'GMAIL_FETCH_EMAILS', 'SLACK_SENDS_A_MESSAGE_TO_A_SLACK_CHANNEL', 'LINEAR_CREATE_LINEAR_ISSUE', 'GITHUB_CREATE_AN_ISSUE', or shorthands like 'gmail.send_email', 'slack.send_message', 'gmail.create_draft') with automatic parameter aliasing, #channel/team/repo resolution, and optional BKN Knowledge Graph ingestion.",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          description: "Composio action slug or canonical shorthand to execute (e.g., 'GMAIL_FETCH_EMAILS', 'SLACK_SENDS_A_MESSAGE_TO_A_SLACK_CHANNEL', 'GITHUB_CREATE_AN_ISSUE', 'gmail.create_draft')."
        },
        arguments: {
          type: "object",
          description: "Action parameters object (supports human-friendly aliases such as 'to', '#channel', 'owner/repo', and Linear team names)."
        },
        workspace_id: {
          type: "string",
          description: "Optional workspace UUID."
        },
        user_id: {
          type: "string",
          description: "Optional user UUID owning the Composio connected account (defaults to workspace owner / API key creator)."
        },
        connected_account_id: {
          type: "string",
          description: "Optional explicit Composio connected_account_id ('ca_...')."
        },
        ingest_to_graph: {
          type: "boolean",
          description: "When true, automatically extracts returned messages/items into provisional Knowledge Graph nodes in bkn_nodes (default: false)."
        }
      },
      required: ["action"]
    }
  },
  {
    name: "bkn_connect_folder",
    description: "Connect a local folder on disk to a Blueprint workspace so tools auto-resolve workspace_id and files can be synced into the workspace Knowledge Graph.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path to the local directory to connect (e.g., '/Users/alice/my-project' or '.')."
        },
        workspace_id: {
          type: "string",
          description: "Target Blueprint workspace UUID (defaults to active workspace)."
        },
        workspace_name: {
          type: "string",
          description: "Optional human-friendly workspace label."
        },
        include: {
          type: "array",
          items: { type: "string" },
          description: "Optional glob patterns to include during folder sync (e.g., ['src/**', 'docs/*.md'])."
        },
        ignore: {
          type: "array",
          items: { type: "string" },
          description: "Optional additional glob patterns to ignore during folder sync."
        },
        max_file_size_bytes: {
          type: "number",
          description: "Optional per-file size cap in bytes (default: 262144)."
        }
      },
      required: ["path"]
    }
  },
  {
    name: "bkn_disconnect_folder",
    description: "Disconnect a local folder from its Blueprint workspace mapping.",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path to the connected local directory to disconnect."
        }
      },
      required: ["path"]
    }
  },
  {
    name: "bkn_list_folders",
    description: "List all local folders currently connected to Blueprint workspaces.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  {
    name: "bkn_sync_folder",
    description: "Incrementally sync text and code files from a connected local folder into its Blueprint workspace Knowledge Graph (respecting .gitignore, .bknignore, and secret exclusions).",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path to the local directory to sync (defaults to current working directory if connected)."
        },
        workspace_id: {
          type: "string",
          description: "Optional Blueprint workspace UUID override."
        },
        dry_run: {
          type: "boolean",
          description: "When true, reports which files would be synced without writing to the workspace (default: false)."
        },
        force: {
          type: "boolean",
          description: "When true, re-syncs all matching files even if their SHA-256 hash has not changed (default: false)."
        }
      },
      required: ["path"]
    }
  },
  {
    name: "bkn_create_page",
    description:
      "Create (or upsert) an interactive Workspace Page or widget bound to the Knowledge Graph. Two modes: (1) DIRECT CODE MODE — pass `html` (+ optional `css`, `js`) and omit `prompt` to save immediately with zero server AI latency; (2) AI ARCHITECT MODE — pass `prompt` without `html`/`template_id` to have Blueprint's hosted View Architect generate it. Read MCP resource `blueprint://docs/pages-and-sidebars-sdk` for the full `window.nexus` SDK, `.ws-*` design kit, declarative bindings, and CSS tokens.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Title of the workspace page (max 120 chars)."
        },
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        html: {
          type: "string",
          description: "HTML body fragment using Blueprint's .ws-* design kit (.ws-view, .ws-app, .ws-card, .ws-btn, <i data-lucide=\"...\">) and declarative bindings (data-bkn-bind=\"var:<slug>.value\", data-bkn-repeat=\"label:Task|limit:20\", data-nexus-nav=\"page:<title>\", data-nexus-mutate=\"var:<slug>:increment:1\"). Forbidden: <script>, <style>, <iframe>, inline on*= handlers."
        },
        css: {
          type: "string",
          description: "Optional scoped CSS. No Tailwind CSS is loaded in the zero-egress sandbox (utility classes like flex/gap-4/bg-* render unstyled); write explicit CSS rules using Blueprint semantic design tokens ONLY (var(--bg), var(--surface), var(--surface-elevated), var(--border), var(--accent), var(--on-accent), var(--text-primary), var(--text-muted)). Hardcoded #hex, rgb(), or named colors outside box-shadow fail validation."
        },
        js: {
          type: "string",
          description: "Optional Safe Sandboxed JS (opaque-origin, network-zero iframe; no fetch/localStorage/alert/eval). Use window.nexus SDK: nexus.graph.{getNodes,getVariables,getEdges,onUpdate,mutateVariable,upsertNode,linkNodes,deleteNode}, nexus.docs.{list,get,create,update,delete,onUpdate}, nexus.pages.{list,get}, nexus.state.{get,set,getShared,setShared,onSharedChange}, nexus.bus.{emit,on}, nexus.nav.go, nexus.ui.{toast,confirm,copy,download}, nexus.workspace.run, nexus.ai.complete, nexus.http.{get,post}, nexus.integrations.{list,run}, nexus.packages.{list,has}. See resource `blueprint://docs/pages-and-sidebars-sdk`."
        },
        packages: {
          type: "array",
          items: { type: "string" },
          description: "Optional curated zero-egress sandbox packages to preload before Safe JS (max 6). Allowed: 'chart.js', 'd3', 'echarts', 'gsap', 'animejs', 'three', 'roughjs', 'canvas-confetti', 'katex', 'mermaid', 'prismjs', 'matter-js', 'tone', 'marked'."
        },
        fonts: {
          type: "array",
          items: { type: "string" },
          description: "Optional curated self-hosted typography packs to preload (max 3). Allowed: 'instrument-serif', 'newsreader', 'fraunces', 'space-grotesk', 'syne', 'ibm-plex-mono'."
        },
        prompt: {
          type: "string",
          description: "Natural-language description for AI generation. Only used on the hosted server when BOTH `html` and `template_id` are omitted; omit `prompt` when writing `html`/`css`/`js` directly."
        },
        template_id: {
          type: "string",
          description: "Optional starter HTML+CSS page template ID."
        },
        icon: {
          type: "string",
          description: "Optional Lucide icon name stored in the page manifest (e.g., 'layout-grid', 'activity', 'book-open')."
        },
        view_kind: {
          type: "string",
          enum: ["page", "widget"],
          description: "Workspace view kind: 'page' (default) or 'widget'. Use bkn_set_sidebar to author sidebars."
        },
        page_id: {
          type: "string",
          description: "Optional existing page UUID to update in place."
        },
        upsert: {
          type: "boolean",
          description: "When true, updates an existing page in the workspace matching 'title' instead of creating a duplicate (default: false)."
        }
      },
      required: ["title"]
    }
  },
  {
    name: "bkn_list_pages",
    description: "List interactive Workspace Pages and views in the workspace (workspace_pages), with optional view_kind filtering and optional HTML/CSS/JS source inclusion.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        view_kind: {
          type: "string",
          enum: ["all", "page", "widget", "sidebar"],
          description: "Filter returned views by kind (default: 'all')."
        },
        include_source: {
          type: "boolean",
          description: "When true, includes full code_html, code_css, and code_js fields on each returned page (default: false)."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.listPages.min,
          maximum: MCP_LIMITS.listPages.max,
          default: MCP_LIMITS.listPages.default,
          description: `Maximum number of pages to return (default: ${MCP_LIMITS.listPages.default}, max: ${MCP_LIMITS.listPages.max}; when include_source is true, defaults to ${MCP_LIMITS.listPagesWithSource.default} and caps at ${MCP_LIMITS.listPagesWithSource.max} to keep responses bounded).`
        }
      }
    }
  },
  {
    name: "bkn_update_page",
    description:
      "Update an existing Workspace Page by page_id or title — supports replacing HTML/CSS/JS directly, renaming, updating icon, applying surgical find-and-replace `edits`, or AI `prompt` refinement (when direct html/edits are omitted). See MCP resource `blueprint://docs/pages-and-sidebars-sdk` for the `window.nexus` SDK and CSS token rules.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "UUID of the workspace page to update (provide page_id or title)."
        },
        title: {
          type: "string",
          description: "Title of the workspace page to locate (or new title when page_id is also provided)."
        },
        new_title: {
          type: "string",
          description: "Optional new title to rename the workspace page."
        },
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID."
        },
        html: {
          type: "string",
          description: "Replacement HTML body fragment (validated against HTML+CSS guardrails)."
        },
        css: {
          type: "string",
          description: "Replacement scoped CSS (no Tailwind CSS in sandbox—write explicit CSS using Blueprint semantic var(--*) tokens; hardcoded #hex/rgb/named colors fail validation)."
        },
        js: {
          type: "string",
          description: "Replacement Safe Sandboxed JS (pass empty string '' to remove JS)."
        },
        packages: {
          type: "array",
          items: { type: "string" },
          description: "Optional replacement list of curated sandbox packages (max 6): 'chart.js', 'd3', 'echarts', 'gsap', 'animejs', 'three', 'roughjs', 'canvas-confetti', 'katex', 'mermaid', 'prismjs', 'matter-js', 'tone', 'marked'."
        },
        fonts: {
          type: "array",
          items: { type: "string" },
          description: "Optional replacement list of curated typography packs (max 3): 'instrument-serif', 'newsreader', 'fraunces', 'space-grotesk', 'syne', 'ibm-plex-mono'."
        },
        icon: {
          type: "string",
          description: "Optional Lucide icon name to update in bindings_manifest."
        },
        edits: {
          type: "array",
          description: "Optional list of surgical exact find-and-replace edits applied to the page's existing html, css, or js.",
          items: {
            type: "object",
            properties: {
              target: { type: "string", enum: ["html", "css", "js"] },
              find: { type: "string" },
              replace: { type: "string" }
            },
            required: ["find", "replace"]
          }
        },
        prompt: {
          type: "string",
          description: "Optional natural-language refinement instruction (used by the hosted AI View Architect when direct html/edits are omitted)."
        }
      }
    }
  },
  {
    name: "bkn_delete_page",
    description: "Delete a Workspace Page by page_id or title and remove its mirrored Page node from the Knowledge Graph.",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "UUID of the workspace page to delete (provide page_id or title)."
        },
        title: {
          type: "string",
          description: "Exact or case-insensitive title of the workspace page to delete."
        },
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID."
        }
      }
    }
  },
  {
    name: "bkn_preview_page",
    description:
      "Render and visually inspect a Workspace Page (existing by page_id/title, or unsaved inline html/css/js/packages/fonts). Returns static design + interactivity diagnostics, live DOM geometry audit (overflow, clipped elements, zero-size media, runtime JS errors, loaded package globals), and a rendered PNG screenshot when headless Chromium is available.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "UUID of an existing workspace page to preview."
        },
        title: {
          type: "string",
          description: "Title of an existing workspace page to preview (or label for an inline preview)."
        },
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID."
        },
        html: {
          type: "string",
          description: "Optional inline HTML fragment to preview before saving."
        },
        css: {
          type: "string",
          description: "Optional inline CSS to preview."
        },
        js: {
          type: "string",
          description: "Optional inline Safe JS to preview."
        },
        packages: {
          type: "array",
          items: { type: "string" },
          description: "Optional curated sandbox packages for inline preview."
        },
        fonts: {
          type: "array",
          items: { type: "string" },
          description: "Optional curated font packs for inline preview."
        },
        theme: {
          type: "string",
          enum: ["dark", "light"],
          description: "Color mode for rendering the preview (default: 'dark')."
        },
        width: {
          type: "integer",
          minimum: 360,
          maximum: 1920,
          description: "Viewport width in px (default: 1440)."
        },
        height: {
          type: "integer",
          minimum: 480,
          maximum: 1440,
          description: "Viewport height in px (default: 900)."
        },
        full_page: {
          type: "boolean",
          description: "Capture full scrollable page height instead of viewport only (default: false)."
        }
      }
    }
  },
  {
    name: "bkn_get_sidebar",
    description: "Read the workspace's active sidebar configuration — returns the editable HTML+CSS+Safe JS sidebar (or Blueprint Frontier baseline when uncustomized), available starter templates, and any classic structured sidebar layout.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        include_source: {
          type: "boolean",
          description: "Whether to include full html/css/js source strings (default: true)."
        }
      }
    }
  },
  {
    name: "bkn_set_sidebar",
    description:
      "Create, update, or customize the workspace sidebar. Modes: (1) DIRECT CODE — pass `html` (+ optional `css`, `js`) and omit `prompt` for instant custom code; (2) SURGICAL EDITS — pass `edits`; (3) NATIVE SLOTS/LAYOUT — pass `add_buttons`, `header_actions`, or `classic_layout`; (4) AI ARCHITECT — pass `prompt` without `html`/`template_id`; (5) RESET — pass `reset: true`. Read MCP resource `blueprint://docs/pages-and-sidebars-sdk` for `window.nexus` SDK, `.ws-sb-*` classes, and CSS token rules.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        title: {
          type: "string",
          description: "Sidebar title (max 120 chars)."
        },
        template_id: {
          type: "string",
          description: "Optional starter HTML+CSS sidebar template ID (e.g., 'sidebar-agent-graph')."
        },
        html: {
          type: "string",
          description: "Complete HTML fragment for the sidebar (uses .ws-sb, .ws-sb-btn, .ws-sb-btn-label, .ws-sb-badge, data-nexus-nav, data-nexus-mutate, data-bkn-bind). Forbidden: <script>, <style>, <iframe>, inline on*= handlers."
        },
        css: {
          type: "string",
          description: "Scoped CSS for the sidebar (no Tailwind CSS in sandbox—write explicit CSS using Blueprint semantic design tokens ONLY: var(--bg), var(--surface), var(--border), var(--accent), var(--text-primary), etc.; no hardcoded #hex/rgb/named colors)."
        },
        js: {
          type: "string",
          description: "Optional Safe Sandboxed JS using the window.nexus bridge (nexus.graph, nexus.pages, nexus.docs, nexus.state.getShared/setShared, nexus.bus, nexus.nav, nexus.ui). See resource `blueprint://docs/pages-and-sidebars-sdk`."
        },
        prompt: {
          type: "string",
          description: "Natural-language sidebar design or refinement instruction for Blueprint's hosted Sidebar Architect (only used when direct `html`/`template_id`/`edits` are omitted)."
        },
        add_buttons: {
          type: "array",
          description: "Inject one or more native Blueprint-styled buttons into the sidebar's agent actions slot.",
          items: {
            type: "object",
            properties: {
              label: { type: "string", description: "Button label." },
              icon: { type: "string", description: "Optional Lucide icon name." },
              nav: { type: "string", description: "Navigation target (e.g., 'graph', 'docs', 'page:<uuid>')." },
              page: { type: "string", description: "Shorthand Workspace Page UUID or title to navigate to." },
              mutate: { type: "string", description: "BKN variable mutation spec (e.g., 'var:pushups:increment:10')." },
              variable: { type: "string", description: "Shorthand BKN variable slug to increment by 1." },
              prompt: { type: "string", description: "Optional Nexus AI prompt triggered on click." },
              action: { type: "string", description: "Optional host action (e.g., 'search', 'refresh', 'new_chat')." },
              badge: { type: "string", description: "Optional static badge text." },
              bind_badge: { type: "string", description: "Optional BKN variable slug bound to the badge." },
              variant: { type: "string", enum: ["default", "accent", "primary"] }
            },
            required: ["label"]
          }
        },
        edits: {
          type: "array",
          description: "Surgical exact find-and-replace edits applied to the active sidebar's html, css, or js.",
          items: {
            type: "object",
            properties: {
              target: { type: "string", enum: ["html", "css", "js"] },
              find: { type: "string" },
              replace: { type: "string" }
            },
            required: ["find", "replace"]
          }
        },
        header_actions: {
          type: "array",
          description: "Optional header action buttons (max 6) shown in the sidebar's top utility strip.",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              label: { type: "string" },
              description: { type: "string" },
              icon: { type: "string" },
              target: { type: "string" }
            },
            required: ["id", "label", "target"]
          }
        },
        save_as_view: {
          type: "boolean",
          description: "When true, also persists a versioned sidebar snapshot in workspace_pages (view_kind='sidebar') and links workspace_appearance.sidebar_view_id (default: false)."
        },
        classic_layout: {
          type: "object",
          description: "Optional structured classic sidebar layout ({ tabs, activeTabId, leftRailTabs, sections }) persisted to workspace_sidebar_layouts."
        },
        reset: {
          type: "boolean",
          description: "When true, clears the custom HTML+CSS sidebar (sidebarHtmlCss: null) to restore Blueprint's default sidebar."
        }
      }
    }
  },
  {
    name: "bkn_check_blast_radius",
    description:
      "Compute the 1-to-2 hop architectural blast radius for a file path, module, or entity before editing. Returns governing Rules, active Decisions, superseded ADRs (for archaeology without applying retired law), and impacted downstream nodes while quarantining unratified provisional proposals by default.",
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        target: {
          type: "string",
          description:
            "File path (e.g., 'packages/mcp-server/src/contract.ts'), table name, or architectural entity name to inspect."
        },
        max_hops: {
          type: "integer",
          minimum: MCP_LIMITS.blastRadiusHops.min,
          maximum: MCP_LIMITS.blastRadiusHops.max,
          default: MCP_LIMITS.blastRadiusHops.default,
          description: `Traversal depth in hops (${MCP_LIMITS.blastRadiusHops.min} to ${MCP_LIMITS.blastRadiusHops.max}, default: ${MCP_LIMITS.blastRadiusHops.default}).`
        },
        include_provisional: {
          type: "boolean",
          description:
            "Include unratified provisional agent proposals in governing rules/decisions (default: false; quarantined until ratified)."
        },
        workspace_id: {
          type: "string",
          description: "Target workspace ID or name (optional; defaults to the authenticated or local workspace)."
        }
      },
      required: ["target"]
    }
  },
  {
    name: "bkn_workspace_get_repo",
    description:
      "Inspect the Blueprint Workspace OS editable multi-file TypeScript/React codebase (`src/Workspace.tsx`, Frontier sidebar, surfaces, components, local `@workspace/*` packages, CSS, and `package.json`). Read MCP resource `blueprint://docs/workspace-os-sdk` for the full `@blueprint-nexus/*` SDK and security rules.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        path: {
          type: "string",
          description: "Optional single repo-relative file path (e.g. 'src/Workspace.tsx' or 'package.json') to read with full content."
        },
        directory: {
          type: "string",
          description: "Optional directory prefix to filter listed files (e.g. 'src/surfaces/' or 'src/packages/')."
        },
        include_content: {
          type: "boolean",
          description: "When true, includes full source content for each returned file (default: false when listing, always true when `path` is specified)."
        },
        include_compile_check: {
          type: "boolean",
          description: "When true, also validates & compiles the repository and includes `compiled_ok` and `diagnostics` (default: false)."
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.workspaceRepoFiles.min,
          maximum: MCP_LIMITS.workspaceRepoFiles.max,
          default: MCP_LIMITS.workspaceRepoFiles.default,
          description: `Maximum number of repository files to return (default: ${MCP_LIMITS.workspaceRepoFiles.default}, max: ${MCP_LIMITS.workspaceRepoFiles.max}).`
        }
      }
    }
  },
  {
    name: "bkn_workspace_apply_patch",
    description:
      "Atomically modify the Blueprint Workspace OS multi-file repository in a single transaction, run the compile & zero-egress security gate, and record an immutable snapshot. Two modes: (1) DIRECT PATCH MODE — pass `operations` (`write`, `patch`, `delete`, `install_package`, `remove_package`); (2) AI ARCHITECT MODE (hosted) — pass `instruction` without `operations` to invoke DeepSeek V4.1 Flash with automatic compile verification and 1-pass self-repair. Read `blueprint://docs/workspace-os-sdk` first.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        operations: {
          type: "array",
          description: "Ordered list of atomic repository patch operations (write, patch, delete, install_package, remove_package). Provide `operations` or `instruction`.",
          items: {
            type: "object",
            properties: {
              op: {
                type: "string",
                enum: ["write", "patch", "delete", "install_package", "remove_package"],
                description: "Operation type."
              },
              path: {
                type: "string",
                description: "Repo-relative path for write/patch/delete (e.g., 'src/surfaces/FocusSurface.tsx')."
              },
              content: {
                type: "string",
                description: "Full file contents for `op: 'write'`."
              },
              find: {
                type: "string",
                description: "Exact substring to find for `op: 'patch'`."
              },
              replace: {
                type: "string",
                description: "Replacement text for `op: 'patch'`."
              },
              packageId: {
                type: "string",
                description: "Curated zero-egress sandbox package ID for `install_package`/`remove_package` (e.g., 'chart.js', 'd3', 'mermaid')."
              }
            },
            required: ["op"]
          }
        },
        instruction: {
          type: "string",
          description: "Natural-language edit instruction for the hosted DeepSeek V4.1 Flash AI Workspace Architect (used when `operations` is omitted)."
        },
        label: {
          type: "string",
          description: "Optional human-readable snapshot label (max 120 chars)."
        },
        commit_message: {
          type: "string",
          description: "Optional commit summary stored on the snapshot (max 300 chars)."
        },
        dry_run: {
          type: "boolean",
          description: "When true, applies patches in memory and runs compile/security validation without persisting changes (default: false)."
        },
        reject_on_compile_error: {
          type: "boolean",
          description: "When true (default), refuses to persist changes that fail compilation or security guardrails so the live workspace remains unbrickable."
        }
      }
    }
  },
  {
    name: "bkn_workspace_validate",
    description:
      "Compile and validate the Workspace OS repository (or candidate `files` / `operations` overlay before saving) against Blueprint's zero-egress security guardrails, `package.json` schema, `@workspace/*` aliases, curated sandbox packages, and TSX bundling.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        files: {
          type: "object",
          description: "Optional map of repo-relative path -> content to overlay onto the workspace repo before validating (not persisted)."
        },
        operations: {
          type: "array",
          description: "Optional pending patch operations to test-compile on top of the current repo without persisting.",
          items: {
            type: "object",
            properties: {
              op: { type: "string", enum: ["write", "patch", "delete", "install_package", "remove_package"] },
              path: { type: "string" },
              content: { type: "string" },
              find: { type: "string" },
              replace: { type: "string" },
              packageId: { type: "string" }
            },
            required: ["op"]
          }
        }
      }
    }
  },
  {
    name: "bkn_workspace_packages",
    description:
      "Inspect and manage Blueprint Workspace OS packages & typography packs: list `@blueprint-nexus/*` Kernel SDKs, local editable `@workspace/*` packages, installed curated libraries, and catalogs; install/remove curated zero-egress packages; scaffold new local `@workspace/<name>` packages; or add/remove self-hosted font packs.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        action: {
          type: "string",
          enum: ["list", "install", "remove", "create_local", "add_font", "remove_font"],
          description: "Package operation to perform (default: 'list')."
        },
        package_id: {
          type: "string",
          description: "Curated package ID for `install`/`remove` (e.g., 'chart.js', 'd3', 'echarts', 'mermaid', 'katex'), or local package name (e.g., 'streaks' or '@workspace/streaks') for `create_local`/`remove`."
        },
        font_id: {
          type: "string",
          description: "Curated typography pack ID for `add_font`/`remove_font` ('instrument-serif', 'newsreader', 'fraunces', 'space-grotesk', 'syne', 'ibm-plex-mono')."
        },
        content: {
          type: "string",
          description: "Optional initial TypeScript source code when `action` is 'create_local'."
        },
        query: {
          type: "string",
          description: "Optional search filter when `action` is 'list'."
        },
        category: {
          type: "string",
          description: "Optional catalog category filter when `action` is 'list' (e.g., 'viz', 'motion', '3d', 'diagrams', 'math')."
        }
      }
    }
  },
  {
    name: "bkn_workspace_list_snapshots",
    description:
      "List saved Workspace OS snapshots and Last-Known-Good (LKG) checkpoints for version history inspection and Safe-Mode recovery.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        lkg_only: {
          type: "boolean",
          description: "When true, returns only verified Last-Known-Good (LKG) snapshots (default: false)."
        },
        include_files: {
          type: "boolean",
          description: `When true, includes the full file map for each snapshot (clamps limit to default ${MCP_LIMITS.workspaceSnapshotsWithFiles.default}, max ${MCP_LIMITS.workspaceSnapshotsWithFiles.max}; default: false).`
        },
        limit: {
          type: "integer",
          minimum: MCP_LIMITS.workspaceSnapshots.min,
          maximum: MCP_LIMITS.workspaceSnapshots.max,
          default: MCP_LIMITS.workspaceSnapshots.default,
          description: `Maximum number of snapshots to return (default: ${MCP_LIMITS.workspaceSnapshots.default}, max: ${MCP_LIMITS.workspaceSnapshots.max}; clamped to max ${MCP_LIMITS.workspaceSnapshotsWithFiles.max} when include_files is true).`
        }
      }
    }
  },
  {
    name: "bkn_workspace_restore_snapshot",
    description:
      "Roll back the Blueprint Workspace OS repository to a saved snapshot ID, restore the latest Last-Known-Good (LKG) Safe-Mode checkpoint (`restore_lkg: true`), or reset to the official Blueprint Frontier starter workspace (`reset_to_starter: true`).",
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        workspace_id: {
          type: "string",
          description: "Optional target workspace UUID (defaults to active workspace)."
        },
        snapshot_id: {
          type: "string",
          description: "UUID or ID of a previously saved snapshot to restore."
        },
        restore_lkg: {
          type: "boolean",
          description: "When true, restores the most recent Last-Known-Good (is_lkg = true) snapshot."
        },
        reset_to_starter: {
          type: "boolean",
          description: "When true, resets the workspace codebase back to Blueprint Nexus's official Frontier starter repository."
        },
        workspace_name: {
          type: "string",
          description: "Optional display name used when seeding the starter repository (`reset_to_starter: true`)."
        }
      }
    }
  }
];

