import type { Express } from "express";
import { DocumentGenerator } from "../document-generator";
import { storage } from "../storage";

const documentGenerator = new DocumentGenerator();

export function documentRoutes(app: Express): void {
  
  // Preview endpoint - Generate document content as text (no PDF, no email)
  app.get("/api/projects/:id/preview-quote", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      // Generate document content for all jobs in the order
      const htmlContent = await documentGenerator.generateQuoteDocumentForOrder(project);
      
      // Strip HTML tags and return plain text for easy reading
      const plainText = htmlContent.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      
      res.json({ 
        success: true,
        orderNumber: project.orderNumber,
        projectName: project.projectName,
        documentContent: plainText,
        htmlContent: htmlContent
      });
      
    } catch (error) {
      console.error("Error generating preview quote:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate quote preview",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Test endpoint - Generate and download quote document (no email)
  app.get("/api/projects/:id/test-quote", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      // Generate HTML content for all jobs in the order
      const htmlContent = await documentGenerator.generateQuoteDocumentForOrder(project);
      
      // Generate PDF
      const pdfBuffer = await documentGenerator.generatePDF(htmlContent, `Test_Quote_${project.orderNumber || project.id}`);

      // Send PDF as download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="Test_Quote_${project.orderNumber || project.id}.pdf"`);
      res.send(pdfBuffer);
      
    } catch (error) {
      console.error("Error generating test quote:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate quote document",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // View formatted quote in browser (for printing to PDF)
  app.get("/api/projects/:id/view-quote", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).send(`
          <html><body>
            <h1>Project Not Found</h1>
            <p>The project you're looking for could not be found.</p>
          </body></html>
        `);
      }

      // Generate HTML content for all jobs in the order
      const htmlContent = await documentGenerator.generateQuoteDocumentForOrder(project);
      
      // Send HTML content directly for browser viewing
      res.setHeader('Content-Type', 'text/html');
      res.send(htmlContent);
      
    } catch (error) {
      console.error("Error generating view quote:", error);
      res.status(500).send(`
        <html><body>
          <h1>Error Generating Quote</h1>
          <p>There was an error generating the quote: ${error instanceof Error ? error.message : 'Unknown error'}</p>
        </body></html>
      `);
    }
  });

  // Generate and email quote document
  app.post("/api/projects/:id/generate-quote", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      await documentGenerator.generateAndEmailQuoteDocument(project);
      
      res.json({ 
        success: true, 
        message: `Quote document generated and emailed to ${project.projectManager}` 
      });
    } catch (error) {
      console.error("Error generating quote document:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate quote document" 
      });
    }
  });

  // Test email endpoint without PDF generation
  app.post("/api/test-email/:id", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      // Create a simple test PDF buffer
      const testPdfContent = "Test PDF content for email functionality test";
      const testPdfBuffer = Buffer.from(testPdfContent);

      await documentGenerator.emailService.sendQuoteDocument(project, testPdfBuffer, 'john@redearthmarketing.com');
      
      res.json({ 
        success: true, 
        message: `Test email sent to john@redearthmarketing.com` 
      });
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to send test email: " + error.message 
      });
    }
  });

  // Generate and email service agreement
  app.post("/api/projects/:id/generate-service-agreement", async (req, res) => {
    try {
      const projectId = req.params.id;
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      await documentGenerator.generateAndEmailServiceAgreement(project);
      
      res.json({ 
        success: true, 
        message: `Service agreement generated and emailed to ${project.projectManager}` 
      });
    } catch (error) {
      console.error("Error generating service agreement:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate service agreement" 
      });
    }
  });

  // Generate both documents if requested
  app.post("/api/projects/:id/generate-documents", async (req, res) => {
    try {
      const projectId = req.params.id;
      const { prepareFormalQuote, prepareServiceAgreement, emailTo } = req.body;
      
      const project = await storage.getProject(projectId);
      
      if (!project) {
        return res.status(404).json({ 
          success: false, 
          message: "Project not found" 
        });
      }

      const results = [];
      
      if (prepareFormalQuote) {
        await documentGenerator.generateAndEmailQuoteDocument(project, emailTo);
        results.push(`Quote document generated and emailed to ${emailTo || 'project manager'}`);
      }
      
      if (prepareServiceAgreement) {
        await documentGenerator.generateAndEmailServiceAgreement(project);
        results.push("Service agreement generated and emailed");
      }
      
      if (results.length === 0) {
        return res.status(400).json({ 
          success: false, 
          message: "No documents requested" 
        });
      }
      
      res.json({ 
        success: true, 
        message: results.join(". "),
        managerEmail: project.projectManager === 'SELENA' ? 'selena@redearthmarketing.com' : 'megan@redearthmarketing.com'
      });
      
    } catch (error) {
      console.error("Error generating documents:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to generate documents" 
      });
    }
  });
}