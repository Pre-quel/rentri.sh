import { pastes, users, type User, type InsertUser, type Paste, type InsertPaste } from "@shared/schema";
import { nanoid } from "nanoid";

export interface IStorage {
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getPaste(slug: string): Promise<Paste | undefined>;
  createPaste(paste: InsertPaste): Promise<Paste>;
  getAllPastes(): Promise<Paste[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private pastes: Map<string, Paste>;
  private currentUserId: number;
  private currentPasteId: number;

  constructor() {
    this.users = new Map();
    this.pastes = new Map();
    this.currentUserId = 1;
    this.currentPasteId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getPaste(slug: string): Promise<Paste | undefined> {
    return this.pastes.get(slug);
  }

  async createPaste(insertPaste: InsertPaste): Promise<Paste> {
    const id = this.currentPasteId++;
    const slug = nanoid(8);
    const paste: Paste = {
      id,
      slug,
      title: insertPaste.title || null,
      content: insertPaste.content,
      createdAt: new Date(),
    };
    this.pastes.set(slug, paste);
    return paste;
  }

  async getAllPastes(): Promise<Paste[]> {
    return Array.from(this.pastes.values());
  }
}

export const storage = new MemStorage();
