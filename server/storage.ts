import { users, pastes, type User, type InsertUser, type Paste, type InsertPaste } from "@shared/schema";
import { db } from "./db";
import { eq, lt } from "drizzle-orm";
import { nanoid } from "nanoid";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getPaste(slug: string): Promise<Paste | undefined>;
  createPaste(paste: InsertPaste): Promise<Paste>;
  updatePaste(slug: string, paste: Partial<Paste>, editCode: string): Promise<Paste | null>;
  getAllPastes(): Promise<Paste[]>;
  cleanupExpiredPastes(): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getPaste(slug: string): Promise<Paste | undefined> {
    const [paste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    
    if (!paste) {
      return undefined;
    }
    
    // Check if paste has expired
    if (paste.expiresAt && new Date() > paste.expiresAt) {
      // Delete expired paste
      await db.delete(pastes).where(eq(pastes.slug, slug));
      return undefined;
    }
    
    // Check if paste has exceeded max views
    if (paste.maxViews && paste.viewCount >= paste.maxViews) {
      // Delete paste that exceeded view limit
      await db.delete(pastes).where(eq(pastes.slug, slug));
      return undefined;
    }
    
    // Increment view count for non-encrypted pastes or when accessing with password
    await db.update(pastes)
      .set({ viewCount: paste.viewCount + 1 })
      .where(eq(pastes.slug, slug));
    
    return { ...paste, viewCount: paste.viewCount + 1 };
  }

  async createPaste(insertPaste: InsertPaste): Promise<Paste> {
    const slug = insertPaste.slug || nanoid(8);
    const [paste] = await db
      .insert(pastes)
      .values({
        ...insertPaste,
        slug,
      })
      .returning();
    return paste;
  }

  async updatePaste(slug: string, updateData: Partial<Paste>, editCode: string): Promise<Paste | null> {
    // First verify the edit code
    const [existingPaste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    
    if (!existingPaste || !existingPaste.editCode || existingPaste.editCode !== editCode) {
      return null; // Invalid edit code or paste doesn't exist/isn't editable
    }

    const [updatedPaste] = await db
      .update(pastes)
      .set({
        ...updateData,
        updatedAt: new Date(),
      })
      .where(eq(pastes.slug, slug))
      .returning();
    
    return updatedPaste;
  }

  async getAllPastes(): Promise<Paste[]> {
    return await db.select().from(pastes).orderBy(pastes.createdAt);
  }

  async cleanupExpiredPastes(): Promise<number> {
    const now = new Date();
    const result = await db.delete(pastes)
      .where(lt(pastes.expiresAt, now));
    return result.rowCount || 0;
  }
}

export const storage = new DatabaseStorage();
