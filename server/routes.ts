import type { Express } from "express";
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
        if ((validatedData.projectStatus === 'INVOICE_SENT' || validatedData.projectStatus === 'COMPLETE') && !validatedData.actualDelivery) {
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
      
      // If we found headers, use them
      if (headerRowIndex >= 0 && headers.length > 0) {
        // We already defined dataRows above
        console.log(`Found headers at row ${headerRowIndex + 1}:`, headers);
      } else {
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
      
      const dataRows = rawData.slice(dataStartIndex).filter(row => row.some(cell => cell && String(cell).trim() !== ''));
      
      if (rawData.length === 0) {
        return res.status(400).json({
          success: false,
          message: "The Excel file appears to be empty"
        });
      }

      // Define column mappings based on your Excel file headers
      const columnMappings = {
        orderNumber: ['order #', 'order number', 'order_number', 'order', 'ordernumber'],
        entryDate: ['entry date', 'entry_date', 'date'],
        clientName: ['client', 'client name', 'client_name', 'clientname'],
        contactName: ['contact', 'contact name', 'contact_name', 'contactname'],
        projectManager: ['mgr', 'project manager', 'project_manager', 'manager', 'projectmanager'],
        projectName: ['project name', 'project_name', 'project', 'projectname'],
        jobType: ['job type', 'job_type', 'jobtype', 'type'],
        jobTypeOption: ['option', 'job type option', 'job_type_option'],
        jobTypeOptionDetail: ['detail', 'job type option detail', 'job_type_option_detail'],
        projectQuote: ['quote', 'project quote', 'project_quote', 'projectquote'],
        projectStatus: ['status', 'project status', 'project_status', 'projectstatus'],
        projectStartDate: ['start', 'project start date', 'project_start_date', 'start date', 'start_date', 'startdate'],
        vendor: ['vendor'],
        productionCost: ['prod cost', 'production cost', 'production_cost', 'vendor cost', 'vendor_cost', 'cost'],
        actualDelivery: ['delivery', 'actual delivery', 'actual_delivery', 'delivery date', 'delivery_date', 'delivered'],
        contactEmail: ['contact email', 'contact_email', 'email'],
        contactPhone: ['contact phone', 'contact_phone', 'phone']
      };

      // Map headers to fields (case insensitive)
      const headerMapping: Record<string, number> = {};
      
      for (const [field, possibleHeaders] of Object.entries(columnMappings)) {
        for (let i = 0; i < headers.length; i++) {
          const header = headers[i].toLowerCase().trim();
          if (possibleHeaders.some(h => h.toLowerCase() === header)) {
            headerMapping[field] = i;
            console.log(`Mapped ${field} to column ${i} (${headers[i]})`);
            break;
          }
        }
      }

      // Validate required fields (orderNumber is optional - we'll generate it if missing)
      const requiredFields = ['clientName', 'jobType', 'projectManager', 'projectStatus'];
      const missingFields = requiredFields.filter(field => headerMapping[field] === undefined);
      
      console.log('Header mapping result:', headerMapping);
      console.log('Missing fields:', missingFields);
      
      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Missing required columns: ${missingFields.join(', ')}. Available columns: ${headers.join(', ')}`,
        });
      }

      console.log('Column mapping found:', Object.keys(headerMapping));
      console.log('Order number column index:', headerMapping['orderNumber']);

      let importedCount = 0;
      const errors: string[] = [];

      // Get existing projects to find the highest order number for auto-generation
      const existingProjects = await storage.getAllProjects();
      const existingOrderNumbers = existingProjects
        .map(p => p.orderNumber)
        .filter(orderNum => orderNum.match(/^ORD-\d+$/))
        .map(orderNum => parseInt(orderNum.replace('ORD-', '')))
        .filter(num => !isNaN(num));
      
      let nextOrderNumber = existingOrderNumbers.length > 0 
        ? Math.max(...existingOrderNumbers) + 1 
        : 1;

      // Process each data row
      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        const rowNum = i + 2; // +2 because we have header row and 0-indexed
        
        try {
          // Skip empty rows
          if (!row || row.every(cell => !cell || String(cell).trim() === '')) {
            continue;
          }
          
          // Map the data
          const projectData: any = {};
          
          for (const [field, headerIndex] of Object.entries(headerMapping)) {
            const value = row[headerIndex];
            if (value !== undefined && value !== null && String(value).trim() !== "") {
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
          if ((validatedData.projectStatus === 'INVOICE_SENT' || validatedData.projectStatus === 'COMPLETE') && !validatedData.actualDelivery) {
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

      res.json({
        success: true,
        message: `Successfully processed ${importedCount} projects from ${rawData.length} rows`,
        imported: importedCount,
        errors: errors.length > 0 ? errors.slice(0, 10) : undefined
      });

    } catch (error) {
      console.error("Excel import error:", error);
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : "Failed to process Excel file"
      });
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
