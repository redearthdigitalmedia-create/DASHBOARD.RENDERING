import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema } from "@shared/schema";
import { z } from "zod";
import { exportRoutes } from "./routes/export";
import { testExportRoutes } from "./routes/test-export";
import { testNowRoutes } from "./routes/test-now";
import { debugSheetsRoutes } from "./routes/debug-sheets";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all projects
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getAllProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // Get project by ID
  app.get("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  // Create new project
  app.post("/api/projects", async (req, res) => {
    try {
      const { isMultipleAssets, jobTypeEntries, ...projectData } = req.body;
      
      if (isMultipleAssets && jobTypeEntries && Array.isArray(jobTypeEntries)) {
        // Handle multiple assets creation
        const baseProject = insertProjectSchema.omit({ 
          jobType: true, 
          jobTypeOption: true, 
          jobTypeOptionDetail: true
        }).parse(projectData);
        
        // Auto-populate dates for base project
        if (baseProject.projectStatus === "MODELING_WORKING" && !baseProject.projectStartDate) {
          baseProject.projectStartDate = new Date().toISOString().split('T')[0];
        }
        if ((baseProject.projectStatus === "INVOICE_SENT" || baseProject.projectStatus === "COMPLETE") && !baseProject.actualDelivery) {
          baseProject.actualDelivery = new Date().toISOString().split('T')[0];
        }
        
        const projects = await storage.createMultipleProjects(baseProject, jobTypeEntries);
        res.status(201).json(projects);
      } else {
        // Handle single project creation
        const validatedData = insertProjectSchema.parse(projectData);
        
        // Auto-populate project start date if status is MODELING_WORKING
        if (validatedData.projectStatus === 'MODELING_WORKING' && !validatedData.projectStartDate) {
          validatedData.projectStartDate = new Date().toISOString().split('T')[0];
        }
        
        // Auto-populate actual delivery date if status is INVOICE_SENT or COMPLETE
        if ((validatedData.projectStatus === 'INVOICE_SENT' || validatedData.projectStatus === 'COMPLETE') && !validatedData.actualDelivery) {
          validatedData.actualDelivery = new Date().toISOString().split('T')[0];
        }

        const project = await storage.createProject(validatedData);
        res.status(201).json(project);
      }
    } catch (error) {
      console.error("Error creating project:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid project data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  // Update project
  app.put("/api/projects/:id", async (req, res) => {
    try {
      const existingProject = await storage.getProject(req.params.id);
      if (!existingProject) {
        return res.status(404).json({ message: "Project not found" });
      }

      const projectData = insertProjectSchema.partial().parse(req.body);
      
      // Auto-populate project start date if status changes to MODELING_WORKING and not already set
      if (projectData.projectStatus === 'MODELING_WORKING' && !existingProject.projectStartDate) {
        projectData.projectStartDate = new Date().toISOString().split('T')[0];
      }
      
      // Auto-populate actual delivery date if status changes to INVOICE_SENT or COMPLETE and not already set
      if ((projectData.projectStatus === 'INVOICE_SENT' || projectData.projectStatus === 'COMPLETE') && !existingProject.actualDelivery) {
        projectData.actualDelivery = new Date().toISOString().split('T')[0];
      }

      const updatedProject = await storage.updateProject(req.params.id, projectData);
      res.json(updatedProject);
    } catch (error) {
      console.error("Error updating project:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid project data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  // Delete project
  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      await storage.deleteProject(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Get projects by date range (for reports)
  app.get("/api/projects/reports/date-range", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "Start date and end date are required" });
      }

      const projects = await storage.getProjectsByDateRange(
        startDate as string, 
        endDate as string
      );
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects by date range:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // Get projects by status
  app.get("/api/projects/status/:status", async (req, res) => {
    try {
      const projects = await storage.getProjectsByStatus(req.params.status);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects by status:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  // Export routes
  app.use("/api", exportRoutes);
  app.use("/api", testExportRoutes);
  app.use("/api", testNowRoutes);
  app.use("/api", debugSheetsRoutes);

  const httpServer = createServer(app);
  return httpServer;
}
