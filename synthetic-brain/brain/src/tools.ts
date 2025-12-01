/**
 * Tools - Capability Definitions
 * ===============================
 * Defines the tools/functions the Brain can use.
 * These are abilities the AI can invoke during conversation.
 */

import { ConvexHttpClient } from "convex/browser";
import { config } from "dotenv";

config();

const convex = new ConvexHttpClient(process.env.CONVEX_URL!);

/**
 * Tool definitions for the LLM
 * These follow the OpenAI function calling schema
 */
export const toolDefinitions = [
  {
    type: "function" as const,
    function: {
      name: "get_current_time",
      description: "Get the current date and time",
      parameters: {
        type: "object",
        properties: {
          timezone: {
            type: "string",
            description: "Timezone (e.g., 'America/New_York', 'Europe/London')",
          },
        },
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "remember_fact",
      description:
        "Store an important fact about the user in long-term memory",
      parameters: {
        type: "object",
        properties: {
          fact: {
            type: "string",
            description: "The fact to remember (e.g., 'User's name is John')",
          },
          category: {
            type: "string",
            description:
              "Category of the fact (e.g., 'personal', 'preferences', 'work')",
          },
        },
        required: ["fact"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "recall_memories",
      description: "Search long-term memory for relevant information",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "What to search for in memory",
          },
          limit: {
            type: "number",
            description: "Maximum number of memories to retrieve",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "set_user_preference",
      description: "Set a user preference in their profile",
      parameters: {
        type: "object",
        properties: {
          key: {
            type: "string",
            description:
              "Preference key (e.g., 'name', 'timezone', 'language')",
          },
          value: {
            type: "string",
            description: "Preference value",
          },
        },
        required: ["key", "value"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_user_profile",
      description: "Get the user's known preferences and profile information",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "request_visual",
      description:
        "Request an immediate visual snapshot from the body's camera",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
];

/**
 * Tool execution handlers
 */
export const toolHandlers: Record<
  string,
  (args: Record<string, any>) => Promise<string>
> = {
  /**
   * Get current time
   */
  get_current_time: async (args) => {
    const timezone = args.timezone || "UTC";
    try {
      const now = new Date();
      const formatted = now.toLocaleString("en-US", {
        timeZone: timezone,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      return `Current time in ${timezone}: ${formatted}`;
    } catch (error) {
      return `Current time (UTC): ${new Date().toISOString()}`;
    }
  },

  /**
   * Store a fact in memory
   */
  remember_fact: async (args) => {
    try {
      // In a full implementation, you'd generate an embedding here
      const embedding = new Array(1536).fill(0); // Placeholder

      await convex.mutation("reflexes:storeMemory" as any, {
        content: args.fact,
        embedding,
        category: args.category,
        source: "user_statement",
      });

      return `I'll remember that: "${args.fact}"`;
    } catch (error) {
      console.error("Error storing memory:", error);
      return "I tried to remember that but encountered an error.";
    }
  },

  /**
   * Search memories
   */
  recall_memories: async (args) => {
    try {
      const logs = await convex.query("reflexes:getRecentLogs" as any, {
        limit: args.limit || 5,
      });

      if (logs.length === 0) {
        return "I don't have any relevant memories for that query.";
      }

      const memories = logs
        .map((log: any) => `- ${log.text}`)
        .join("\n");
      return `Here's what I remember:\n${memories}`;
    } catch (error) {
      console.error("Error recalling memories:", error);
      return "I had trouble accessing my memories.";
    }
  },

  /**
   * Set user preference
   */
  set_user_preference: async (args) => {
    try {
      await convex.mutation("reflexes:setProfileValue" as any, {
        key: args.key,
        value: args.value,
        confidence: 0.9,
      });

      return `I've noted your ${args.key}: ${args.value}`;
    } catch (error) {
      console.error("Error setting preference:", error);
      return "I had trouble saving that preference.";
    }
  },

  /**
   * Get user profile
   */
  get_user_profile: async () => {
    try {
      const profile = await convex.query("reflexes:getFullProfile" as any, {});

      if (profile.length === 0) {
        return "I don't have any profile information stored yet.";
      }

      const info = profile
        .map((p: any) => `- ${p.key}: ${p.value}`)
        .join("\n");
      return `Here's what I know about you:\n${info}`;
    } catch (error) {
      console.error("Error getting profile:", error);
      return "I had trouble accessing your profile.";
    }
  },

  /**
   * Request visual snapshot (this would send a command to the body)
   */
  request_visual: async () => {
    // In a full implementation, this would publish a command to the body
    // through LiveKit data channel
    return "I'll look around...";
  },
};

/**
 * Execute a tool by name
 */
export async function executeTool(
  name: string,
  args: Record<string, any>
): Promise<string> {
  const handler = toolHandlers[name];
  if (!handler) {
    return `Unknown tool: ${name}`;
  }

  try {
    return await handler(args);
  } catch (error) {
    console.error(`Error executing tool ${name}:`, error);
    return `Error executing ${name}`;
  }
}

/**
 * Get all tool definitions in OpenAI format
 */
export function getToolDefinitions() {
  return toolDefinitions;
}
