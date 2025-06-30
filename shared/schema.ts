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
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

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
  title: z.string().optional(),
  content: z.string().min(1, "Content is required"),
  slug: z.string().min(4, "Custom URL must be at least 4 characters").optional(),
  editCode: z.string().min(4, "Edit code must be at least 4 characters").optional(),
  isEncrypted: z.boolean().default(false).optional(),
  encryptionType: z.enum(["client", "server"]).optional(),
  encryptionIv: z.string().optional(),
  encryptionSalt: z.string().optional(),
  expiresAt: z.string().transform((val) => val ? new Date(val) : undefined).optional(),
  maxViews: z.number().positive().optional(),
});

export const updatePasteSchema = createInsertSchema(pastes).pick({
  title: true,
  content: true,
}).extend({
  title: z.string().optional(),
  content: z.string().min(1, "Content is required"),
  editCode: z.string().min(4, "Edit code is required"),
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
