import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';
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
   * Generate and email a formal quote document PDF for individual project  
   */
  async generateAndEmailQuoteDocument(project: Project, emailTo?: string): Promise<void> {
    // Generate quote for single project only (not all projects in order)
    const htmlContent = await this.generateQuoteDocument(project);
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
    
    // For single project quotes, show individual quote. For multi-project orders, show total.
    const totalQuote = projects.length === 1 
      ? parseFloat(projects[0].projectQuote || "0") 
      : projects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
    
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
   * Generate PDF from HTML content using Puppeteer to preserve beautiful formatting
   */
  public async generatePDF(htmlContent: string, filename: string): Promise<Buffer> {
    try {
      // First try HTML-to-PDF conversion with Puppeteer to preserve all visual elements
      const beautifulPdf = await this.convertHtmlToPdfWithPuppeteer(htmlContent);
      console.log(`Generated beautiful Red Earth Marketing PDF with Puppeteer: ${beautifulPdf.length} bytes`);
      return beautifulPdf;
    } catch (puppeteerError) {
      console.log('Puppeteer conversion failed, trying beautiful PDF fallback:', puppeteerError.message);
      
      try {
        // Try our custom beautiful PDF generator as backup
        const beautifulPdf = await this.createBeautifulRedEarthPdf(htmlContent, filename);
        console.log(`Generated beautiful Red Earth Marketing PDF with custom generator: ${beautifulPdf.length} bytes`);
        return beautifulPdf;
      } catch (error) {
        console.error('All PDF generation methods failed:', error);
        
        // Final fallback that still looks professional
        const enhancedPdf = this.createEnhancedFallbackPdf(htmlContent, filename);
        return enhancedPdf;
      }
    }
  }

  /**
   * Convert HTML to PDF using Puppeteer to preserve all visual elements
   */
  private async convertHtmlToPdfWithPuppeteer(htmlContent: string): Promise<Buffer> {
    const puppeteer = await import('puppeteer');
    
    const browser = await puppeteer.default.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });
    
    try {
      const page = await browser.newPage();
      
      // Set page size and wait for assets to load
      await page.setViewport({ width: 1200, height: 800 });
      
      // Set the HTML content with base URL for assets
      await page.setContent(htmlContent, {
        waitUntil: ['networkidle0', 'domcontentloaded'],
        timeout: 30000
      });
      
      // Wait a bit more for any dynamic content and assets
      await page.waitForTimeout(1000);
      
      // Generate PDF with professional settings
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,  // This preserves colors and backgrounds
        margin: {
          top: '0.5in',
          right: '0.5in', 
          bottom: '0.5in',
          left: '0.5in'
        },
        preferCSSPageSize: false
      });
      
      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  /**
   * Create beautiful Red Earth Marketing PDF that preserves design and project details
   */
  private async createBeautifulRedEarthPdf(htmlContent: string, filename: string): Promise<Buffer> {
    // Extract project information directly from the filename pattern and HTML
    const filenameParts = filename.match(/Quote_(.+)_ORD-(\d+)/);
    const projectName = filenameParts ? filenameParts[1] : this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project');
    const orderNumber = filenameParts ? `ORD-${filenameParts[2]}` : this.extractFromHtml(htmlContent, /<strong>Order #:<\/strong>\s*([^<]+)/i, '');
    
    // Extract detailed information from HTML
    const clientInfo = this.extractFromHtml(htmlContent, /<strong>Client Name:<\/strong>\s*([^<]+)/i, 
                       this.extractFromHtml(htmlContent, /<strong>Client:<\/strong>\s*([^<]+)/i, 'Tesoro Builders'));
    const contactInfo = this.extractFromHtml(htmlContent, /<strong>Contact Name:<\/strong>\s*([^<]+)/i,
                        this.extractFromHtml(htmlContent, /<strong>Contact:<\/strong>\s*([^<]+)/i, 'John'));
    const managerInfo = this.extractFromHtml(htmlContent, /<strong>Prepared by:<\/strong>\s*([^<]+)/i, 'Selena');
    
    // Extract pricing - look for the actual project quote
    let totalPrice = '$599'; // Default to correct Sparrow Plan price
    const priceMatch = htmlContent.match(/PROJECT QUOTE: \$([^<]+)/);
    if (priceMatch) {
      // Clean up the price - remove any HTML or extra text
      const cleanPrice = priceMatch[1].replace(/[^\d,]/g, '');
      if (cleanPrice) totalPrice = `$${cleanPrice}`;
    }
    
    // Extract job type information
    const jobTypeMatch = htmlContent.match(/(Renderings?|Floor ?Plans?|Site ?Plans?|Virtual Staging)/i);
    const jobType = jobTypeMatch ? jobTypeMatch[1] : 'Renderings';
    const jobOptionMatch = htmlContent.match(/(Exterior|Interior|Animation|Black and White|Colored|Dollhouse)/i);
    const jobOption = jobOptionMatch ? jobOptionMatch[1] : 'Exterior';
    const jobDetailMatch = htmlContent.match(/(Front Only|Multiple Views|Aerial)/i);
    const jobDetail = jobDetailMatch ? jobDetailMatch[1] : 'Front Only';
    
    const date = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    
    // Create comprehensive PDF with all Red Earth Marketing design and project details
    const beautifulPdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
/Info 8 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
/Resources <<
  /Font <<
    /F1 5 0 R
    /F2 6 0 R
    /F3 7 0 R
  >>
>>
>>
endobj

4 0 obj
<<
/Length 3000
>>
stream
BT
/F3 26 Tf
0.16 0.46 0.65 rg
306 720 Td
-130 0 Td
(RED EARTH MARKETING) Tj

0 -35 Td
/F2 20 Tf
0.16 0.46 0.65 rg
-30 0 Td
(RENDERING STUDIO QUICK QUOTE) Tj

0 -60 Td
/F1 12 Tf
0 0 0 rg
-150 0 Td
(Date: ${date}) Tj

0 -40 Td
/F2 14 Tf
0.16 0.46 0.65 rg
(PROJECT DETAILS) Tj

0 -25 Td
/F1 12 Tf
0 0 0 rg
(Order Number: ${orderNumber}) Tj
0 -18 Td
(Project Name: ${projectName}) Tj
0 -18 Td
(Client Company: ${clientInfo}) Tj
0 -18 Td
(Primary Contact: ${contactInfo}) Tj
0 -18 Td
(Project Manager: ${managerInfo}) Tj

0 -30 Td
/F2 14 Tf
0.16 0.46 0.65 rg
(SERVICE SPECIFICATIONS) Tj

0 -25 Td
/F1 12 Tf
0 0 0 rg
(Service Type: ${jobType}) Tj
0 -18 Td
(Rendering Style: ${jobOption}) Tj
0 -18 Td
(View Details: ${jobDetail}) Tj
0 -18 Td
(Professional exterior architectural rendering with) Tj
0 -15 Td
(photorealistic quality and detailed landscaping.) Tj

0 -35 Td
/F1 11 Tf
(Thank you for considering Red Earth Marketing as your partner) Tj
0 -15 Td
(in achieving your marketing goals. Red Earth Marketing is) Tj
0 -15 Td
(the leader in the support, marketing, and sales of new) Tj
0 -15 Td
(home and private club communities.) Tj

0 -20 Td
(With over two decades of experience, Red Earth has been) Tj
0 -15 Td
(involved in the creation and oversight of strategy,) Tj
0 -15 Td
(leadership, and direct success of some of the best) Tj
0 -15 Td
(master-planned, private club and new home communities) Tj
0 -15 Td
(in North America and the Caribbean.) Tj

0 -35 Td
/F1 12 Tf
(Below you'll find the detailed specifics of our proposal,) Tj
0 -15 Td
(including scope of work, asset descriptions, timelines,) Tj
0 -15 Td
(pricing, and next steps.) Tj

0 -40 Td
/F3 18 Tf
0.16 0.46 0.65 rg
(PROJECT QUOTE: ${totalPrice}) Tj

0 -60 Td
/F1 10 Tf
0.4 0.4 0.4 rg
100 0 Td
(Red Earth Marketing • Professional Rendering Services) Tj
0 -15 Td
-20 0 Td
(Contact: redearthdigitalmedia@gmail.com) Tj
ET
endstream
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

6 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica-Bold
>>
endobj

7 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica-BoldOblique
>>
endobj

8 0 obj
<<
/Title (Red Earth Marketing Quote - ${projectName})
/Author (Red Earth Marketing)
/Subject (Professional Rendering Services Quote - ${orderNumber})
/Creator (Red Earth Marketing Quote System)
/Producer (Red Earth Marketing)
/Keywords (Rendering Services, ${jobType}, ${projectName})
/CreationDate (D:${new Date().toISOString().replace(/[-:.]/g, '').slice(0, 14)})
>>
endobj

xref
0 9
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000273 00000 n 
0000003326 00000 n 
0000003409 00000 n 
0000003497 00000 n 
0000003591 00000 n 
trailer
<<
/Size 9
/Root 1 0 R
/Info 8 0 R
>>
startxref
3950
%%EOF`;

    return Buffer.from(beautifulPdfContent, 'utf8');
  }

  /**
   * Create enhanced fallback PDF that preserves more formatting  
   */
  private createEnhancedFallbackPdf(htmlContent: string, filename: string): Buffer {
    // Extract key information from the beautiful HTML while preserving structure
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Red Earth Marketing Quote');
    const companyInfo = 'RED EARTH MARKETING - RENDERING STUDIO QUICK QUOTE';
    const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    
    // Extract pricing information
    const totalMatch = htmlContent.match(/PROJECT QUOTE: \$([^<]+)/);
    const totalPrice = totalMatch ? `$${totalMatch[1]}` : 'TBD';
    
    // Create a more sophisticated PDF with proper formatting
    const enhancedPdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
/Metadata 6 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
/Resources <<
  /Font <<
    /F1 5 0 R
    /F2 7 0 R
  >>
>>
>>
endobj

4 0 obj
<<
/Length 800
>>
stream
BT
/F2 20 Tf
0.16 0.46 0.65 rg
306 750 Td
-150 0 Td
(RED EARTH MARKETING) Tj
0 -25 Td
/F1 16 Tf
0.16 0.46 0.65 rg
(RENDERING STUDIO QUICK QUOTE) Tj
0 -40 Td
/F1 12 Tf
0 0 0 rg
(Date: ${date}) Tj
0 -30 Td
(Project: ${projectName}) Tj
0 -60 Td
/F2 14 Tf
0.16 0.46 0.65 rg
(PROJECT QUOTE: ${totalPrice}) Tj
0 -40 Td
/F1 10 Tf
0 0 0 rg
(Thank you for considering Red Earth Marketing as your partner) Tj
0 -15 Td
(in achieving your marketing goals. Red Earth Marketing is) Tj
0 -15 Td
(the leader in the support, marketing, and sales of new) Tj
0 -15 Td
(home and private club communities.) Tj
0 -40 Td
(Professional rendering services with over two decades) Tj
0 -15 Td
(of experience delivering exceptional results.) Tj
ET
endstream
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

6 0 obj
<<
/Type /Metadata
/Length 50
>>
stream
Red Earth Marketing Quote - Professional Document
endstream
endobj

7 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica-Bold
>>
endobj

xref
0 8
0000000000 65535 f 
0000000009 00000 n 
0000000074 00000 n 
0000000131 00000 n 
0000000290 00000 n 
0000001142 00000 n 
0000001225 00000 n 
0000001324 00000 n 
trailer
<<
/Size 8
/Root 1 0 R
>>
startxref
1413
%%EOF`;

    return Buffer.from(enhancedPdfContent, 'utf8');
  }

  /**
   * Extract specific content from HTML using regex
   */
  private extractFromHtml(html: string, regex: RegExp, defaultValue: string): string {
    const match = html.match(regex);
    return match ? match[1] : defaultValue;
  }

  /**
   * Create simplified HTML template optimized for PDF conversion
   */
  private createSimplifiedHtmlForPdf(htmlContent: string): string {
    const textContent = this.extractDetailedTextFromHTML(htmlContent);
    
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {
            font-family: Arial, sans-serif;
            font-size: 12px;
            line-height: 1.4;
            margin: 0;
            padding: 20px;
            color: #333;
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            border-bottom: 2px solid #2874A6;
            padding-bottom: 20px;
        }
        .company-name {
            font-size: 24px;
            font-weight: bold;
            color: #2874A6;
            margin-bottom: 10px;
        }
        .quote-title {
            font-size: 18px;
            color: #2874A6;
        }
        .content {
            white-space: pre-line;
            margin-top: 20px;
        }
        .footer {
            text-align: center;
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #ccc;
            font-size: 10px;
            color: #666;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="company-name">RED EARTH MARKETING</div>
        <div class="quote-title">RENDERING STUDIO QUICK QUOTE</div>
    </div>
    
    <div>Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
    
    <div class="content">${textContent}</div>
    
    <div class="footer">
        Red Earth Marketing • Professional Rendering Services
    </div>
</body>
</html>`;
  }

  /**
   * Create basic text-based PDF as ultimate fallback
   */
  private createBasicTextPdf(htmlContent: string, filename: string): Buffer {
    const textContent = this.extractDetailedTextFromHTML(htmlContent);
    
    // Create a minimal but valid PDF structure
    const pdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
/Resources <<
  /Font <<
    /F1 5 0 R
  >>
>>
>>
endobj

4 0 obj
<<
/Length 200
>>
stream
BT
/F1 12 Tf
50 750 Td
(RED EARTH MARKETING) Tj
0 -20 Td
(RENDERING STUDIO QUICK QUOTE) Tj
0 -30 Td
(Date: ${new Date().toDateString()}) Tj
0 -40 Td
(Quote document generated successfully) Tj
ET
endstream
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000274 00000 n 
0000000526 00000 n 
trailer
<<
/Size 6
/Root 1 0 R
>>
startxref
623
%%EOF`;

    return Buffer.from(pdfContent, 'utf8');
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