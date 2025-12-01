/**
 * Reflexes - Fast Database Functions
 * ====================================
 * Quick reactive functions for memory operations.
 * These are the "reflexes" - fast, automatic responses.
 */

import { v } from "convex/values";
import { Doc, Id } from "./_generated/dataModel";
import { action, internalQuery, mutation, query } from "./_generated/server";

// ============================================
// MEMORY OPERATIONS (Long-term Storage)
// ============================================

/**
 * Store a new memory with embedding
 */
export const storeMemory = mutation({
  args: {
    content: v.string(),
    embedding: v.array(v.float64()),
    category: v.optional(v.string()),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    
    return await ctx.db.insert("memories", {
      content: args.content,
      embedding: args.embedding,
      createdAt: now,
      lastAccessed: now,
      strength: 1.0, // New memories start at full strength
      category: args.category,
      source: args.source,
    });
  },
});

/**
 * Search memories by semantic similarity
 */
export const searchMemories = query({
  args: {
    embedding: v.array(v.float64()),
    limit: v.optional(v.number()),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 5;
    
    let results;
    if (args.category) {
      results = await ctx.db
        .query("memories")
        .withIndex("by_category", (q) =>
          q.eq("category", args.category)
        )
        .order("desc")
        .take(limit);
    } else {
      // Use vector search
      results = await ctx.db
        .query("memories")
        .order("desc")
        .take(limit);
    }
    
    return results;
  },
});

/**
 * Get a memory by ID (internal helper)
 */
export const getMemoryById = internalQuery({
  args: {
    id: v.id("memories"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

/**
 * Vector search for relevant memories
 */
export const vectorSearchMemories = action({
  args: {
    embedding: v.array(v.float64()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Array<(Doc<"memories"> & { score: number }) | null>> => {
    const results = await ctx.vectorSearch("memories", "by_embedding", {
      vector: args.embedding,
      limit: args.limit ?? 5,
    });
    
    // Fetch full documents using the internal query
    const { internal } = await import("./_generated/api");
    const memories = await Promise.all(
      results.map(async (result) => {
        const doc = await ctx.runQuery(internal.reflexes.getMemoryById, {
          id: result._id as Id<"memories">,
        });
        if (!doc) return null;
        return { ...doc, score: result._score };
      })
    );
    
    return memories;
  },
});

/**
 * Reinforce a memory (update last accessed time & strength)
 */
export const reinforceMemory = mutation({
  args: {
    memoryId: v.id("memories"),
  },
  handler: async (ctx, args) => {
    const memory = await ctx.db.get(args.memoryId);
    if (!memory) return null;
    
    // Reinforce: boost strength slightly, cap at 1.0
    const newStrength = Math.min(1.0, memory.strength + 0.1);
    
    await ctx.db.patch(args.memoryId, {
      lastAccessed: Date.now(),
      strength: newStrength,
    });
    
    return true;
  },
});

// ============================================
// CONVERSATION LOG OPERATIONS (Short-term)
// ============================================

/**
 * Log a conversation message
 */
export const logMessage = mutation({
  args: {
    role: v.string(),
    text: v.string(),
    sessionId: v.optional(v.string()),
    metadata: v.optional(v.object({
      hasImage: v.optional(v.boolean()),
      imageDescription: v.optional(v.string()),
      emotion: v.optional(v.string()),
    })),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("logs", {
      role: args.role,
      text: args.text,
      timestamp: Date.now(),
      sessionId: args.sessionId,
      metadata: args.metadata,
    });
  },
});

/**
 * Get recent conversation history
 */
export const getRecentLogs = query({
  args: {
    limit: v.optional(v.number()),
    sessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 20;
    
    if (args.sessionId) {
      return await ctx.db
        .query("logs")
        .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
        .order("desc")
        .take(limit);
    }
    
    return await ctx.db
      .query("logs")
      .withIndex("by_timestamp")
      .order("desc")
      .take(limit);
  },
});

/**
 * Clear old logs (cleanup)
 */
export const clearOldLogs = mutation({
  args: {
    olderThanMs: v.number(), // Delete logs older than this many milliseconds
  },
  handler: async (ctx, args) => {
    const cutoff = Date.now() - args.olderThanMs;
    
    const oldLogs = await ctx.db
      .query("logs")
      .withIndex("by_timestamp")
      .filter((q) => q.lt(q.field("timestamp"), cutoff))
      .collect();
    
    for (const log of oldLogs) {
      await ctx.db.delete(log._id);
    }
    
    return oldLogs.length;
  },
});

// ============================================
// VISUAL MEMORY OPERATIONS
// ============================================

/**
 * Store a visual memory
 */
export const storeVisualMemory = mutation({
  args: {
    description: v.string(),
    entities: v.array(v.string()),
    embedding: v.optional(v.array(v.float64())),
    location: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("visualMemories", {
      description: args.description,
      entities: args.entities,
      embedding: args.embedding,
      timestamp: Date.now(),
      location: args.location,
    });
  },
});

/**
 * Get recent visual memories
 */
export const getRecentVisuals = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = args.limit ?? 10;
    
    return await ctx.db
      .query("visualMemories")
      .withIndex("by_timestamp")
      .order("desc")
      .take(limit);
  },
});

// ============================================
// USER PROFILE OPERATIONS
// ============================================

/**
 * Set a user profile value
 */
export const setProfileValue = mutation({
  args: {
    key: v.string(),
    value: v.string(),
    confidence: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Check if key exists
    const existing = await ctx.db
      .query("userProfile")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    
    if (existing) {
      await ctx.db.patch(existing._id, {
        value: args.value,
        confidence: args.confidence ?? existing.confidence,
        updatedAt: Date.now(),
      });
      return existing._id;
    }
    
    return await ctx.db.insert("userProfile", {
      key: args.key,
      value: args.value,
      confidence: args.confidence ?? 0.5,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Get a user profile value
 */
export const getProfileValue = query({
  args: {
    key: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("userProfile")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
  },
});

/**
 * Get all user profile values
 */
export const getFullProfile = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("userProfile").collect();
  },
});
