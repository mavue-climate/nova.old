/**
 * Schema - The Memory Structure
 * ==============================
 * Defines the database tables for the Hippocampus (memory system).
 */

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  /**
   * Episodic Memory (Long-term Facts)
   * ----------------------------------
   * Stores facts about the user and world that persist across sessions.
   * Examples:
   *   - "User's name is John"
   *   - "User works at Acme Corp"
   *   - "User prefers dark mode"
   */
  memories: defineTable({
    // The memory content
    content: v.string(),
    
    // Vector embedding for semantic search (OpenAI ada-002 = 1536 dimensions)
    embedding: v.array(v.float64()),
    
    // When this memory was created
    createdAt: v.number(),
    
    // When this memory was last accessed/reinforced
    lastAccessed: v.number(),
    
    // Memory strength (0-1, decays over time if not reinforced)
    strength: v.number(),
    
    // Category for organization
    category: v.optional(v.string()),
    
    // Source of the memory (e.g., "user_statement", "observation", "inference")
    source: v.optional(v.string()),
  })
    .index("by_category", ["category"])
    .index("by_strength", ["strength"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1536,
      filterFields: ["category"],
    }),

  /**
   * Short-term Context (Conversation Logs)
   * ---------------------------------------
   * Stores recent conversation history for context.
   * These may be pruned after a certain time or message count.
   */
  logs: defineTable({
    // Who said this: "user", "assistant", "system"
    role: v.string(),
    
    // The message content
    text: v.string(),
    
    // Unix timestamp
    timestamp: v.number(),
    
    // Session ID to group conversations
    sessionId: v.optional(v.string()),
    
    // Any attached metadata (e.g., image was present)
    metadata: v.optional(v.object({
      hasImage: v.optional(v.boolean()),
      imageDescription: v.optional(v.string()),
      emotion: v.optional(v.string()),
    })),
  })
    .index("by_timestamp", ["timestamp"])
    .index("by_session", ["sessionId", "timestamp"]),

  /**
   * Visual Memory (Snapshots)
   * -------------------------
   * Stores descriptions and analysis of visual inputs.
   * We don't store raw images, just the AI's understanding of them.
   */
  visualMemories: defineTable({
    // AI-generated description of what was seen
    description: v.string(),
    
    // Objects/entities detected
    entities: v.array(v.string()),
    
    // Embedding for semantic search
    embedding: v.optional(v.array(v.float64())),
    
    // When this was captured
    timestamp: v.number(),
    
    // Location context if available
    location: v.optional(v.string()),
  })
    .index("by_timestamp", ["timestamp"]),

  /**
   * User Profile
   * ------------
   * Aggregated user preferences and learned behaviors.
   */
  userProfile: defineTable({
    key: v.string(),      // e.g., "preferred_name", "timezone", "interests"
    value: v.string(),    // The value
    confidence: v.number(), // How confident we are (0-1)
    updatedAt: v.number(),
  })
    .index("by_key", ["key"]),
});
