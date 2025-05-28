import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPasteSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Create a new paste
  app.post("/api/pastes", async (req, res) => {
    try {
      const validatedData = insertPasteSchema.parse(req.body);
      const paste = await storage.createPaste(validatedData);
      res.json(paste);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  // Get a paste by slug
  app.get("/api/pastes/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      const paste = await storage.getPaste(slug);
      
      if (!paste) {
        res.status(404).json({ message: "Paste not found" });
        return;
      }
      
      res.json(paste);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get all pastes (for development/testing)
  app.get("/api/pastes", async (req, res) => {
    try {
      const pastes = await storage.getAllPastes();
      res.json(pastes);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
