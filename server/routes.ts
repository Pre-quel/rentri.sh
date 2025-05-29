import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPasteSchema, updatePasteSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Create a new paste
  app.post("/api/pastes", async (req, res) => {
    try {
      const validatedData = insertPasteSchema.parse(req.body);
      
      // Check if custom slug already exists
      if (validatedData.slug) {
        const existingPaste = await storage.getPaste(validatedData.slug);
        if (existingPaste) {
          res.status(400).json({ message: "Custom URL already exists. Please choose a different one." });
          return;
        }
      }
      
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

  // Update an existing paste
  app.put("/api/pastes/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      const validatedData = updatePasteSchema.parse(req.body);
      const { editCode, ...updateData } = validatedData;
      
      const updatedPaste = await storage.updatePaste(slug, updateData, editCode);
      
      if (!updatedPaste) {
        res.status(403).json({ message: "Invalid edit code or paste not found" });
        return;
      }
      
      res.json(updatedPaste);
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
      
      // Don't expose edit code in the response, but indicate if it exists
      const { editCode, ...pasteWithoutEditCode } = paste;
      res.json({
        ...pasteWithoutEditCode,
        hasEditCode: !!editCode
      });
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get all pastes (for development/testing)
  app.get("/api/pastes", async (req, res) => {
    try {
      const pastes = await storage.getAllPastes();
      // Don't expose edit codes, but indicate if they exist
      const pastesWithoutEditCodes = pastes.map(({ editCode, ...paste }) => ({
        ...paste,
        hasEditCode: !!editCode
      }));
      res.json(pastesWithoutEditCodes);
    } catch (error) {
      res.status(500).json({ message: "Internal server error" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
