import { users, pastes, type User, type InsertUser, type Paste, type InsertPaste } from "@shared/schema";
import { db } from "./db";
import { eq, lt } from "drizzle-orm";
import { nanoid } from "nanoid";
import { encryptContentServer, decryptContentServer } from "./crypto";
import crypto from "crypto";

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

// Timing-safe string comparison to prevent timing attacks
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  
  return crypto.timingSafeEqual(bufA, bufB);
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
    
    // Decrypt server-encrypted content before returning
    let decryptedPaste = { ...paste };
    if (paste.isEncrypted && paste.encryptionType === 'server') {
      try {
        // Decrypt content
        const decryptedContent = decryptContentServer({
          encryptedContent: paste.content,
          iv: paste.encryptionIv!,
          salt: paste.encryptionSalt!
        });
        
        if (decryptedContent) {
          decryptedPaste.content = decryptedContent;
        }
        
        // Decrypt title if it exists
        if (paste.title) {
          const decryptedTitle = decryptContentServer({
            encryptedContent: paste.title,
            iv: paste.encryptionIv!,
            salt: paste.encryptionSalt!
          });
          
          if (decryptedTitle) {
            decryptedPaste.title = decryptedTitle;
          }
        }
      } catch (error) {
        console.error('Failed to decrypt server-encrypted paste:', error);
        // Return the paste as-is if decryption fails
      }
    }
    
    // Increment view count
    await db.update(pastes)
      .set({ viewCount: paste.viewCount + 1 })
      .where(eq(pastes.slug, slug));
    
    return { ...decryptedPaste, viewCount: paste.viewCount + 1 };
  }

  async createPaste(insertPaste: InsertPaste): Promise<Paste> {
    const slug = insertPaste.slug || nanoid(8);
    
    let pasteData = { ...insertPaste, slug };
    
    // Handle server-side encryption
    if (insertPaste.isEncrypted && insertPaste.encryptionType === 'server') {
      try {
        // Encrypt content
        const encryptedContent = encryptContentServer(insertPaste.content);
        pasteData.content = encryptedContent.encryptedContent;
        pasteData.encryptionIv = encryptedContent.iv;
        pasteData.encryptionSalt = encryptedContent.salt;
        
        // Encrypt title if it exists
        if (insertPaste.title) {
          const encryptedTitle = encryptContentServer(insertPaste.title);
          pasteData.title = encryptedTitle.encryptedContent;
        }
      } catch (error) {
        console.error('Failed to encrypt paste:', error);
        throw new Error('Encryption failed');
      }
    }
    
    const [paste] = await db
      .insert(pastes)
      .values(pasteData)
      .returning();
    return paste;
  }

  async updatePaste(slug: string, updateData: Partial<Paste>, editCode: string): Promise<Paste | null> {
    // First verify the edit code
    const [existingPaste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    
    if (!existingPaste || !existingPaste.editCode || !timingSafeEqual(existingPaste.editCode, editCode)) {
      return null; // Invalid edit code or paste doesn't exist/isn't editable
    }

    let finalUpdateData = { ...updateData };
    
    // Handle server-side encryption for updates
    if (existingPaste.isEncrypted && existingPaste.encryptionType === 'server') {
      try {
        // Encrypt content if provided
        if (updateData.content) {
          const encryptedContent = encryptContentServer(updateData.content);
          finalUpdateData.content = encryptedContent.encryptedContent;
        }
        
        // Encrypt title if provided
        if (updateData.title) {
          const encryptedTitle = encryptContentServer(updateData.title);
          finalUpdateData.title = encryptedTitle.encryptedContent;
        }
      } catch (error) {
        console.error('Failed to encrypt updated paste:', error);
        throw new Error('Encryption failed during update');
      }
    }

    const [updatedPaste] = await db
      .update(pastes)
      .set({
        ...finalUpdateData,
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
