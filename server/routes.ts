import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertPasteSchema, updatePasteSchema } from "@shared/schema";
import { z } from "zod";
import crypto from "crypto";

// Timing-safe string comparison to prevent timing attacks
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  
  return crypto.timingSafeEqual(bufA, bufB);
}

// Input sanitization helper
function sanitizeInput(input: string): string {
  // Remove potentially dangerous characters
  return input.replace(/[<>'"&]/g, (match) => {
    const replacements: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '&': '&amp;'
    };
    return replacements[match] || match;
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Create a new paste
  app.post("/api/pastes", async (req, res) => {
    try {
      const validatedData = insertPasteSchema.parse(req.body);
      
      // Sanitize title if provided
      if (validatedData.title) {
        validatedData.title = sanitizeInput(validatedData.title);
      }
      
      // Check if custom slug already exists
      if (validatedData.slug) {
        // Sanitize slug to prevent injection
        validatedData.slug = validatedData.slug.replace(/[^\w-]/g, '');
        
        const existingPaste = await storage.getPaste(validatedData.slug);
        if (existingPaste) {
          res.status(400).json({ message: "Custom URL already exists. Please choose a different one." });
          return;
        }
      }
      
      const paste = await storage.createPaste(validatedData);
      
      // Remove sensitive information from response
      const { editCode, ...safeResponse } = paste;
      res.json({
        ...safeResponse,
        hasEditCode: !!editCode
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        console.error('Error creating paste:', error);
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  // Update an existing paste - requires timing-safe edit code verification
  app.put("/api/pastes/:slug", async (req, res) => {
    try {
      const { slug } = req.params;
      const validatedData = updatePasteSchema.parse(req.body);
      const { editCode, ...updateData } = validatedData;
      
      // Sanitize title if provided
      if (updateData.title) {
        updateData.title = sanitizeInput(updateData.title);
      }
      
      // Get paste first to perform timing-safe edit code verification
      const existingPaste = await storage.getPaste(slug);
      if (!existingPaste) {
        res.status(404).json({ message: "Paste not found" });
        return;
      }
      
      // Timing-safe edit code verification
      if (!existingPaste.editCode || !timingSafeEqual(editCode, existingPaste.editCode)) {
        res.status(403).json({ message: "Invalid edit code" });
        return;
      }
      
      const updatedPaste = await storage.updatePaste(slug, updateData, editCode);
      
      if (!updatedPaste) {
        res.status(500).json({ message: "Failed to update paste" });
        return;
      }
      
      // Remove sensitive information from response
      const { editCode: _, ...safeResponse } = updatedPaste;
      res.json({
        ...safeResponse,
        hasEditCode: !!updatedPaste.editCode
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid request data", errors: error.errors });
      } else {
        console.error('Error updating paste:', error);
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

  // SECURITY: Removed the GET /api/pastes endpoint to prevent information disclosure
  // This endpoint was exposing all pastes which violates privacy and security principles
  
  // Health check endpoint (no sensitive information)
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  const httpServer = createServer(app);
  return httpServer;
}
