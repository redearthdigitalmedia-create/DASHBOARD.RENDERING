import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import type { Project } from '@shared/schema';
import { EmailService } from './email-service';

// ES module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Template field mapping for single bracket fields [field]
interface TemplateFieldMapping {
  '[Name,]': string;
  '[Date]': string;
  '[Manager name]': string;
  '[Order #]': string;
  '[Client Name]': string;
  '[Contact Name]': string;
  '[Project Name]': string;
  '[JOB TYPE 1]': string;
  '[JOB TYPE 2]': string;
  '[Option]': string;
  '[detail]': string;
  '[quote]': string;
  '[project details Job type 1]': string;
  '[project details job type 2]': string;
  '[project details Job type 3]': string;
  '[project details job type 4]': string;
  '[manger email address]': string;
}

// Manager email mapping
const managerEmails = {
  'SELENA': 'selena@redearthmarketing.com',
  'MEGAN': 'megan@redearthmarketing.com'
};

// Job type descriptions - to be populated with user-provided content
const jobTypeDescriptions: Record<string, Record<string, string>> = {
  // Double bracket content [[description copy]] will be stored here
  // Format: { 'RENDERINGS': { 'EXTERIOR': 'description text' } }
};

export class DocumentGenerator {
  private emailService: EmailService;

  constructor() {
    this.emailService = new EmailService();
  }
  
  /**
   * Format currency without cents and with comma separators
   */
  private formatCurrency(amount: string | number): string {
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return Math.round(numAmount).toLocaleString('en-US');
  }
  
  /**
   * Generate and email a formal quote document PDF for all jobs in an order
   */
  async generateAndEmailQuoteDocument(project: Project, emailTo?: string): Promise<void> {
    const htmlContent = await this.generateQuoteDocumentForOrder(project);
    const pdfBuffer = await this.generatePDF(htmlContent, `Quote_${project.orderNumber || project.id}`);
    await this.emailService.sendQuoteDocument(project, pdfBuffer, emailTo);
  }

  /**
   * Generate and email a service agreement PDF for a project
   */
  async generateAndEmailServiceAgreement(project: Project): Promise<void> {
    const htmlContent = this.generateServiceAgreementDocument(project);
    const pdfBuffer = await this.generatePDF(htmlContent, `Service_Agreement_${project.projectName}`);
    await this.emailService.sendServiceAgreement(project, pdfBuffer);
  }

  /**
   * Generate quote document for all jobs in an order
   */
  public async generateQuoteDocumentForOrder(project: Project): Promise<string> {
    // Import storage to fetch all projects with the same order number
    const { storage } = await import('./storage');
    
    // If no order number, just process single project
    if (!project.orderNumber) {
      return this.generateQuoteDocument(project);
    }
    
    // Fetch all projects with the same order number
    const allProjects = await storage.getAllProjects();
    const orderProjects = allProjects.filter(p => p.orderNumber === project.orderNumber);
    
    // Generate document with all jobs in the order
    return this.generateQuoteDocumentForMultipleJobs(orderProjects);
  }

  /**
   * Generate a formal quote document HTML for multiple jobs in an order
   */
  private generateQuoteDocumentForMultipleJobs(projects: Project[]): string {
    if (projects.length === 0) return '';
    
    const firstProject = projects[0]; // Use first project for common info
    
    // Calculate total for all jobs in the order
    const totalQuote = projects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
    
    // Generate HTML directly for quotes with thumbnails
    return this.convertToHTMLWithThumbnails(firstProject, projects, totalQuote);
  }

  /**
   * Format job type for display
   */
  private formatJobType(jobType: string): string {
    const mapping: Record<string, string> = {
      'RENDERINGS': 'Renderings',
      'FLOORPLANS': 'Floor Plans',
      'SITE_PLANS': 'Site Plans',
      'VIRTUAL_STAGING': 'Virtual Staging'
    };
    return mapping[jobType] || jobType;
  }

  /**
   * Format job type option for display
   */
  private formatJobTypeOption(jobType: string, option?: string): string {
    if (!option) return '';
    
    const mappings: Record<string, Record<string, string>> = {
      'RENDERINGS': {
        'EXTERIOR': 'Exterior',
        'INTERIOR': 'Interior',
        'ANIMATION': 'Animation'
      },
      'FLOORPLANS': {
        'BLACK_AND_WHITE': 'Black and White',
        'COLORED': 'Colored',
        'DOLLHOUSE': 'Dollhouse'
      },
      'SITE_PLANS': {
        'SITE_PLAN_JPG': 'Site Plan JPG',
        'WITH_INTERACTIVE_MAP': 'With Interactive Map'
      },
      'VIRTUAL_STAGING': {
        'ONE_IMAGE': 'One Image',
        'TWO_IMAGES': 'Two Images',
        'THREE_IMAGES': 'Three Images',
        'FOUR_IMAGES': 'Four Images',
        'FIVE_IMAGES': 'Five Images',
        'SIX_OR_MORE_IMAGES': 'Six or More Images'
      }
    };
    
    return mappings[jobType]?.[option] || option;
  }

  /**
   * Format job type option detail for display
   */
  private formatJobTypeOptionDetail(jobType: string, option?: string, detail?: string): string {
    if (!detail) return '';
    
    // This can be expanded with specific formatting for each job type/option combination
    const formatted = detail.replace(/_/g, ' ').toLowerCase();
    return formatted.replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Generate a formal quote document HTML for a project
   */
  private generateQuoteDocument(project: Project): string {
    // Generate HTML directly for single project quote
    return this.convertToHTMLWithThumbnails(project, [project], parseFloat(project.projectQuote || "0"));
  }

  /**
   * Generate a service agreement document HTML for a project
   */
  private generateServiceAgreementDocument(project: Project): string {
    // For now, return a placeholder service agreement
    // This will be replaced with actual template when provided
    const content = `
Service Agreement

Project: ${project.projectName}
Client: ${project.clientName}
Contact: ${project.contactName}
Manager: ${project.projectManager === 'SELENA' ? 'Selena' : 'Megan'}
Quote: ${project.projectQuote ? `$${this.formatCurrency(project.projectQuote)}` : 'TBD'}

[Service Agreement template content to be provided]
    `;
    
    return this.convertToHTML(content, 'Service Agreement');
  }

  /**
   * Load template file from templates directory
   */
  private loadTemplate(templateName: string): string {
    const templatePath = path.join(__dirname, 'templates', templateName);
    return fs.readFileSync(templatePath, 'utf-8');
  }

  /**
   * Map project data to template fields
   */
  private mapProjectToTemplate(project: Project): TemplateFieldMapping {
    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    const managerName = project.projectManager === 'SELENA' ? 'Selena' : 'Megan';
    const managerEmail = managerEmails[project.projectManager] || 'info@redearthmarketing.com';
    
    return {
      '[Name,]': `${project.contactName},`,
      '[Date]': currentDate,
      '[Manager name]': managerName,
      '[Order #]': project.orderNumber || project.id,
      '[Client Name]': project.clientName,
      '[Contact Name]': project.contactName,
      '[Project Name]': project.projectName,
      '[JOB TYPE 1]': this.formatJobType(project.jobType),
      '[JOB TYPE 2]': '', // For multiple job types - to be enhanced
      '[Option]': project.jobTypeOption ? this.formatJobTypeOption(project.jobTypeOption) : '',
      '[detail]': project.jobTypeOptionDetail ? this.formatJobTypeOptionDetail(project.jobTypeOptionDetail) : '',
      '[quote]': project.projectQuote ? `$${this.formatCurrency(project.projectQuote)}` : '$0',
      '[project details Job type 1]': project.projectDetails || '',
      '[project details job type 2]': '',
      '[project details Job type 3]': '',
      '[project details job type 4]': '',
      '[manger email address]': managerEmail,
    };
  }

  /**
   * Process double bracket job type descriptions [[description]]
   */
  private processJobTypeDescriptions(document: string, project: Project): string {
    const jobType = project.jobType;
    const jobTypeOption = project.jobTypeOption;
    
    // Replace [[description copy to be provided to app]]
    const descriptionKey = `${jobType}_${jobTypeOption}`;
    const description = jobTypeDescriptions[jobType]?.[jobTypeOption || ''] || 'Description to be provided';
    
    return document.replace(/\[\[description copy to be provided to app\]\]/g, description);
  }

  /**
   * Process triple bracket document links [[[SERVICE AGREEMENT]]]
   */
  private processDocumentLinks(document: string, project: Project): string {
    // For now, replace with placeholder text
    // Later this will generate actual links to documents
    return document.replace(/\[\[\[SERVICE AGREEMENT\]\]\]/g, 'Service Agreement Document');
  }


  /**
   * Add job type descriptions (to be called when user provides content)
   */
  static addJobTypeDescription(jobType: string, option: string, description: string): void {
    if (!jobTypeDescriptions[jobType]) {
      jobTypeDescriptions[jobType] = {};
    }
    jobTypeDescriptions[jobType][option] = description;
  }

  /**
   * Get thumbnail image path based on project type
   */
  getThumbnailForJobType(jobType: string, jobTypeOption?: string): string {
    const thumbnailMap: Record<string, string> = {
      'RENDERINGS': '/attached_assets/thumbnails/exterior-rendering.jpg',
      'FLOORPLANS': '/attached_assets/thumbnails/floorplan.jpg',
      'SITE_PLANS': 'thumbnails/siteplans.png',
      'VIRTUAL_STAGING': 'thumbnails/virtual-staging.png'
    };
    
    // For exterior renderings, use the specific image
    if (jobType === 'RENDERINGS' && jobTypeOption === 'EXTERIOR') {
      return '/attached_assets/thumbnails/exterior-rendering.jpg';
    }
    
    return thumbnailMap[jobType] || 'thumbnails/default.png';
  }

  /**
   * Generate PDF from HTML content using PDFKit - Adobe compatible
   */
  public async generatePDF(htmlContent: string, filename: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          margin: 72, // 1 inch margins
          size: 'A4',
          bufferPages: true,
          autoFirstPage: true,
          info: {
            Title: 'Red Earth Marketing Quote',
            Author: 'Red Earth Marketing',
            Subject: 'Rendering Services Quote',
            Creator: 'Red Earth Marketing Quote System'
          }
        });
        const chunks: any[] = [];
        
        // Collect PDF data into chunks
        doc.on('data', (chunk: any) => chunks.push(chunk));
        doc.on('end', () => {
          try {
            const pdfBuffer = Buffer.concat(chunks);
            console.log(`Generated PDF with ${pdfBuffer.length} bytes`);
            resolve(pdfBuffer);
          } catch (error) {
            console.error('Error creating PDF buffer:', error);
            reject(error);
          }
        });
        doc.on('error', (err: any) => {
          console.error('PDFKit error:', err);
          reject(err);
        });
        
        // Extract clean text content from HTML
        const textContent = this.extractDetailedTextFromHTML(htmlContent);
        
        // Add Red Earth Marketing logo area (placeholder)
        doc.fillColor('#2874A6')
           .fontSize(24)
           .font('Helvetica-Bold')
           .text('RED EARTH MARKETING', { align: 'center' });
        
        doc.moveDown(0.5);
        
        doc.fontSize(18)
           .font('Helvetica')
           .text('RENDERING STUDIO QUICK QUOTE', { align: 'center' });
        
        doc.moveDown(1);
        
        // Add a decorative line
        doc.moveTo(72, doc.y)
           .lineTo(doc.page.width - 72, doc.y)
           .lineWidth(2)
           .stroke('#2874A6');
        
        doc.moveDown(1);
        
        // Add date
        const currentDate = new Date().toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long', 
          day: 'numeric'
        });
        doc.fillColor('#000000')
           .fontSize(12)
           .font('Helvetica')
           .text(`Date: ${currentDate}`, { align: 'right' });
        
        doc.moveDown(1);
        
        // Add content with proper spacing and formatting
        const lines = textContent.split('\\n').filter(line => line.trim().length > 0);
        
        doc.fontSize(11)
           .font('Helvetica');
        
        let currentY = doc.y;
        
        lines.forEach((line, index) => {
          const trimmedLine = line.trim();
          if (trimmedLine.length === 0) return;
          
          // Check if we need a new page
          if (currentY > doc.page.height - 100) {
            doc.addPage();
            currentY = 72;
          }
          
          // Special formatting for certain lines
          if (trimmedLine.includes('RED EARTH MARKETING') || trimmedLine.includes('QUOTE')) {
            doc.fontSize(14).font('Helvetica-Bold').fillColor('#2874A6');
          } else if (trimmedLine.startsWith('$')) {
            doc.fontSize(12).font('Helvetica-Bold').fillColor('#2874A6');
          } else {
            doc.fontSize(11).font('Helvetica').fillColor('#000000');
          }
          
          doc.text(trimmedLine, 72, currentY, {
            width: doc.page.width - 144,
            align: 'left'
          });
          
          currentY = doc.y + 6;
        });
        
        // Add a final decorative element
        doc.moveTo(72, doc.y + 20)
           .lineTo(doc.page.width - 72, doc.y + 20)
           .lineWidth(1)
           .stroke('#CCCCCC');
        
        // Add footer with contact information
        const footerY = doc.page.height - 50;
        doc.fontSize(9)
           .font('Helvetica')
           .fillColor('#666666')
           .text('Red Earth Marketing • Professional Rendering Services', 72, footerY, {
             width: doc.page.width - 144,
             align: 'center'
           });
        
        // Finalize the PDF
        doc.end();
        
      } catch (error) {
        console.error('PDFKit generation completely failed:', error);
        reject(error);
      }
    });
  }
  
  /**
   * Extract detailed text content from HTML for enhanced PDF
   */
  private extractDetailedTextFromHTML(htmlContent: string): string {
    return htmlContent
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // Remove scripts
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')   // Remove styles
      .replace(/<img[^>]*>/gi, '[Image]')               // Replace images with placeholder
      .replace(/<br[^>]*>/gi, '\\n')                    // Convert breaks to literal newlines
      .replace(/<\/p>/gi, '\\n\\n')                     // Convert paragraph ends to double newlines
      .replace(/<h[1-6][^>]*>/gi, '\\n')                // Add newlines before headers
      .replace(/<\/h[1-6]>/gi, '\\n')                   // Add newlines after headers
      .replace(/<li[^>]*>/gi, '• ')                     // Convert list items to bullets
      .replace(/<[^>]*>/g, ' ')                         // Replace remaining tags with spaces
      .replace(/\s+/g, ' ')                             // Normalize spaces
      .replace(/\\n\s+/g, '\\n')                        // Clean up newlines
      .replace(/\\n{3,}/g, '\\n\\n')                    // Limit consecutive newlines
      .trim();
  }
  
  /**
   * Extract clean text content from HTML for PDF
   */
  private extractCleanTextFromHTML(htmlContent: string): string {
    return this.extractDetailedTextFromHTML(htmlContent);
  }
  
  /**
   * Extract text content from HTML (legacy method)
   */
  private extractTextFromHTML(htmlContent: string): string {
    return this.extractDetailedTextFromHTML(htmlContent);
  }

  /**
   * Convert quote to HTML with thumbnails
   */
  private convertToHTMLWithThumbnails(firstProject: Project, projects: Project[], totalQuote: number): string {
    let jobSectionsHTML = '';
    
    projects.forEach((project, index) => {
      const jobNumber = index + 1;
      const thumbnailPath = this.getThumbnailForJobType(project.jobType, project.jobTypeOption || undefined);
      
      jobSectionsHTML += `
        <div class="job-section">
          <img src="${thumbnailPath}" alt="${project.jobType} thumbnail" class="job-thumbnail left-aligned">
          <div class="job-content">
            <h3>${project.projectName} - JOB ${jobNumber}</h3>
            <p class="job-details">${this.formatJobType(project.jobType)} – ${this.formatJobTypeOption(project.jobType, project.jobTypeOption || undefined)}${project.jobTypeOptionDetail ? ` – ${this.formatJobTypeOptionDetail(project.jobType, project.jobTypeOption || undefined, project.jobTypeOptionDetail)}` : ''}</p>
            <p class="job-price">$${this.formatCurrency(project.projectQuote || "0")}</p>
            <p class="job-description">Professional ${project.jobType.toLowerCase()} ${project.jobTypeOption?.toLowerCase()} description to be provided.</p>
          </div>
        </div>
      `;
    });

    const totalSection = `
      <div class="total-section">
        <hr style="border: 2px solid hsl(211.5789, 51.3514%, 45%); margin: 30px 0;">
        <h2 style="text-align: left; color: hsl(211.5789, 51.3514%, 45%); font-size: 18pt;">PROJECT QUOTE: $${this.formatCurrency(totalQuote)}</h2>
      </div>
    `;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Quote for ${firstProject.projectName}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            position: relative;
          }
          body::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-image: url('/attached_assets/Everest50mSmoothA0.1_1756408297903.jpg');
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            background-attachment: fixed;
            opacity: 0.15;
            transform: rotate(90deg);
            transform-origin: center center;
            z-index: -1;
            pointer-events: none;
          }
          h1, h2, h3 {
            color: hsl(211.5789, 51.3514%, 45%);
            margin-top: 30px;
            margin-bottom: 15px;
          }
          h1 {
            border-bottom: 2px solid hsl(211.5789, 51.3514%, 45%);
            padding-bottom: 10px;
            text-align: left;
          }
          p {
            margin-bottom: 12px;
          }
          .header {
            text-align: center;
            margin-bottom: 40px;
          }
          .project-details {
            background-color: #f8f9fa;
            padding: 20px;
            border-left: 4px solid hsl(211.5789, 51.3514%, 45%);
            margin: 20px 0;
          }
          .signature-section {
            margin-top: 50px;
            border-top: 1px solid #ccc;
            padding-top: 20px;
          }
          .job-section {
            display: flex;
            align-items: flex-start;
            margin: 30px 0;
            padding: 20px;
            background-color: #f8f9fa;
            border-radius: 8px;
            border-left: 4px solid hsl(211.5789, 51.3514%, 45%);
          }
          .job-thumbnail.left-aligned {
            width: 200px;
            height: 150px;
            object-fit: cover;
            margin-right: 20px;
            border-radius: 6px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            flex-shrink: 0;
          }
          .job-content {
            flex: 1;
          }
          .job-content h3 {
            margin: 0 0 10px 0;
            color: hsl(211.5789, 51.3514%, 45%);
            font-size: 16pt;
          }
          .job-details {
            font-weight: bold;
            margin: 8px 0;
            color: #333;
          }
          .job-price {
            font-size: 14pt;
            font-weight: bold;
            color: hsl(211.5789, 51.3514%, 45%);
            margin: 8px 0;
          }
          .job-description {
            font-style: italic;
            color: #666;
            margin: 10px 0;
          }
          .total-section {
            margin: 40px 0;
          }
          .details-grid {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
          }
          .details-left {
            text-align: left;
            flex: 1;
            margin-right: 20px;
          }
          .details-right {
            text-align: right;
            flex: 1;
            margin-left: 20px;
          }
          .details-left p, .details-right p {
            margin: 8px 0;
          }
          .logo-container {
            text-align: center;
            margin-bottom: 20px;
          }
          .company-logo {
            width: 80px;
            height: 80px;
            object-fit: contain;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo-container">
            <img src="/attached_assets/REM Social Profile Image-01_1756234997125.png" alt="Red Earth Marketing" class="company-logo">
          </div>
          <h1>RENDERING STUDIO QUICK QUOTE</h1>
        </div>
        
        <p>${firstProject.contactName},</p>
        <p>Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities. With over two decades of experience, Red Earth has been involved in the creation and oversight of the strategy, leadership, and direct success of some of the best master-planned, private club and new home communities in North America and the Caribbean.</p>
        <p>With a team of North Carolina based, experienced professionals dedicated to understanding your unique needs, we craft tailored solutions that align with your vision and objectives to sell more homes and communities quicker.</p>
        <p>Below, you'll find the detailed specifics of our proposal, including scope of work, asset descriptions, timelines, pricing, and next steps. Should you have any questions or require further customization, please don't hesitate to contact us.</p>
        
        <div class="project-details">
          <div class="details-grid">
            <div class="details-left">
              <p><strong>Proposal Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p><strong>Prepared by:</strong> ${firstProject.projectManager === 'MEGAN' ? 'Megan' : 'Selena'}</p>
              <p><strong>Order #:</strong> ${firstProject.orderNumber}</p>
            </div>
            <div class="details-right">
              <p><strong>Prepared for:</strong> ${firstProject.clientName}</p>
              <p><strong>Contact:</strong> ${firstProject.contactName}</p>
              <p><strong>Project:</strong> ${firstProject.projectName}</p>
            </div>
          </div>
        </div>

        ${jobSectionsHTML}
        
        ${totalSection}
        
        <div class="signature-section">
          <h3>Next Steps</h3>
          <p>We look forward to getting to work for you with our team to get these marketing assets created for you. Give us a call with any questions you have at 910-839-8510 or email us at ${firstProject.projectManager === 'MEGAN' ? 'megan@redearthmarketing.com' : 'selena@redearthmarketing.com'}.</p>
          <p><strong>READY TO ORDER?</strong> Review and sign the SERVICE AGREEMENT here. Once received our team will get to work and provide updates as your project progresses towards completion.</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Convert plain text document to formatted HTML
   */
  private convertToHTML(textContent: string, title: string): string {
    // Convert line breaks to HTML paragraphs
    const paragraphs = textContent
      .split('\n\n')
      .map(para => para.trim())
      .filter(para => para.length > 0)
      .map(para => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('\n');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${title}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            position: relative;
          }
          body::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background-image: url('/attached_assets/Everest50mSmoothA0.1_1756408297903.jpg');
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;
            background-attachment: fixed;
            opacity: 0.15;
            transform: rotate(90deg);
            transform-origin: center center;
            z-index: -1;
            pointer-events: none;
          }
          h1, h2, h3 {
            color: hsl(211.5789, 51.3514%, 45%);
            margin-top: 30px;
            margin-bottom: 15px;
          }
          h1 {
            border-bottom: 2px solid hsl(211.5789, 51.3514%, 45%);
            padding-bottom: 10px;
            text-align: left;
          }
          p {
            margin-bottom: 12px;
          }
          .header {
            text-align: center;
            margin-bottom: 40px;
          }
          .project-details {
            background-color: #f8f9fa;
            padding: 20px;
            border-left: 4px solid hsl(211.5789, 51.3514%, 45%);
            margin: 20px 0;
          }
          .signature-section {
            margin-top: 50px;
            border-top: 1px solid #ccc;
            padding-top: 20px;
          }
          .job-section {
            display: flex;
            align-items: flex-start;
            margin: 30px 0;
            padding: 20px;
            background-color: #f8f9fa;
            border-radius: 8px;
            border-left: 4px solid hsl(211.5789, 51.3514%, 45%);
          }
          .job-thumbnail.left-aligned {
            width: 200px;
            height: 150px;
            object-fit: cover;
            margin-right: 20px;
            border-radius: 6px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            flex-shrink: 0;
          }
          .job-content {
            flex: 1;
          }
          .job-content h3 {
            margin: 0 0 10px 0;
            color: hsl(211.5789, 51.3514%, 45%);
            font-size: 16pt;
          }
          .job-details {
            font-weight: bold;
            margin: 8px 0;
            color: #333;
          }
          .job-price {
            font-size: 14pt;
            font-weight: bold;
            color: hsl(211.5789, 51.3514%, 45%);
            margin: 8px 0;
          }
          .job-description {
            font-style: italic;
            color: #666;
            margin: 10px 0;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${title}</h1>
        </div>
        ${paragraphs}
      </body>
      </html>
    `;
  }
}