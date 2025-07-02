import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const pastes = pgTable("pastes", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title"), // Encrypted if paste is encrypted
  content: text("content").notNull(), // Always encrypted
  editCode: text("edit_code"),
  // Encryption metadata
  isEncrypted: boolean("is_encrypted").default(false).notNull(),
  encryptionType: text("encryption_type"), // "client" or "server"
  encryptionIv: text("encryption_iv"), // Initialization vector for AES
  encryptionSalt: text("encryption_salt"), // Salt for key derivation  
  // Security features
  expiresAt: timestamp("expires_at"), // Auto-delete after this time
  maxViews: integer("max_views"), // Auto-delete after this many views
  viewCount: integer("view_count").default(0).notNull(),
  // Version control
  currentVersionId: integer("current_version_id"),
  versionCount: integer("version_count").default(1).notNull(),
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pasteVersions = pgTable("paste_versions", {
  id: serial("id").primaryKey(),
  pasteId: integer("paste_id").notNull().references(() => pastes.id, { onDelete: "cascade" }),
  versionNumber: integer("version_number").notNull(),
  title: text("title"), // Encrypted if paste is encrypted
  content: text("content").notNull(), // Version content
  // Encryption metadata (inherited from parent paste)
  isEncrypted: boolean("is_encrypted").default(false).notNull(),
  encryptionType: text("encryption_type"),
  encryptionIv: text("encryption_iv"),
  encryptionSalt: text("encryption_salt"),
  // Version metadata
  changeDescription: text("change_description"), // Optional description of changes
  createdAt: timestamp("created_at").defaultNow().notNull(),
  // Composite index for efficient queries
}, (table) => ({
  pasteVersionIdx: { columns: [table.pasteId, table.versionNumber], unique: true },
}));

export const insertPasteSchema = createInsertSchema(pastes).pick({
  title: true,
  content: true,
  slug: true,
  editCode: true,
  isEncrypted: true,
  encryptionType: true,
  encryptionIv: true,
  encryptionSalt: true,
  expiresAt: true,
  maxViews: true,
}).extend({
  title: z.string()
    .max(200, "Title cannot exceed 200 characters")
    .refine(val => !val || !/[<>'"&]/.test(val), "Title contains invalid characters")
    .optional(),
  content: z.string()
    .min(1, "Content is required")
    .max(1024 * 1024, "Content cannot exceed 1MB"), // 1MB limit
  slug: z.string()
    .min(4, "Custom URL must be at least 4 characters")
    .max(50, "Custom URL cannot exceed 50 characters")
    .regex(/^[\w-]+$/, "Custom URL can only contain letters, numbers, hyphens, and underscores")
    .optional(),
  editCode: z.string()
    .min(4, "Edit code must be at least 4 characters")
    .max(100, "Edit code cannot exceed 100 characters")
    .regex(/^[\w-]+$/, "Edit code can only contain letters, numbers, hyphens, and underscores")
    .optional(),
  isEncrypted: z.boolean().default(false).optional(),
  encryptionType: z.enum(["client", "server"]).optional(),
  encryptionIv: z.string()
    .max(100, "Encryption IV too long")
    .regex(/^[A-Za-z0-9+/=]*$/, "Invalid encryption IV format")
    .optional(),
  encryptionSalt: z.string()
    .max(100, "Encryption salt too long") 
    .regex(/^[A-Za-z0-9+/=]*$/, "Invalid encryption salt format")
    .optional(),
  expiresAt: z.string()
    .refine(val => !val || !isNaN(new Date(val).getTime()), "Invalid expiration date")
    .transform((val) => val ? new Date(val) : undefined)
    .optional(),
  maxViews: z.number()
    .positive("Max views must be positive")
    .max(1000000, "Max views cannot exceed 1,000,000")
    .optional(),
});

export const updatePasteSchema = createInsertSchema(pastes).pick({
  title: true,
  content: true,
}).extend({
  title: z.string()
    .max(200, "Title cannot exceed 200 characters")
    .refine(val => !val || !/[<>'"&]/.test(val), "Title contains invalid characters")
    .optional(),
  content: z.string()
    .min(1, "Content is required")
    .max(1024 * 1024, "Content cannot exceed 1MB"), // 1MB limit
  editCode: z.string()
    .min(4, "Edit code is required")
    .max(100, "Edit code cannot exceed 100 characters")
    .regex(/^[\w-]+$/, "Edit code can only contain letters, numbers, hyphens, and underscores"),
});

export type InsertPaste = z.infer<typeof insertPasteSchema>;
export type Paste = typeof pastes.$inferSelect;

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Paste version schemas
export const insertPasteVersionSchema = createInsertSchema(pasteVersions).pick({
  pasteId: true,
  versionNumber: true,
  title: true,
  content: true,
  isEncrypted: true,
  encryptionType: true,
  encryptionIv: true,
  encryptionSalt: true,
  changeDescription: true,
}).extend({
  pasteId: z.number().positive(),
  versionNumber: z.number().positive(),
  title: z.string()
    .max(200, "Title cannot exceed 200 characters")
    .refine(val => !val || !/[<>'"&]/.test(val), "Title contains invalid characters")
    .optional(),
  content: z.string()
    .min(1, "Content is required")
    .max(1024 * 1024, "Content cannot exceed 1MB"),
  isEncrypted: z.boolean().default(false).optional(),
  encryptionType: z.enum(["client", "server"]).optional(),
  encryptionIv: z.string()
    .max(100, "Encryption IV too long")
    .regex(/^[A-Za-z0-9+/=]*$/, "Invalid encryption IV format")
    .optional(),
  encryptionSalt: z.string()
    .max(100, "Encryption salt too long") 
    .regex(/^[A-Za-z0-9+/=]*$/, "Invalid encryption salt format")
    .optional(),
  changeDescription: z.string()
    .max(500, "Change description cannot exceed 500 characters")
    .optional(),
});

export const rollbackVersionSchema = z.object({
  editCode: z.string()
    .min(4, "Edit code is required")
    .max(100, "Edit code cannot exceed 100 characters")
    .regex(/^[\w-]+$/, "Edit code can only contain letters, numbers, hyphens, and underscores"),
  versionNumber: z.number()
    .positive("Version number must be positive")
    .int("Version number must be an integer"),
  changeDescription: z.string()
    .max(500, "Change description cannot exceed 500 characters")
    .optional(),
});

export type InsertPasteVersion = z.infer<typeof insertPasteVersionSchema>;
export type PasteVersion = typeof pasteVersions.$inferSelect;
export type RollbackVersion = z.infer<typeof rollbackVersionSchema>;
