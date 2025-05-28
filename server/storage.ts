import { users, pastes, type User, type InsertUser, type Paste, type InsertPaste } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getPaste(slug: string): Promise<Paste | undefined>;
  createPaste(paste: InsertPaste): Promise<Paste>;
  getAllPastes(): Promise<Paste[]>;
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
    return paste || undefined;
  }

  async createPaste(insertPaste: InsertPaste): Promise<Paste> {
    const slug = nanoid(8);
    const [paste] = await db
      .insert(pastes)
      .values({
        ...insertPaste,
        slug,
      })
      .returning();
    return paste;
  }

  async getAllPastes(): Promise<Paste[]> {
    return await db.select().from(pastes).orderBy(pastes.createdAt);
  }
}

export const storage = new DatabaseStorage();
