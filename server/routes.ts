import type { Express } from "express";
import express from "express";
import path from "path";
import { createServer, type Server } from "http";
import multer from "multer";
import * as XLSX from "xlsx";
import { storage } from "./storage";
import { insertProjectSchema } from "@shared/schema";
import { z } from "zod";
import { exportRoutes } from "./routes/export";
import { testExportRoutes } from "./routes/test-export";
import { testNowRoutes } from "./routes/test-now";
import { debugSheetsRoutes } from "./routes/debug-sheets";
import { documentRoutes } from "./routes/document-routes";
import { triggerDailyBackupIfNeeded } from "./backup-service";
import { WebSocketServer, WebSocket } from "ws";

// Global broadcast function for real-time updates
let globalBroadcastUpdate: ((type: string, data: any) => void) | null = null;

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
      'text/csv' // .csv
    ];
    if (allowedTypes.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel and CSV files are allowed.'));
    }
  }
});

// Helper function to process alternative Excel format
async function processAlternativeFormat(altData: Record<string, any>[], res: any, storage: any) {
  try {
    const columnMappings = {
      orderNumber: ['order number', 'order_number', 'order', 'ordernumber'],
      clientName: ['client name', 'client_name', 'client', 'clientname'],
      contactName: ['contact name', 'contact_name', 'contact', 'contactname'],
      projectName: ['project name', 'project_name', 'project', 'projectname'],
      jobType: ['job type', 'job_type', 'jobtype', 'type'],
      projectManager: ['project manager', 'project_manager', 'manager', 'projectmanager'],
      projectStatus: ['project status', 'project_status', 'status', 'projectstatus'],
      projectQuote: ['project quote', 'project_quote', 'quote', 'projectquote'],
      productionCost: ['production cost', 'production_cost', 'vendor cost', 'vendor_cost', 'cost'],
      projectStartDate: ['project start date', 'project_start_date', 'start date', 'start_date', 'startdate'],
      actualDelivery: ['actual delivery', 'actual_delivery', 'delivery date', 'delivery_date', 'delivered'],
      jobTypeOption: ['job type option', 'job_type_option', 'option'],
      jobTypeOptionDetail: ['job type option detail', 'job_type_option_detail', 'detail'],
      vendor: ['vendor'],
      projectDetails: ['project details', 'details', 'notes']
    };

    // Find column headers (case insensitive)
    const firstRow = altData[0];
    const headerMapping: Record<string, string> = {};
    
    for (const [field, possibleHeaders] of Object.entries(columnMappings)) {
      for (const header of Object.keys(firstRow)) {
        if (possibleHeaders.includes(header.toLowerCase().trim())) {
          headerMapping[field] = header;
          break;
        }
      }
    }

    // Validate required fields
    const requiredFields = ['clientName', 'jobType', 'projectManager', 'projectStatus'];
    const missingFields = requiredFields.filter(field => !headerMapping[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required columns: ${missingFields.join(', ')}. Available columns: ${Object.keys(firstRow).join(', ')}`,
      });
    }

    let importedCount = 0;
    const errors: string[] = [];

    // Get existing projects to find the highest order number
    const existingProjects = await storage.getAllProjects();
    const existingOrderNumbers = existingProjects
      .map(p => p.orderNumber)
      .filter(orderNum => orderNum.match(/^ORD-\d+$/))
      .map(orderNum => parseInt(orderNum.replace('ORD-', '')))
      .filter(num => !isNaN(num));
    
    let nextOrderNumber = existingOrderNumbers.length > 0 
      ? Math.max(...existingOrderNumbers) + 1 
      : 1;

    // Process each row
    for (let i = 0; i < altData.length; i++) {
      const row = altData[i];
      const rowNum = i + 1;
      
      try {
        // Map the data
        const projectData: any = {};
        
        for (const [field, header] of Object.entries(headerMapping)) {
          const value = row[header];
          if (value !== undefined && value !== "" && String(value).trim() !== "") {
            // Handle special field transformations
            if (field === 'projectQuote' || field === 'productionCost') {
              const numValue = typeof value === 'string' 
                ? parseFloat(value.replace(/[,$\s]/g, ''))
                : parseFloat(value);
              if (!isNaN(numValue)) {
                projectData[field] = numValue;
              }
            } else if (field === 'projectStartDate' || field === 'actualDelivery') {
              const stringValue = String(value).trim();
              if (stringValue) {
                const date = new Date(stringValue);
                if (!isNaN(date.getTime())) {
                  projectData[field] = date.toISOString().split('T')[0];
                }
              }
            } else {
              projectData[field] = String(value).trim();
            }
          }
        }

        // Generate order number if missing or empty
        if (!projectData.orderNumber || String(projectData.orderNumber).trim() === '') {
          projectData.orderNumber = `ORD-${String(nextOrderNumber).padStart(4, '0')}`;
          nextOrderNumber++;
          console.log(`Generated order number: ${projectData.orderNumber} for row ${rowNum}`);
        }

        // Add required default values if missing
        if (!projectData.entryDate) {
          projectData.entryDate = new Date().toISOString().split('T')[0];
        }
        if (!projectData.contactName) projectData.contactName = 'N/A';
        if (!projectData.projectName) projectData.projectName = 'Imported Project';

        // Convert numeric values to strings as expected by schema
        if (projectData.projectQuote && typeof projectData.projectQuote === 'number') {
          projectData.projectQuote = projectData.projectQuote.toString();
        }
        if (projectData.productionCost && typeof projectData.productionCost === 'number') {
          projectData.productionCost = projectData.productionCost.toString();
        }

        // Validate against schema
        const importSchema = insertProjectSchema.extend({
          orderNumber: z.string()
        });
        const validatedData = importSchema.parse(projectData);
        
        // Auto-populate dates based on status
        if (validatedData.projectStatus === 'MODELING_WORKING' && !validatedData.projectStartDate) {
          validatedData.projectStartDate = new Date().toISOString().split('T')[0];
        }
        if (validatedData.projectStatus === 'COMPLETE_PAID' && !validatedData.actualDelivery) {
          validatedData.actualDelivery = new Date().toISOString().split('T')[0];
        }

        // Check if project exists and update or create
        const existingProject = existingProjects.find(p => p.orderNumber === validatedData.orderNumber);
        
        if (existingProject) {
          await storage.updateProject(existingProject.id, validatedData);
        } else {
          await storage.createProject(validatedData);
        }
        
        importedCount++;
      } catch (error) {
        const errorMsg = `Row ${rowNum}: ${error instanceof Error ? error.message : 'Invalid data'}`;
        errors.push(errorMsg);
        if (errors.length > 20) break; // Limit error reporting
      }
    }

    return res.json({
      success: true,
      message: `Successfully processed ${importedCount} projects from ${altData.length} rows`,
      imported: importedCount,
      errors: errors.length > 0 ? errors.slice(0, 10) : undefined
    });

  } catch (error) {
    console.error("Alternative format processing error:", error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to process Excel file"
    });
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Serve attached assets statically for thumbnails
  app.use('/attached_assets', express.static(path.join(process.cwd(), 'attached_assets')));
  // Get all projects
  app.get("/api/projects", async (req, res) => {
    try {
      // First app open of the day triggers an automatic backup email (non-blocking)
      triggerDailyBackupIfNeeded();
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
        if (baseProject.projectStatus === "COMPLETE_PAID" && !baseProject.actualDelivery) {
          baseProject.actualDelivery = new Date().toISOString().split('T')[0];
        }
        
        const projects = await storage.createMultipleProjects(baseProject, jobTypeEntries);
        
        // Broadcast new projects to all connected clients
        if (globalBroadcastUpdate) {
          globalBroadcastUpdate('projects_created', projects);
        }
        
        res.status(201).json(projects);
      } else {
        // Handle single project creation
        const validatedData = insertProjectSchema.parse(projectData);
        
        // Auto-populate project start date if status is MODELING_WORKING
        if (validatedData.projectStatus === 'MODELING_WORKING' && !validatedData.projectStartDate) {
          validatedData.projectStartDate = new Date().toISOString().split('T')[0];
        }
        
        // Auto-populate actual delivery date if status is COMPLETE_PAID
        if (validatedData.projectStatus === 'COMPLETE_PAID' && !validatedData.actualDelivery) {
          validatedData.actualDelivery = new Date().toISOString().split('T')[0];
        }

        const project = await storage.createProject(validatedData);
        
        // Broadcast new project to all connected clients
        if (globalBroadcastUpdate) {
          globalBroadcastUpdate('project_created', project);
        }
        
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
      
      // Auto-populate actual delivery date if status changes TO COMPLETE_PAID (regardless of existing date)
      if (projectData.projectStatus === 'COMPLETE_PAID' && existingProject.projectStatus !== 'COMPLETE_PAID') {
        projectData.actualDelivery = new Date().toISOString().split('T')[0];
      }

      const updatedProject = await storage.updateProject(req.params.id, projectData);
      
      // Broadcast project update to all connected clients
      if (globalBroadcastUpdate) {
        globalBroadcastUpdate('project_updated', updatedProject);
      }
      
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
      
      // Broadcast project deletion to all connected clients
      if (globalBroadcastUpdate) {
        globalBroadcastUpdate('project_deleted', { id: req.params.id });
      }
      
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

  // Helper function to process Excel data with direct column mapping
  async function processExcelData(dataRows: string[][], headers: string[], res: express.Response, storage: any) {
    // Direct column mapping for columns B, C, D, E, H, I, J, K, L, M, N, P, Q, R, S, T
    // Excel columns: A=0, B=1, C=2, D=3, E=4, F=5, G=6, H=7, I=8, J=9, K=10, L=11, M=12, N=13, O=14, P=15, Q=16, R=17, S=18, T=19
    const columnMapping = {
      // Map by column position directly (no headers)
      entryDate: 1,        // Column B
      clientName: 2,       // Column C  
      contactName: 3,      // Column D
      contactEmail: 4,     // Column E (if needed)
      projectManager: 6,   // Column G (MGR column is actually at position 6)
      projectName: 8,      // Column I
      jobType: 9,          // Column J
      jobTypeOption: 10,   // Column K
      jobTypeOptionDetail: 11, // Column L
      projectQuote: 12,    // Column M
      projectStatus: 13,   // Column N
      // Skip column O (14)
      projectStartDate: 15, // Column P
      vendor: 16,          // Column Q
      productionCost: 17,  // Column R
      actualDelivery: 18,  // Column S
      // Additional field could be in T (19) if needed
    };
    
    console.log('Using direct column mapping - no headers needed');
    console.log('Column mapping:', columnMapping);
    
    // No validation needed since we're using direct column positions
    console.log('Using direct column positions for import');

    let importedCount = 0;
    const errors: string[] = [];

    // Get existing projects to find the highest order number for auto-generation
    const existingProjects = await storage.getAllProjects();
    console.log('Existing projects count:', existingProjects.length);
    const existingOrderNumbers = existingProjects
      .map((p: any) => p.orderNumber)
      .filter((orderNum: any) => orderNum.match(/^ORD-\d+$/))
      .map((orderNum: any) => parseInt(orderNum.replace('ORD-', '')))
      .filter((num: any) => !isNaN(num));
    
    let nextOrderNumber = existingOrderNumbers.length > 0 
      ? Math.max(...existingOrderNumbers) + 1 
      : 1;

    console.log('Starting to process', dataRows.length, 'data rows');
    console.log('First few data rows:', dataRows.slice(0, 3).map((row, i) => `Row ${i}: ${JSON.stringify(row.slice(0, 10))}`));
    console.log('First data row example with column mapping:');
    if (dataRows.length > 0) {
      Object.entries(columnMapping).forEach(([field, colIndex]) => {
        console.log(`  ${field} (col ${String.fromCharCode(65 + colIndex)}): "${dataRows[0][colIndex]}"`);
      });
    }

    // Process each data row
    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i];
      const rowNum = i + 2; // +2 because we have header row and 0-indexed
      
      try {
        // Skip empty rows
        if (!row || row.every(cell => !cell || String(cell).trim() === '')) {
          console.log(`Skipping empty row ${rowNum}`);
          continue;
        }
        
        console.log(`Processing row ${rowNum}:`, row.slice(0, 5));
        
        // Map the data using direct column positions
        const projectData: any = {};
        
        for (const [field, colIndex] of Object.entries(columnMapping)) {
          const value = row[colIndex];
          if (value !== undefined && value !== null && String(value).trim() !== "") {
            // Handle special field transformations
            if (field === 'projectQuote' || field === 'productionCost') {
              const numValue = typeof value === 'string' 
                ? parseFloat(value.replace(/[,$\s]/g, ''))
                : parseFloat(value);
              if (!isNaN(numValue)) {
                projectData[field] = numValue;
              }
            } else if (field === 'entryDate' || field === 'projectStartDate' || field === 'actualDelivery') {
              // Handle Excel date numbers or date strings
              let dateValue: Date | null = null;
              if (typeof value === 'number') {
                // Excel date serial number - convert to JS date
                dateValue = new Date((value - 25569) * 86400 * 1000);
              } else {
                const stringValue = String(value).trim();
                if (stringValue) {
                  dateValue = new Date(stringValue);
                }
              }
              if (dateValue && !isNaN(dateValue.getTime())) {
                projectData[field] = dateValue.toISOString().split('T')[0];
              }
            } else if (field === 'jobType') {
              // Normalize job type values
              const jobTypeValue = String(value).trim().toUpperCase();
              if (jobTypeValue.includes('RENDER')) {
                projectData[field] = 'RENDERINGS';
              } else if (jobTypeValue.includes('FLOOR')) {
                projectData[field] = 'FLOORPLANS';
              } else if (jobTypeValue.includes('SITE')) {
                projectData[field] = 'SITE_PLANS';
              } else if (jobTypeValue.includes('VIRTUAL') || jobTypeValue.includes('STAGING')) {
                projectData[field] = 'VIRTUAL_STAGING';
              } else {
                projectData[field] = jobTypeValue;
              }
            } else if (field === 'projectManager') {
              // Normalize manager names
              const mgr = String(value).trim().toUpperCase();
              if (mgr === 'MEGAN' || mgr.includes('MEGAN')) {
                projectData[field] = 'JOHN';
              } else {
                projectData[field] = mgr;
              }
            } else {
              projectData[field] = String(value).trim();
            }
          }
        }

        // Generate order number if missing or empty
        if (!projectData.orderNumber || String(projectData.orderNumber).trim() === '') {
          projectData.orderNumber = `ORD-${String(nextOrderNumber).padStart(4, '0')}`;
          nextOrderNumber++;
          console.log(`Generated order number: ${projectData.orderNumber} for row ${rowNum}`);
        }

        // Add required default values if missing
        if (!projectData.entryDate) {
          projectData.entryDate = new Date().toISOString().split('T')[0];
        }
        if (!projectData.contactName) {
          projectData.contactName = projectData.clientName ? 'N/A' : 'Unknown Contact';
        }
        if (!projectData.projectName) {
          projectData.projectName = projectData.clientName ? `${projectData.clientName} Project` : 'Imported Project';
        }

        // Convert numeric values to strings as expected by schema
        if (projectData.projectQuote && typeof projectData.projectQuote === 'number') {
          projectData.projectQuote = projectData.projectQuote.toString();
        }
        if (projectData.productionCost && typeof projectData.productionCost === 'number') {
          projectData.productionCost = projectData.productionCost.toString();
        }

        // Add orderNumber back since it's required for import
        const importSchema = insertProjectSchema.extend({
          orderNumber: z.string()
        });
        const validatedData = importSchema.parse(projectData);
        
        // Auto-populate dates based on status
        if (validatedData.projectStatus === 'MODELING_WORKING' && !validatedData.projectStartDate) {
          validatedData.projectStartDate = new Date().toISOString().split('T')[0];
        }
        if (validatedData.projectStatus === 'COMPLETE_PAID' && !validatedData.actualDelivery) {
          validatedData.actualDelivery = new Date().toISOString().split('T')[0];
        }

        // Check if project exists and update or create
        const existingProject = existingProjects.find((p: any) => p.orderNumber === validatedData.orderNumber);
        
        if (existingProject) {
          console.log(`Updating existing project: ${validatedData.orderNumber}`);
          await storage.updateProject(existingProject.id, validatedData);
        } else {
          console.log(`Creating new project: ${validatedData.orderNumber} for ${validatedData.clientName}`);
          await storage.createProject(validatedData);
        }
        
        importedCount++;
      } catch (error) {
        const errorMsg = `Row ${rowNum}: ${error instanceof Error ? error.message : 'Invalid data'}`;
        console.error(errorMsg, error);
        errors.push(errorMsg);
        if (errors.length > 20) break; // Limit error reporting
      }
    }

    res.json({
      success: true,
      message: `Successfully processed ${importedCount} projects from ${dataRows.length} rows (using columns B,C,D,E,H,I,J,K,L,M,N,P,Q,R,S,T)`,
      imported: importedCount,
      errors: errors.length > 0 ? errors.slice(0, 10) : undefined
    });
  }

  // Excel Import Route
  app.post("/api/projects/import-excel", upload.single('excel'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ 
          success: false, 
          message: "No file uploaded" 
        });
      }

      // Read the uploaded file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON with better handling of empty cells and headers
      const rawData = XLSX.utils.sheet_to_json(worksheet, { 
        defval: "",
        header: 1,
        raw: false,
        blankrows: false
      }) as string[][];
      
      if (rawData.length < 2) {
        return res.status(400).json({
          success: false,
          message: "File must contain at least a header row and one data row"
        });
      }

      // Debug: Show first few rows
      console.log('Excel file analysis:');
      console.log('Total rows:', rawData.length);
      for (let i = 0; i < Math.min(rawData.length, 10); i++) {
        console.log(`Row ${i}:`, rawData[i].slice(0, 15));
      }

      // Auto-detect header row and data start
      let headerRowIndex = -1;
      let dataStartIndex = 1;  // Default data start
      let headers: string[] = [];
      
      // Try to find the header row by looking for common header patterns
      for (let i = 0; i < Math.min(rawData.length, 5); i++) {
        const potentialHeaders = rawData[i].map(h => String(h || '').toLowerCase().trim());
        console.log(`Checking row ${i} for headers:`, potentialHeaders.slice(0, 10));
        
        const headerChecks = {
          hasClientName: potentialHeaders.some(h => ['client', 'client name'].includes(h)),
          hasJobType: potentialHeaders.some(h => ['job type', 'jobtype', 'type'].includes(h)),
          hasManager: potentialHeaders.some(h => ['mgr', 'manager', 'project manager'].includes(h)),
          hasStatus: potentialHeaders.some(h => ['status', 'project status'].includes(h)),
          hasOrderNumber: potentialHeaders.some(h => ['order #', 'order number', 'order'].includes(h))
        };
        
        console.log(`Row ${i} header checks:`, headerChecks);
        
        // If we find at least 3 of our expected headers, this is likely the header row
        const headerScore = Object.values(headerChecks).filter(Boolean).length;
        if (headerScore >= 3) {
          headerRowIndex = i;
          dataStartIndex = i + 1;
          headers = rawData[i].map(h => String(h || '').trim()).filter(h => h !== '');
          console.log(`Found headers at row ${i + 1}:`, headers);
          break;
        }
      }
      
      if (headerRowIndex === -1) {
        console.log(`No clear header row found. Trying first row as headers.`);
        headerRowIndex = 0;
        dataStartIndex = 1;
        headers = rawData[0].map(h => String(h || '').trim()).filter(h => h !== '');
      }
      
      // Use direct column mapping approach instead of header-based detection
      console.log('Using direct column mapping approach for specified columns B,C,D,E,G,H,I,J,K,L,M,N,P,Q,R,S,T');
      
      // Create dataRows from all rows (no header row needed)
      const dataRows = rawData.filter(row => row.some(cell => cell && String(cell).trim() !== ''));
      
      if (dataRows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No data rows found in Excel file"
        });
      }

      // Continue with processing using direct column mapping...
      return processExcelData(dataRows, [], res, storage); // Pass empty headers since we're not using them
      
      // Legacy header-based logic (disabled)
      if (false && headerRowIndex >= 0 && headers.length > 0) {
        // Fallback to alternative processing
        console.log('No proper headers found, trying alternative method');
        console.log('Raw data preview:', rawData.slice(0, 10).map((row, i) => `Row ${i}: ${JSON.stringify(row.slice(0, 10))}`));
        
        const altData = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        console.log('Alt data preview:', altData.slice(0, 3));
        
        if (altData.length === 0) {
          return res.status(400).json({
            success: false,
            message: "Unable to read Excel file or file is empty"
          });
        }
        
        // Process the alternative format
        const firstRow = altData[0] as Record<string, any>;
        const availableHeaders = Object.keys(firstRow).filter(key => !key.startsWith('__EMPTY'));
        
        console.log('Available headers from alternative method:', availableHeaders);
        
        if (availableHeaders.length === 0) {
          // If still no headers, provide detailed feedback about the file structure
          return res.status(400).json({
            success: false,
            message: `Your Excel file appears to have a complex structure. We found "${availableHeaders.join(', ')}" but need columns like: Client Name, Job Type, Project Manager, Project Status. Please ensure your Excel file has a clear row with column headers, or consider using a simpler CSV format with standard column names.`,
            debug: {
              totalRows: rawData.length,
              firstFewRows: rawData.slice(0, 5),
              detectedHeaders: availableHeaders
            }
          });
        }
        
        // Use the alternative processing path
        return processAlternativeFormat(altData, res, storage);
      }
    } catch (error) {
      console.error("Error importing Excel file:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to process Excel file", 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Export routes
  app.use("/api", exportRoutes);
  app.use("/api", testExportRoutes);
  app.use("/api", testNowRoutes);
  app.use("/api", debugSheetsRoutes);
  
  // Generate PDF quote file
  app.post("/api/generate-pdf-quote/:id", async (req, res) => {
    try {
      const projectId = req.params.id;
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      // Get the quote HTML content directly from document generator
      const { DocumentGenerator } = await import('./document-generator');
      const docGenerator = new DocumentGenerator();
      const htmlContent = await docGenerator.generateQuoteDocumentForOrder(project);
      
      // Generate PDF buffer
      const pdfBuffer = await docGenerator.generatePDF(htmlContent, `Quote_${project.orderNumber || project.id}`);
      
      // Save PDF to file system
      const fs = await import('fs');
      const path = await import('path');
      const filename = `Quote_${project.orderNumber || project.id}_${Date.now()}.pdf`;
      const filepath = path.join(process.cwd(), filename);
      
      fs.writeFileSync(filepath, pdfBuffer);
      
      res.json({ 
        success: true, 
        message: `PDF quote generated successfully`,
        filename: filename,
        filepath: filepath,
        orderNumber: project.orderNumber,
        projectName: project.projectName
      });
      
    } catch (error) {
      console.error("Error generating PDF quote:", error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Send PDF quote directly to email
  app.post("/api/send-pdf-quote/:id", async (req, res) => {
    try {
      const projectId = req.params.id;
      const { emailTo } = req.body;
      
      if (!emailTo) {
        return res.status(400).json({ success: false, message: "Email address required" });
      }
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      // Get the quote HTML content
      const { DocumentGenerator } = await import('./document-generator');
      const docGenerator = new DocumentGenerator();
      const htmlContent = await docGenerator.generateQuoteDocumentForOrder(project);
      
      // Get the Replit URL for absolute image paths in email
      const replitUrl = process.env.REPLIT_DOMAINS 
        ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
        : 'http://localhost:5000';
      
      // Replace relative image paths with absolute URLs for email display
      const htmlForEmail = htmlContent
        .replace(/src="\/attached_assets/g, `src="${replitUrl}/attached_assets`)
        .replace(/url\('\/attached_assets/g, `url('${replitUrl}/attached_assets`);
      
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.default.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });
      
      console.log(`Attempting to send email to: ${emailTo}`);
      console.log(`From: ${process.env.GMAIL_USER}`);
      console.log(`Subject: QUICK QUOTE PREPARED FOR ${project.clientName.toUpperCase()}`);
      
      const emailResult = await transporter.sendMail({
        from: process.env.GMAIL_USER,
        to: emailTo,
        subject: `QUICK QUOTE PREPARED FOR ${project.clientName.toUpperCase()}`,
        html: htmlForEmail,
        text: `
Hello,

Please see your professional quote from Red Earth Marketing below.

Order Number: ${project.orderNumber}
Project: ${project.projectName}
Client: ${project.clientName}

If you have any questions, please don't hesitate to contact us at 910-839-8510 or info@redearthmarketing.com.

Thank you for choosing Red Earth Marketing!

This quote is valid for 30 days from the date issued.
        `
      });
      
      console.log(`Email sent successfully! Message ID: ${emailResult.messageId}`);
      console.log(`Email details:`, emailResult);
      
      res.json({ 
        success: true, 
        message: `Professional quote document sent to ${emailTo}`,
        emailTo: emailTo,
        orderNumber: project.orderNumber,
        projectName: project.projectName,
        messageId: emailResult.messageId
      });
      
    } catch (error) {
      console.error("Error sending PDF quote:", error);
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Generate and send Service Agreement via email
  app.post("/api/send-service-agreement/:id", async (req, res) => {
    try {
      const projectId = req.params.id;
      
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      // Get the Service Agreement HTML content
      const { DocumentGenerator } = await import('./document-generator');
      const docGenerator = new DocumentGenerator();
      
      // Generate Service Agreement and email to client and project manager
      await docGenerator.generateAndEmailServiceAgreement(project);
      
      res.json({ 
        success: true, 
        message: `Service Agreement sent successfully to ${project.clientEmail || 'project manager'}`,
        clientEmail: project.clientEmail,
        orderNumber: project.orderNumber,
        projectName: project.projectName
      });
      
    } catch (error) {
      console.error("Error sending Service Agreement:", error);
      res.status(500).json({ success: false, message: error.message });
    }
  });
  
  // Document generation routes
  documentRoutes(app);
  
  // Simple PDF preview endpoint
  app.get("/api/pdf-preview/:id", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ success: false, message: "Project not found" });
      }

      // Get all projects with same order number for complete order processing
      const allProjects = await storage.getAllProjects();
      const orderProjects = allProjects.filter((p: any) => p.orderNumber === project.orderNumber);
      
      // Use your professional Red Earth Marketing template format
      let template = `[Name,]

Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities. With over two decades of experience, Red Earth has been involved in the creation and oversight of the strategy, leadership, and direct success of some of the best master-planned, private club and new home communities in North America and the Caribbean.

With a team of North Carolina based, experienced professionals dedicated to understanding your unique needs, we craft tailored solutions that align with your vision and objectives to sell more homes and communities quicker. 

Below, you'll find the detailed specifics of our proposal, including scope of work, asset descriptions, timelines, pricing, and next steps. Should you have any questions or require further customization, please don't hesitate to contact us.

Proposal Date [Date]            Prepared by [Manager name]              Order # [Order #]

Prepared for [Client Name]                      [Contact Name]  
[Project Name]

[JOB_SECTION]

Next Steps – We look forward to getting to work for you with our team to get these marketing assets created for you. Give us a call with any questions you have at 910-839-8510 or email us at [manger email address.]

READY TO ORDER? Review and sign the Service Agreement here. Once received our team will get to work and provide updates as your project progresses towards completion.`;
      
      // Template field mappings
      const currentDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long', 
        day: 'numeric'
      });
      
      const managerName = project.projectManager.charAt(0) + project.projectManager.slice(1).toLowerCase();
      const managerEmailsMap: Record<string, string> = {
        'JOHN': 'john@redearthmarketing.com',
        'GREG': 'greg@redearthmarketing.com',
        'MOLLY': 'molly@redearthmarketing.com'
      };
      const managerEmail = managerEmailsMap[project.projectManager] || 'info@redearthmarketing.com';
      
      // Replace template placeholders
      template = template.replace(/\[Name,\]/g, `${project.contactName || project.clientName},`);
      template = template.replace(/\[Date\]/g, currentDate);
      template = template.replace(/\[Manager name\]/g, managerName);
      template = template.replace(/\[Order #\]/g, project.orderNumber);
      template = template.replace(/\[Client Name\]/g, project.clientName);
      template = template.replace(/\[Contact Name\]/g, project.contactName || '');
      template = template.replace(/\[Project Name\]/g, project.projectName);
      template = template.replace(/\[manger email address\]/g, managerEmail);
      
      // Process multiple jobs in the order with thumbnail images
      let jobSection = '';
      let totalQuote = 0;
      
      orderProjects.forEach((proj, index) => {
        const quote = parseFloat(proj.projectQuote?.toString() || '0');
        totalQuote += quote;
        
        const jobType = proj.jobType === 'RENDERINGS' ? 'Renderings' : 
                       proj.jobType === 'FLOORPLANS' ? 'Floor Plans' :
                       proj.jobType === 'SITE_PLANS' ? 'Site Plans' :
                       proj.jobType === 'VIRTUAL_STAGING' ? 'Virtual Staging' : proj.jobType;
        
        // Get thumbnail placeholder based on job type
        const getThumbnailUrl = (type: string) => {
          switch (type) {
            case 'RENDERINGS': return 'https://via.placeholder.com/120x80/4A90E2/FFFFFF?text=3D+Render';
            case 'FLOORPLANS': return 'https://via.placeholder.com/120x80/50C878/FFFFFF?text=Floor+Plan';
            case 'SITE_PLANS': return 'https://via.placeholder.com/120x80/FF6B35/FFFFFF?text=Site+Plan';
            case 'VIRTUAL_STAGING': return 'https://via.placeholder.com/120x80/9B59B6/FFFFFF?text=V+Staging';
            default: return 'https://via.placeholder.com/120x80/CCCCCC/FFFFFF?text=Service';
          }
        };
        
        jobSection += `
          <div class="job-item">
            <div class="job-content">
              <img src="${getThumbnailUrl(proj.jobType)}" alt="${jobType} thumbnail" class="job-thumbnail">
              <div class="job-details">
                <h4>${proj.projectName}</h4>
                <h3>${jobType}${proj.jobTypeOption ? ` – ${proj.jobTypeOption}` : ''}${proj.jobTypeOptionDetail ? ` – ${proj.jobTypeOptionDetail}` : ''}</h3>
                <p class="job-price">$${quote.toFixed(2)}</p>
                <p class="job-description">Professional ${jobType.toLowerCase()} services with high-quality deliverables and client revisions included.</p>
              </div>
            </div>
          </div>
        `;
      });
      
      // Replace the job section with actual jobs (convert from plain text to HTML)
      template = template.replace(/\[JOB_SECTION\]/g, `</div><div class="jobs-section">${jobSection.trim()}</div><div class="template-content">`);
      
      // Clean up any remaining placeholders
      template = template.replace(/\[project details Job type \d+\]/g, '');
      template = template.replace(/\[\[\[SERVICE AGREEMENT\]\]\]/g, 'Service Agreement Document');
      
      // Add total if multiple projects
      if (orderProjects.length > 1) {
        template += `\n\nTOTAL PROJECT QUOTE: $${totalQuote.toFixed(2)}`;
      }
      
      // Convert to HTML with professional styling and branding
      const documentContent = `
        <html>
        <head>
          <title>Quote Document - ${project.orderNumber}</title>
          <style>
            body { 
              font-family: 'Avenir Next LT Pro', 'Avenir Next', 'Avenir', 'Helvetica Neue', Arial, sans-serif; 
              margin: 0;
              padding: 40px; 
              line-height: 1.6; 
              font-size: 11pt;
              color: #333;
              background: #ffffff;
            }
            
            .header-logo {
              text-align: center;
              margin-bottom: 30px;
              border-bottom: 3px solid #D2691E;
              padding-bottom: 20px;
            }
            
            .header-logo img {
              max-width: 200px;
              height: auto;
            }
            
            .company-name {
              color: #D2691E;
              font-size: 24pt;
              font-weight: bold;
              margin: 10px 0;
            }
            
            .template-content {
              white-space: pre-wrap;
              margin-bottom: 30px;
            }
            
            .job-item {
              background: #f8f9fa;
              border: 1px solid #e9ecef;
              border-radius: 8px;
              margin: 20px 0;
              padding: 20px;
              box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            
            .job-content {
              display: flex;
              align-items: flex-start;
              gap: 20px;
            }
            
            .job-thumbnail {
              border-radius: 6px;
              border: 2px solid #D2691E;
              flex-shrink: 0;
            }
            
            .job-details h3 {
              color: #D2691E;
              margin: 0 0 10px 0;
              font-size: 14pt;
              font-weight: bold;
            }
            
            .job-details h4 {
              color: #666;
              margin: 0 0 5px 0;
              font-size: 12pt;
              font-weight: normal;
            }
            
            .job-price {
              font-size: 16pt;
              font-weight: bold;
              color: #D2691E;
              margin: 10px 0;
            }
            
            .job-description {
              color: #555;
              font-style: italic;
              margin: 10px 0 0 0;
            }
            
            .total-section {
              background: #D2691E;
              color: white;
              padding: 15px;
              text-align: center;
              font-size: 16pt;
              font-weight: bold;
              border-radius: 8px;
              margin: 30px 0;
            }
            
            .footer-branding {
              text-align: center;
              color: #D2691E;
              border-top: 2px solid #D2691E;
              padding-top: 20px;
              margin-top: 40px;
            }
          </style>
        </head>
        <body>
          <div class="header-logo">
            <div class="company-name">RED EARTH MARKETING</div>
            <div style="font-size: 16pt; color: #D2691E; margin: 10px 0;">Leaders in New Home Community Marketing</div>
          </div>
          
          <div class="template-content">${template}</div>
          
          ${orderProjects.length > 1 ? `<div class="total-section">TOTAL PROJECT QUOTE: $${totalQuote.toFixed(2)}</div>` : ''}
          
          <div class="footer-branding">
            <p><strong>Red Earth Marketing</strong> • Leaders in New Home Community Marketing</p>
          </div>
        </body>
        </html>`;
      
      res.setHeader('Content-Type', 'text/html');
      res.send(documentContent);
      
    } catch (error) {
      console.error("Error generating PDF preview:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate PDF preview" 
      });
    }
  });

  // Version endpoint for debugging deployment issues
  const startedAt = new Date().toISOString();
  const version = process.env.REPLIT_COMMIT_SHA || process.env.GIT_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || String(Math.floor(Date.now()/1000));
  
  app.get('/api/version', (_req, res) => {
    res.json({ version, startedAt });
  });


  const httpServer = createServer(app);
  
  // Set up WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws: WebSocket) => {
    console.log('New WebSocket connection established');
    
    ws.on('close', () => {
      console.log('WebSocket connection closed');
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });
  
  // Function to broadcast updates to all connected clients
  const broadcastUpdate = (type: string, data: any) => {
    const message = JSON.stringify({ type, data, timestamp: new Date().toISOString() });
    
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };
  
  // Store broadcastUpdate function globally for use in routes
  globalBroadcastUpdate = broadcastUpdate;
  
  return httpServer;
}
