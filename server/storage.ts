import { 
  users, pastes, pasteVersions, 
  type User, type InsertUser, type Paste, type InsertPaste,
  type PasteVersion, type InsertPasteVersion 
} from "@shared/schema";
import { db } from "./db";
import { eq, lt, desc, and } from "drizzle-orm";
import { nanoid } from "nanoid";
import crypto from "crypto";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getPaste(slug: string): Promise<Paste | undefined>;
  createPaste(paste: InsertPaste): Promise<Paste>;
  updatePaste(slug: string, paste: Partial<Paste>, editCode: string, changeDescription?: string): Promise<Paste | null>;
  getAllPastes(): Promise<Paste[]>;
  cleanupExpiredPastes(): Promise<number>;
  
  // Version management
  getPasteVersions(slug: string, editCode: string): Promise<PasteVersion[]>;
  getPasteVersion(slug: string, versionNumber: number, editCode: string): Promise<PasteVersion | null>;
  rollbackPasteToVersion(slug: string, versionNumber: number, editCode: string, changeDescription?: string): Promise<Paste | null>;
  createPasteVersion(pasteId: number, versionData: Omit<InsertPasteVersion, 'pasteId'>): Promise<PasteVersion>;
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
    // Use a transaction to ensure atomic operations
    return await db.transaction(async (tx) => {
      const [paste] = await tx.select().from(pastes).where(eq(pastes.slug, slug)).for('update');
      
      if (!paste) {
        return undefined;
      }
      
      // Check if paste has expired
      if (paste.expiresAt && new Date() > paste.expiresAt) {
        // Delete expired paste
        await tx.delete(pastes).where(eq(pastes.slug, slug));
        return undefined;
      }
      
      // Check if paste will exceed max views AFTER this view
      if (paste.maxViews && paste.viewCount + 1 > paste.maxViews) {
        // This is the last allowed view - return paste then delete
        await tx.delete(pastes).where(eq(pastes.slug, slug));
        return { ...paste, viewCount: paste.viewCount + 1 };
      }
      
      // Increment view count
      const [updatedPaste] = await tx.update(pastes)
        .set({ viewCount: paste.viewCount + 1 })
        .where(eq(pastes.slug, slug))
        .returning();
      
      return updatedPaste;
    });
  }

  async createPaste(insertPaste: InsertPaste): Promise<Paste> {
    const slug = insertPaste.slug || nanoid(8);
    
    let pasteData = { ...insertPaste, slug, versionCount: 1 };
    
    // Create paste and initial version in a transaction to ensure data consistency
    return await db.transaction(async (tx) => {
      const [paste] = await tx
        .insert(pastes)
        .values(pasteData)
        .returning();

      // Create the initial version (version 1)
      const versionData = {
        pasteId: paste.id,
        versionNumber: 1,
        title: pasteData.title,
        content: pasteData.content,
        isEncrypted: pasteData.isEncrypted,

        encryptionIv: pasteData.encryptionIv,
        encryptionSalt: pasteData.encryptionSalt,
        changeDescription: "Initial version"
      };

      const [version] = await tx
        .insert(pasteVersions)
        .values(versionData)
        .returning();

      // Update paste with current version ID
      await tx
        .update(pastes)
        .set({ currentVersionId: version.id })
        .where(eq(pastes.id, paste.id));

      return { ...paste, currentVersionId: version.id };
    });
  }

  async updatePaste(slug: string, updateData: Partial<Paste>, editCode: string, changeDescription?: string): Promise<Paste | null> {
    // Use transaction to ensure all operations complete atomically
    return await db.transaction(async (tx) => {
      // First verify the edit code with lock
      const [existingPaste] = await tx.select().from(pastes).where(eq(pastes.slug, slug)).for('update');
      
      if (!existingPaste || !existingPaste.editCode || !timingSafeEqual(existingPaste.editCode, editCode)) {
        return null; // Invalid edit code or paste doesn't exist/isn't editable
      }

      let finalUpdateData = { ...updateData };

      // Increment version count and update paste
      const newVersionNumber = existingPaste.versionCount + 1;
      
      const [updatedPaste] = await tx
        .update(pastes)
        .set({
          ...finalUpdateData,
          versionCount: newVersionNumber,
          updatedAt: new Date(),
        })
        .where(eq(pastes.slug, slug))
        .returning();

      if (!updatedPaste) {
        return null;
      }

      // Create a new version entry
      const versionData = {
        pasteId: updatedPaste.id,
        versionNumber: newVersionNumber,
        title: finalUpdateData.title || existingPaste.title,
        content: finalUpdateData.content || existingPaste.content,
        isEncrypted: existingPaste.isEncrypted,

        encryptionIv: finalUpdateData.encryptionIv || existingPaste.encryptionIv,
        encryptionSalt: finalUpdateData.encryptionSalt || existingPaste.encryptionSalt,
        changeDescription: changeDescription || "Content updated"
      };

      const [newVersion] = await tx
        .insert(pasteVersions)
        .values(versionData)
        .returning();

      // Update paste with new current version ID
      await tx
        .update(pastes)
        .set({ currentVersionId: newVersion.id })
        .where(eq(pastes.id, updatedPaste.id));

      return { ...updatedPaste, currentVersionId: newVersion.id };
    });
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

  // Version management methods
  async getPasteVersions(slug: string, editCode: string): Promise<PasteVersion[]> {
    // First verify edit code and get paste
    const [paste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    
    if (!paste || !paste.editCode || !timingSafeEqual(paste.editCode, editCode)) {
      return [];
    }

    // Get all versions for this paste
    const versions = await db
      .select()
      .from(pasteVersions)
      .where(eq(pasteVersions.pasteId, paste.id))
      .orderBy(desc(pasteVersions.versionNumber));

    return versions;
  }

  async getPasteVersion(slug: string, versionNumber: number, editCode: string): Promise<PasteVersion | null> {
    // First verify edit code and get paste
    const [paste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    
    if (!paste || !paste.editCode || !timingSafeEqual(paste.editCode, editCode)) {
      return null;
    }

    // Get specific version
    const [version] = await db
      .select()
      .from(pasteVersions)
      .where(and(
        eq(pasteVersions.pasteId, paste.id),
        eq(pasteVersions.versionNumber, versionNumber)
      ));

    if (!version) {
      return null;
    }

    return version;
  }

  async rollbackPasteToVersion(slug: string, versionNumber: number, editCode: string, changeDescription?: string): Promise<Paste | null> {
    // Get the version to rollback to
    const version = await this.getPasteVersion(slug, versionNumber, editCode);
    if (!version) {
      return null;
    }

    // Get current paste
    const [currentPaste] = await db.select().from(pastes).where(eq(pastes.slug, slug));
    if (!currentPaste) {
      return null;
    }

    // Create new version with rollback content
    const newVersionNumber = currentPaste.versionCount + 1;
    
    let rollbackContent = version.content;
    let rollbackTitle = version.title;
    let encryptionIv = version.encryptionIv;
    let encryptionSalt = version.encryptionSalt;



    // Update paste with rollback content
    const [updatedPaste] = await db
      .update(pastes)
      .set({
        title: rollbackTitle,
        content: rollbackContent,
        encryptionIv,
        encryptionSalt,
        versionCount: newVersionNumber,
        updatedAt: new Date(),
      })
      .where(eq(pastes.slug, slug))
      .returning();

    if (!updatedPaste) {
      return null;
    }

    // Create version entry for the rollback
    const rollbackVersionData = {
      pasteId: updatedPaste.id,
      versionNumber: newVersionNumber,
      title: rollbackTitle,
      content: rollbackContent,
      isEncrypted: currentPaste.isEncrypted,

      encryptionIv,
      encryptionSalt,
      changeDescription: changeDescription || `Rolled back to version ${versionNumber}`
    };

    const [newVersion] = await db
      .insert(pasteVersions)
      .values(rollbackVersionData)
      .returning();

    // Update current version ID
    await db
      .update(pastes)
      .set({ currentVersionId: newVersion.id })
      .where(eq(pastes.id, updatedPaste.id));

    return { ...updatedPaste, currentVersionId: newVersion.id };
  }

  async createPasteVersion(pasteId: number, versionData: Omit<InsertPasteVersion, 'pasteId'>): Promise<PasteVersion> {
    const [version] = await db
      .insert(pasteVersions)
      .values({ ...versionData, pasteId })
      .returning();
    return version;
  }
}

export const storage = new DatabaseStorage();
