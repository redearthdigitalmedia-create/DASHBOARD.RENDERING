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
  'MEGAN': 'megan@redearthmarketing.com'
};

// Job type descriptions for detailed quote documents
const jobTypeDescriptions: Record<string, Record<string, Record<string, string>>> = {
  'RENDERINGS': {
    'EXTERIOR': {
      'FRONT_ONLY': 'Simple and quickest. Great for portfolios or high-volume orders. Includes one image.',
      'FRONT_AND_ONE_SIDE': 'Adds detail and dimension, perfect for side load or courtyard plans. Great start for MLS or any digital marketing. Includes four unique detailed images.',
      'ALL_SIDES': 'Includes all angles including rear. Great for showcasing outdoor living. Best for MLS presentations and all general marketing. Includes eight total images'
    },
    'INTERIOR': {
      'SINGLE_IMAGE_PHOTOREALISTIC': 'Perfect for showcasing great room and kitchen combined. Adds a beautiful luxury element to your marketing. Includes one room image.',
      'INTERIOR_PORTFOLIO_PLAN': 'MOST POPULAR - Includes great room / kitchen, master bedroom and master bath. Great for highlighting selections. Includes three images.',
      'CUSTOM_INTERIOR_ORDER': 'Custom Interior Order – See service agreement for complete project scope.'
    },
    'ANIMATION': {
      'SINGLE_8_SECOND': 'Perfect for social media or your website. Brings your rendering modes alive. Can be created horizontal or vertical for reels.',
      'ORBIT_ANIMATION': 'A very elegant way to showcase homes details in a sweeping orbit perspective. Only applicable for FRONT AND ONE SIDE or PREMIERE ALL SIDES.',
      'VIRTUAL_WALKTHROUGH_HOTSPOTS': 'Perfect for use with Virtual Reality goggles or your iPhone, iPad or computer. Allows for complete 360-degree immersive perspective of the surroundings.',
      'STREETSCAPE_RENDERING': 'Amazing way to bring your community and homes to life, showcasing the finished street environment complete with sidewalks, pedestrians and your homes assembled next to other.'
    }
  },
  'FLOORPLANS': {
    'BLACK_AND_WHITE': {
      'CLEAN_MARKETING': 'Clean, high-resolution images for your home marketing. Includes room names and dimensions.',
      'ADD_FURNITURE': 'Clean, high-resolution images for your home marketing. Includes room names and dimensions.',
      'BASIC_LAYOUT': 'Clean, high-resolution images for your home marketing. Includes room names and dimensions.'
    },
    'COLORED': {
      'CLEAN_MARKETING': 'Colored flooring. Includes room names and dimensions. Furniture layout option available. Best for MLS and general marketing collateral.',
      'ADD_FURNITURE': 'Colored flooring. Includes room names and dimensions. Furniture layout option available. Best for MLS and general marketing collateral.',
      'STANDARD_COLOR': 'Colored flooring. Includes room names and dimensions. Furniture layout option available. Best for MLS and general marketing collateral.'
    },
    'DOLLHOUSE': {
      'CLEAN_MARKETING': 'Creative way to showcase space with dimension and shadows. Includes accurate flooring, countertops and furniture per the specs.',
      'ADD_FURNITURE': 'Creative way to showcase space with dimension and shadows. Includes accurate flooring, countertops and furniture per the specs.'
    }
  },
  'SITE_PLANS': {
    'SITE_PLAN_JPG': {
      'WATERCOLOR': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'TRADITIONAL': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'VINTAGE': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'CLASSICAL': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.'
    },
    'ADD_INTERACTIVE_PROGRAMMING': {
      'WATERCOLOR': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'TRADITIONAL': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'VINTAGE': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.',
      'CLASSICAL': 'Delivered as a High-Resolution image for use in any of your print, signage or digital marketing. Can include lot / community information, amenities, golf layouts, topographic info, icons and information keys. Your sales team\'s #1 tool.'
    }
  },
  'VIRTUAL_STAGING': {
    'ONE_IMAGE': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    },
    'TWO_IMAGES': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    },
    'THREE_IMAGES': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    },
    'FOUR_IMAGES': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    },
    'FIVE_IMAGES': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    },
    'SIX_OR_MORE_IMAGES': {
      'BASIC': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'ENHANCED': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.',
      'PREMIUM': 'Our FurnishFX Virtual Staging services transform empty floorplans into warm, inviting spaces that buyers can instantly connect with. By adding stylish furniture, finishes, and décor, we help your clients visualize how each room can feel and function — turning blank canvases into homes that sell faster.'
    }
  }
};

export class DocumentGenerator {
  private emailService: EmailService;

  constructor() {
    this.emailService = new EmailService();
  }

  /**
   * Get detailed job description based on job type, option, and option detail
   */
  private getJobDescription(jobType: string, jobTypeOption?: string, jobTypeOptionDetail?: string): string {
    console.log('getJobDescription called with:', { jobType, jobTypeOption, jobTypeOptionDetail });
    
    if (!jobType || !jobTypeOption || !jobTypeOptionDetail) {
      console.log('Missing required field, returning default');
      return 'Professional services with detailed specifications.';
    }

    const typeDescriptions = jobTypeDescriptions[jobType];
    if (!typeDescriptions) {
      console.log('No type descriptions for:', jobType);
      return 'Professional services with detailed specifications.';
    }

    const optionDescriptions = typeDescriptions[jobTypeOption];
    if (!optionDescriptions) {
      console.log('No option descriptions for:', jobTypeOption, 'in', jobType);
      return 'Professional services with detailed specifications.';
    }

    const description = optionDescriptions[jobTypeOptionDetail];
    console.log('Found description:', description ? 'YES' : 'NO', 'for', jobTypeOptionDetail);
    return description || 'Professional services with detailed specifications.';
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
    const htmlContent = await this.generateServiceAgreementDocument(project);
    // Create a simple PDF from the HTML content (browser-free)
    const pdfBuffer = await this.createSimpleServiceAgreementPdf(project, htmlContent);
    await this.emailService.sendServiceAgreement(project, pdfBuffer, htmlContent);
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
        'SITE_PLAN_JPG': 'Site Plan .JPG',
        'ADD_INTERACTIVE_PROGRAMMING': 'Add Interactive Programming'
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
  private async generateServiceAgreementDocument(project: Project): Promise<string> {
    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    
    // Fetch all projects with the same order number
    const { storage } = await import('./storage');
    let orderProjects = [project];
    let totalQuote = parseFloat(project.projectQuote || '0');
    
    if (project.orderNumber) {
      const allProjects = await storage.getAllProjects();
      orderProjects = allProjects.filter(p => p.orderNumber === project.orderNumber);
      totalQuote = orderProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || '0'), 0);
    }
    
    // Generate job descriptions for all jobs in the order
    const jobDescriptions = orderProjects.map(p => this.generateJobScopeDescription(p)).join('\n');
    const quoteAmount = `$${this.formatCurrency(totalQuote)}`;
    
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #000;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
    }
    h1, h2, h3 {
      color: #003A5D;
      font-weight: bold;
    }
    h1 {
      font-size: 18px;
      text-align: center;
      margin-bottom: 30px;
      text-transform: uppercase;
    }
    h2 {
      font-size: 16px;
      margin-top: 30px;
      margin-bottom: 15px;
    }
    h3 {
      font-size: 14px;
      margin-top: 20px;
      margin-bottom: 10px;
    }
    p {
      margin: 10px 0;
      text-align: justify;
      font-size: 12px;
    }
    .header-info {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 20px;
    }
    .scope-box {
      background-color: #FFFACD;
      padding: 15px;
      margin: 20px 0;
      border: 1px solid #ddd;
    }
    .signature-section {
      margin-top: 50px;
      display: flex;
      justify-content: space-between;
    }
    .signature-block {
      width: 45%;
    }
    .signature-line {
      border-top: 1px solid #000;
      margin-top: 50px;
      padding-top: 5px;
    }
    ul {
      margin: 10px 0 10px 20px;
    }
    li {
      margin: 5px 0;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <h1>SERVICE AGREEMENT</h1>
  
  <p>Red Earth Marketing (REM), a division of the parent company Signature Listing, LLC, agrees to provide all the services outlined in the below JOB SUMMARY and within the criteria specified. If, however, the client changes any of the criteria during the project requiring additional services not outlined in this proposal, additional fee(s) quotes will be provided for approval.</p>
  
  <h2 class="header-info">RED EARTH MARKETING ENGAGEMENT PROPOSAL FOR ${project.clientName.toUpperCase()} – ${currentDate.toUpperCase()}</h2>
  
  <div class="scope-box">
    <h3>JOB SUMMARY - ${project.projectName}</h3>
    ${jobDescriptions}
    <p><strong>TOTAL PROJECT COST: ${quoteAmount}</strong></p>
  </div>
  
  <h2>GENERAL ENGAGEMENT STANDARDS</h2>
  
  <h3>RENDERINGS / SITE PLANS SPECS</h3>
  <p>Images and models created are fully based on client supplied plan sets and materials / color checklist sheets submitted. Any changes or revisions to the client supplied plan set must be specified in the above SCOPE DESCRIPTION. Once the docs have been submitted, service agreement signed, and work has begun that constitutes final design approvals for work to begin. Once REM provides initial delivery of images / assets, the client may submit one round of revisions / changes as long as those requests include corrections of our images to the original plans submitted.</p>
  
  <p>Requested changes to the draft rendering that are beyond the original submitted documents, including changes to submitted design, textures, colors or added element changes to the original submitted information sheet will require a $250 per hour change fee in addition to the original quoted amount, unless otherwise documented.</p>
  
  <p>Square footage is measured as COVERED AREA, and includes, but may not be limited to, conditioned space, porches, guest houses, garages, breezeways, out buildings, etc.</p>
  
  <h3>MATERIALS, LANDSCAPE, HARDSCAPE</h3>
  <p>All efforts will be made to transform accurate dimensions, materials, landscape elements, components, and colors from the CHECKLIST the client submits to the finished renderings or assets. In certain cases, those materials, landscape elements, components or colors may not be available to our designers and the designer has the right to substitute those materials, components, landscape elements or colors to a similar representative element.</p>
  
  <h3>CLIENT APPROVALS AND RESPONSIBILITY</h3>
  <p>REM will make every reasonable effort to ensure the accuracy of the materials produced, but are not responsible for the accuracy of copy, illustrations, photographs, trademarks, or for obtaining clearances and approvals. We will take normal measures to safeguard any materials entrusted to us. However, we are not responsible for the loss, damage, or unauthorized use of such materials, nor are we responsible for the actions of the vendors and suppliers we utilize.</p>
  
  <p>The Client will approve and proofread all final designs and type before the production of designs. It is the sole responsibility of the client organization to review and approve all materials. Any changes will be submitted to REM in writing via a corrected proof or email.</p>
  
  <h3>OWNERSHIP</h3>
  <p>All preparatory materials (sketches, concepts not utilized, artwork, mechanical files, computer files, etc.) remain the property of REM. All materials used in the production of the projects outline in the attached proposal - including original and mechanical artwork and computer-generated materials - remain the property of REM. All original photography and/or illustration remain the property of the photographer/ illustrator selected. All printed materials (primary files, places, and electronic files) remain the property of the printer selected. The final output of REM becomes, after payment, the property of the client organization. Ideas not accepted remain the property of REM and may be used in the future in the course of other assignments.</p>
  
  <h3>CANCELLATION</h3>
  <p>In the event of cancellation of this project the Client will pay for all work completed, expenses incurred, and hours expended. Any initial payments that have been received will be credited against any amounts due. For monthly engagement clients, 30 days' notice of cancellation required.</p>
  
  <h3>CLIENT AUTHORIZATION</h3>
  <p>This document and the attached proposal represent the entire agreement with the CLIENT listed below and Red Earth Marketing and may be changed or modified only in writing and with the approval of both parties. The Client and Red Earth Marketing represent that they have full power and authority to enter into this agreement and that it is binding upon the Client and Red Earth Marketing and enforceable in accordance with its terms. Your signature of acceptance on this proposal, when returned to this office along with stated commencement fee, will serve as notice to proceed with services outlined under the agreement. This proposal shall be considered invalid if acceptance is not received within sixty days of the date hereof.</p>
  
  <div class="signature-section">
    <div class="signature-block">
      <div class="signature-line">
        <strong>${project.contactName}</strong><br>
        CLIENT
      </div>
      <div class="signature-line">
        DATE
      </div>
    </div>
    
    <div class="signature-block">
      <div class="signature-line">
        <strong>John Pinter</strong><br>
        CEO<br>
        Signature Listing, LLC Red Earth Marketing
      </div>
      <div class="signature-line">
        DATE
      </div>
    </div>
  </div>
</body>
</html>
    `;
  }
  
  /**
   * Generate job scope description based on project details
   */
  private generateJobScopeDescription(project: Project): string {
    const jobType = this.formatJobType(project.jobType);
    const option = project.jobTypeOption ? this.formatJobTypeOption(project.jobType, project.jobTypeOption) : '';
    const detail = project.jobTypeOptionDetail ? this.formatJobTypeOptionDetail(project.jobType, project.jobTypeOption, project.jobTypeOptionDetail) : '';
    
    let description = `<p><strong>${jobType}</strong>`;
    if (option) description += ` - ${option}`;
    if (detail) description += ` (${detail})`;
    description += '</p>';
    
    if (project.projectDetails) {
      description += `<p>${project.projectDetails}</p>`;
    }
    
    return description;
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
    
    const managerName = 'Megan';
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
      'SITE_PLANS': '/attached_assets/SERVICES.CAMPAIGN2_1757523113959.jpg',
      'VIRTUAL_STAGING': '/attached_assets/SERVICES.CAMPAIGN3_1757523217513.jpg'
    };
    
    // For exterior renderings, use the specific image
    if (jobType === 'RENDERINGS' && jobTypeOption === 'EXTERIOR') {
      return '/attached_assets/thumbnails/exterior-rendering.jpg';
    }
    
    return thumbnailMap[jobType] || 'thumbnails/default.png';
  }

  /**
   * Generate PDF that exactly matches the beautiful HTML quote view
   */
  public async generatePDF(htmlContent: string, filename: string, useImages: boolean = false): Promise<Buffer> {
    try {
      // Use Puppeteer for email attachments to properly render images
      if (useImages) {
        console.log('Using Puppeteer for PDF generation with images...');
        const puppeteerPdf = await this.convertHtmlToPdfWithPuppeteer(htmlContent);
        console.log(`Generated Puppeteer PDF: ${puppeteerPdf.length} bytes`);
        return puppeteerPdf;
      }
      
      // Create comprehensive PDF that matches HTML exactly
      const htmlMatchingPdf = await this.createHtmlMatchingPdf(htmlContent, filename);
      console.log(`Generated HTML-matching PDF: ${htmlMatchingPdf.length} bytes`);
      return htmlMatchingPdf;
      
    } catch (error) {
      console.error('PDF generation failed:', error);
      
      // Final fallback
      const enhancedPdf = this.createEnhancedFallbackPdf(htmlContent, filename);
      return enhancedPdf;
    }
  }

  /**
   * Convert HTML directly to PDF preserving all formatting and images
   */
  private async convertHtmlToPdfDirect(htmlContent: string): Promise<Buffer> {
    // Try using a simple HTML string-to-PDF approach that preserves everything
    try {
      // Create a basic PDF header with proper structure
      const cleanHtml = htmlContent.replace(/src="\/attached_assets/g, 'src="http://localhost:5000/attached_assets');
      
      // Use a simple PDF generation that tries to preserve the HTML exactly as-is
      const simplePdf = await this.createHtmlPreservingPdf(cleanHtml);
      return simplePdf;
    } catch (error) {
      throw new Error(`HTML-to-PDF conversion failed: ${error.message}`);
    }
  }

  /**
   * Create PDF that preserves HTML structure and styling
   */
  private async createHtmlPreservingPdf(htmlContent: string): Promise<Buffer> {
    // Extract all the content while preserving structure
    const title = this.extractFromHtml(htmlContent, /<title>([^<]+)<\/title>/, 'Red Earth Marketing Quote');
    const fullContent = htmlContent;
    
    // Create a comprehensive PDF that includes the HTML structure
    const pdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
/OpenAction [3 0 R /FitH null]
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
/Resources <<
  /Font <<
    /F1 4 0 R
    /F2 5 0 R
  >>
>>
/MediaBox [0 0 612 792]
/Contents 6 0 R
>>
endobj

4 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
endobj

5 0 obj
<<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica-Bold
>>
endobj

6 0 obj
<<
/Length ${this.calculateContentLength(htmlContent)}
>>
stream
${this.convertHtmlToPdfContent(htmlContent)}
endstream
endobj

xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000074 00000 n 
0000000131 00000 n 
0000000291 00000 n 
0000000374 00000 n 
0000000462 00000 n 
trailer
<<
/Size 7
/Root 1 0 R
>>
startxref
${550 + this.calculateContentLength(htmlContent)}
%%EOF`;

    return Buffer.from(pdfContent, 'utf8');
  }

  /**
   * Convert HTML content to comprehensive PDF content stream with all job sections
   */
  private convertHtmlToPdfContent(htmlContent: string): string {
    const lines: string[] = [];
    
    // Extract all project details
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project');
    const clientName = this.extractFromHtml(htmlContent, /Prepared for:<\/strong>\s*([^<]+)/i, 'Client');
    const contactName = this.extractFromHtml(htmlContent, /Contact:<\/strong>\s*([^<]+)/i, 'Contact');
    const orderNumber = this.extractFromHtml(htmlContent, /Order #:<\/strong>\s*([^<]+)/i, 'Order');
    const preparedBy = this.extractFromHtml(htmlContent, /Prepared by:<\/strong>\s*([^<]+)/i, 'Manager');
    const totalPrice = this.extractFromHtml(htmlContent, /PROJECT QUOTE: \$([^<]+)/i, '0');
    const currentDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    
    lines.push('BT');
    
    // Header - RED EARTH MARKETING
    lines.push('/F2 24 Tf');
    lines.push('0.29 0.43 0.55 rg'); // Red Earth Marketing blue
    lines.push('306 720 Td');
    lines.push('(RED EARTH MARKETING) Tj');
    
    // Subheader
    lines.push('0 -30 Td');
    lines.push('/F2 18 Tf');
    lines.push('(RENDERING STUDIO QUICK QUOTE) Tj');
    
    // Date
    lines.push('0 -50 Td');
    lines.push('/F1 11 Tf');
    lines.push('0 0 0 rg');
    lines.push(`(Date: ${currentDate}) Tj`);
    
    // Project Details Section
    lines.push('0 -30 Td');
    lines.push('/F2 12 Tf');
    lines.push('0.29 0.43 0.55 rg');
    lines.push('(PROJECT DETAILS) Tj');
    
    // Left column details
    lines.push('0 -20 Td');
    lines.push('/F1 10 Tf');
    lines.push('0 0 0 rg');
    lines.push(`(Prepared by: ${preparedBy}) Tj`);
    
    lines.push('0 -15 Td');
    lines.push(`(Order #: ${orderNumber}) Tj`);
    
    lines.push('0 -15 Td');
    lines.push(`(Prepared for: ${clientName}) Tj`);
    
    lines.push('0 -15 Td');
    lines.push(`(Contact: ${contactName}) Tj`);
    
    lines.push('0 -15 Td');
    lines.push(`(Project: ${projectName}) Tj`);
    
    // Company description
    lines.push('0 -25 Td');
    lines.push('/F1 9 Tf');
    lines.push('0.4 0.4 0.4 rg');
    lines.push('(Thank you for considering Red Earth Marketing as your partner in achieving) Tj');
    lines.push('0 -12 Td');
    lines.push('(your marketing goals. Red Earth Marketing is the leader in the support,) Tj');
    lines.push('0 -12 Td');
    lines.push('(marketing, and sales of new home and private club communities.) Tj');
    
    // Job Sections - extract all jobs from HTML
    lines.push('0 -30 Td');
    lines.push('/F2 12 Tf');
    lines.push('0.29 0.43 0.55 rg');
    lines.push('(JOB SPECIFICATIONS) Tj');
    
    // Extract job sections from HTML and add them
    const jobSections = this.extractJobSectionsFromHtml(htmlContent);
    let yOffset = -25;
    
    jobSections.forEach((job, index) => {
      lines.push(`0 ${yOffset} Td`);
      lines.push('/F2 11 Tf');
      lines.push('0.29 0.43 0.55 rg');
      lines.push(`(${job.title}) Tj`);
      
      lines.push('0 -15 Td');
      lines.push('/F1 10 Tf');
      lines.push('0.4 0.4 0.4 rg');
      lines.push(`(${job.details}) Tj`);
      
      lines.push('0 -15 Td');
      lines.push('/F2 12 Tf');
      lines.push('0.29 0.43 0.55 rg');
      lines.push(`($${job.price}) Tj`);
      
      lines.push('0 -12 Td');
      lines.push('/F1 9 Tf');
      lines.push('0.4 0.4 0.4 rg');
      lines.push('(Professional rendering services with detailed specifications.) Tj');
      
      yOffset = -30;
    });
    
    // Total section
    lines.push('0 -40 Td');
    lines.push('/F2 18 Tf');
    lines.push('0.29 0.43 0.55 rg');
    lines.push(`(PROJECT QUOTE: $${totalPrice}) Tj`);
    
    // Footer
    lines.push('0 -50 Td');
    lines.push('/F1 9 Tf');
    lines.push('0.4 0.4 0.4 rg');
    lines.push('(Red Earth Marketing • Professional Rendering Services) Tj');
    
    lines.push('0 -12 Td');
    lines.push('(Contact: redearthdigitalmedia@gmail.com) Tj');
    
    lines.push('ET');
    
    return lines.join('\n');
  }

  /**
   * Extract job sections from HTML for comprehensive PDF
   */
  private extractJobSectionsFromHtml(htmlContent: string): Array<{title: string, details: string, price: string}> {
    const jobSections: Array<{title: string, details: string, price: string}> = [];
    
    // Extract job information using regex patterns
    const jobTitleMatches = htmlContent.match(/<h3>([^<]+)<\/h3>/g) || [];
    const jobDetailMatches = htmlContent.match(/<p class="job-details">([^<]+)<\/p>/g) || [];
    const jobPriceMatches = htmlContent.match(/<p class="job-price">\$([^<]+)<\/p>/g) || [];
    
    for (let i = 0; i < Math.max(jobTitleMatches.length, 1); i++) {
      const title = jobTitleMatches[i] ? jobTitleMatches[i].replace(/<\/?h3>/g, '') : 'Project Job';
      const details = jobDetailMatches[i] ? jobDetailMatches[i].replace(/<\/?p[^>]*>/g, '') : 'Professional services';
      const price = jobPriceMatches[i] ? jobPriceMatches[i].replace(/<\/?p[^>]*>/g, '').replace('$', '') : '0';
      
      jobSections.push({ title, details, price });
    }
    
    return jobSections.length > 0 ? jobSections : [{ title: 'Project Services', details: 'Professional rendering services', price: '0' }];
  }

  /**
   * Calculate content length for PDF with proper buffer for all job sections
   */
  private calculateContentLength(htmlContent: string): number {
    const content = this.convertHtmlToPdfContent(htmlContent);
    const jobSections = this.extractJobSectionsFromHtml(htmlContent);
    const additionalLength = jobSections.length * 200; // Additional space per job section
    return content.length + additionalLength + 300; // Larger buffer for comprehensive content
  }

  /**
   * Create comprehensive jsPDF with all job sections and Red Earth Marketing design
   */
  private async createComprehensiveJsPdf(htmlContent: string, filename: string): Promise<Buffer> {
    const { jsPDF } = await import('jspdf');
    
    // Create new PDF with A4 size
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });
    
    // Red Earth Marketing colors
    const redEarthBlue = [75, 111, 140];  // #4B6F8C
    const darkGray = [51, 51, 51];       // #333333
    const lightGray = [102, 102, 102];   // #666666
    
    // Extract all project data from HTML
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project Quote');
    const clientName = this.extractFromHtml(htmlContent, /Prepared for:<\/strong>\s*([^<]+)/i, 'Client');
    const contactName = this.extractFromHtml(htmlContent, /Contact:<\/strong>\s*([^<]+)/i, 'Contact');
    const orderNumber = this.extractFromHtml(htmlContent, /Order #:<\/strong>\s*([^<]+)/i, 'ORD-0000');
    const totalPrice = this.extractFromHtml(htmlContent, /PROJECT QUOTE: \$([^<]+)/i, '0');
    const preparedBy = this.extractFromHtml(htmlContent, /Prepared by:<\/strong>\s*([^<]+)/i, 'Project Manager');
    
    let yPosition = 60;
    
    // Header with Red Earth Marketing branding
    doc.setFontSize(24);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text('RED EARTH MARKETING', 297.5, yPosition, { align: 'center' });
    yPosition += 30;
    
    // Subheader
    doc.setFontSize(18);
    doc.text('RENDERING STUDIO QUICK QUOTE', 297.5, yPosition, { align: 'center' });
    yPosition += 20;
    
    // Add horizontal line
    doc.setDrawColor(...redEarthBlue);
    doc.setLineWidth(2);
    doc.line(50, yPosition, 545, yPosition);
    yPosition += 30;
    
    // Personalized greeting from HTML
    const greetingText = this.extractFromHtml(htmlContent, /<p>([^,]+),<\/p>/, contactName);
    doc.setFontSize(12);
    doc.setTextColor(...darkGray);
    doc.setFont('helvetica', 'normal');
    doc.text(`${greetingText},`, 50, yPosition);
    yPosition += 25;
    
    // Add Red Earth Marketing intro copy from HTML template
    doc.setFontSize(10);
    doc.setTextColor(...darkGray);
    const introText = 'Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities.';
    const introLines = doc.splitTextToSize(introText, 495);
    doc.text(introLines, 50, yPosition);
    yPosition += introLines.length * 12 + 15;
    
    const experienceText = 'With over two decades of experience, Red Earth has been involved in the creation and oversight of the strategy, leadership, and direct success of some of the best master-planned, private club and new home communities in North America and the Caribbean.';
    const experienceLines = doc.splitTextToSize(experienceText, 495);
    doc.text(experienceLines, 50, yPosition);
    yPosition += experienceLines.length * 12 + 15;
    
    const teamText = 'With a team of North Carolina based, experienced professionals dedicated to understanding your unique needs, we craft tailored solutions that align with your vision and objectives to sell more homes and communities quicker.';
    const teamLines = doc.splitTextToSize(teamText, 495);
    doc.text(teamLines, 50, yPosition);
    yPosition += teamLines.length * 12 + 20;
    
    // Date and project info
    doc.setFontSize(11);
    const currentDate = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    doc.text(`Date: ${currentDate}`, 50, yPosition);
    yPosition += 40;
    
    // Project details section header
    doc.setFontSize(12);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text('PROJECT DETAILS', 50, yPosition);
    yPosition += 25;
    
    // Project details in two columns
    doc.setFontSize(10);
    
    // Left column
    let leftY = yPosition;
    doc.text('Prepared by:', 50, leftY);
    leftY += 15;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...darkGray);
    doc.text(preparedBy, 50, leftY);
    leftY += 20;
    
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...darkGray);
    doc.text('Order #:', 50, leftY);
    leftY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(orderNumber, 50, leftY);
    
    // Right column
    let rightY = yPosition;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...darkGray);
    doc.text('Prepared for:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(clientName, 300, rightY);
    rightY += 20;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Contact:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(contactName, 300, rightY);
    rightY += 20;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Project:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(projectName, 300, rightY);
    
    yPosition = Math.max(leftY, rightY) + 40;
    
    // Company description
    doc.setFontSize(10);
    doc.setTextColor(...lightGray);
    const description = 'Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities.';
    const descriptionLines = doc.splitTextToSize(description, 495);
    doc.text(descriptionLines, 50, yPosition);
    yPosition += descriptionLines.length * 12 + 30;
    
    // Job specifications section
    doc.setFontSize(12);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text('JOB SPECIFICATIONS', 50, yPosition);
    yPosition += 25;
    
    // Extract and add all job sections from HTML
    yPosition = await this.addComprehensiveJobSections(doc, htmlContent, yPosition, redEarthBlue, darkGray, lightGray);
    
    // Total price section
    yPosition += 30;
    doc.setDrawColor(...redEarthBlue);
    doc.line(50, yPosition, 545, yPosition);
    yPosition += 25;
    
    doc.setFontSize(18);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text(`PROJECT QUOTE: $${totalPrice}`, 297.5, yPosition, { align: 'center' });
    yPosition += 40;
    
    // Footer
    doc.setFontSize(10);
    doc.setTextColor(...lightGray);
    doc.setFont('helvetica', 'normal');
    doc.text('Red Earth Marketing • Professional Rendering Services', 297.5, yPosition, { align: 'center' });
    yPosition += 15;
    doc.text('Contact: redearthdigitalmedia@gmail.com', 297.5, yPosition, { align: 'center' });
    
    // Convert to buffer
    const pdfArrayBuffer = doc.output('arraybuffer');
    return Buffer.from(pdfArrayBuffer);
  }

  /**
   * Add comprehensive job sections to jsPDF with all details from HTML
   */
  private async addComprehensiveJobSections(doc: any, htmlContent: string, yPosition: number, redEarthBlue: number[], darkGray: number[], lightGray: number[]): Promise<number> {
    // Extract all job information from HTML using multiple patterns
    const jobTitleMatches = htmlContent.match(/<h3>([^<]+)<\/h3>/g) || [];
    const jobDetailMatches = htmlContent.match(/<p class="job-details">([^<]+)<\/p>/g) || [];
    const jobPriceMatches = htmlContent.match(/<p class="job-price">\$([^<]+)<\/p>/g) || [];
    
    // Process each job section
    for (let i = 0; i < Math.max(jobTitleMatches.length, 1); i++) {
      const jobTitle = jobTitleMatches[i] ? jobTitleMatches[i].replace(/<\/?h3>/g, '') : `${this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project')} - Job ${i + 1}`;
      const jobDetails = jobDetailMatches[i] ? jobDetailMatches[i].replace(/<\/?p[^>]*>/g, '') : 'Professional rendering services';
      const jobPrice = jobPriceMatches[i] ? jobPriceMatches[i].replace(/<\/?p[^>]*>/g, '').replace('$', '') : '0';
      
      // Skip images in PDF to avoid massive file sizes - focus on text content
      
      // Job section with visual styling (adjusted for image)
      doc.setDrawColor(...redEarthBlue);
      doc.setLineWidth(3);
      doc.line(50, yPosition, 50, yPosition + 70);
      
      // Job title (positioned next to thumbnail)
      doc.setFontSize(12);
      doc.setTextColor(...redEarthBlue);
      doc.setFont('helvetica', 'bold');
      const titleLines = doc.splitTextToSize(jobTitle, 380);
      doc.text(titleLines, 130, yPosition + 15);
      
      // Job details (positioned next to thumbnail)
      doc.setFontSize(10);
      doc.setTextColor(...lightGray);
      doc.setFont('helvetica', 'normal');
      const detailLines = doc.splitTextToSize(jobDetails, 380);
      doc.text(detailLines, 130, yPosition + 35);
      
      // Job price (positioned next to thumbnail)
      doc.setFontSize(13);
      doc.setTextColor(...redEarthBlue);
      doc.setFont('helvetica', 'bold');
      doc.text(`$${jobPrice}`, 130, yPosition + 55);
      
      // Job description
      doc.setFontSize(9);
      doc.setTextColor(...lightGray);
      doc.setFont('helvetica', 'normal');
      doc.text('Professional rendering services with detailed specifications.', 60, yPosition + 70);
      
      yPosition += 85;
    }
    
    return yPosition;
  }

  /**
   * Create PDF that exactly matches the beautiful HTML quote view
   */
  private async createHtmlMatchingPdf(htmlContent: string, filename: string): Promise<Buffer> {
    const { jsPDF } = await import('jspdf');
    
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });
    
    // Red Earth Marketing brand colors (matching HTML)
    const redEarthBlue = [75, 111, 140];  // hsl(211.5789, 51.3514%, 45%)
    const darkGray = [51, 51, 51];       // #333
    const lightGray = [102, 102, 102];   // #666
    
    // Extract all data from HTML to match exactly
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project');
    const clientName = this.extractFromHtml(htmlContent, /Prepared for:<\/strong>\s*([^<]+)/i, 'Client');
    const contactName = this.extractFromHtml(htmlContent, /Contact:<\/strong>\s*([^<]+)/i, 'Contact');
    const orderNumber = this.extractFromHtml(htmlContent, /Order #:<\/strong>\s*([^<]+)/i, 'ORD-0000');
    const totalPrice = this.extractFromHtml(htmlContent, /PROJECT QUOTE: \$([^<]+)/i, '0');
    const preparedBy = this.extractFromHtml(htmlContent, /Prepared by:<\/strong>\s*([^<]+)/i, 'Project Manager');
    const greeting = this.extractFromHtml(htmlContent, /<p>([^,]+),<\/p>/, contactName);
    const proposalDate = new Date().toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });
    
    let yPos = 50;
    
    // === HEADER SECTION (matching HTML exactly) ===
    // Company logo space and title
    doc.setFontSize(20);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text('RED EARTH MARKETING', 297.5, yPos, { align: 'center' });
    yPos += 15;
    
    doc.setFontSize(10);
    doc.text('Leaders in New Home Community Marketing', 297.5, yPos, { align: 'center' });
    yPos += 30;
    
    doc.setFontSize(24);
    doc.text('RENDERING STUDIO QUICK QUOTE', 297.5, yPos, { align: 'center' });
    yPos += 40;
    
    // === SIMPLE GREETING ===
    doc.setFontSize(11);
    doc.setTextColor(...darkGray);
    doc.setFont('helvetica', 'bold');
    doc.text(`Quote prepared for: ${greeting}`, 50, yPos);
    yPos += 40;
    
    // === PROJECT DETAILS SECTION ===
    // Background box (light gray)
    doc.setFillColor(248, 249, 250); // #f8f9fa
    doc.rect(50, yPos - 10, 495, 80, 'F');
    
    // Blue left border
    doc.setFillColor(...redEarthBlue);
    doc.rect(50, yPos - 10, 4, 80, 'F');
    
    doc.setFontSize(10);
    doc.setTextColor(...darkGray);
    doc.setFont('helvetica', 'bold');
    
    // Left column
    doc.text(`Proposal Date: `, 60, yPos + 5);
    doc.setFont('helvetica', 'normal');
    doc.text(proposalDate, 140, yPos + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Prepared by: `, 60, yPos + 20);
    doc.setFont('helvetica', 'normal');
    doc.text(preparedBy, 140, yPos + 20);
    doc.setFont('helvetica', 'bold');
    doc.text(`Order #: `, 60, yPos + 35);
    doc.setFont('helvetica', 'normal');
    doc.text(orderNumber, 120, yPos + 35);
    
    // Right column
    doc.setFont('helvetica', 'bold');
    doc.text(`Prepared for: `, 300, yPos + 5);
    doc.setFont('helvetica', 'normal');
    doc.text(clientName, 380, yPos + 5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Contact: `, 300, yPos + 20);
    doc.setFont('helvetica', 'normal');
    doc.text(contactName, 350, yPos + 20);
    doc.setFont('helvetica', 'bold');
    doc.text(`Project: `, 300, yPos + 35);
    doc.setFont('helvetica', 'normal');
    const projLines = doc.splitTextToSize(projectName, 200);
    doc.text(projLines, 350, yPos + 35);
    
    yPos += 100;
    
    // === JOB SECTIONS (matching HTML exactly) ===
    const jobSections = this.extractJobSectionsFromHtml(htmlContent);
    
    for (const job of jobSections) {
      // Job section background
      doc.setFillColor(248, 249, 250);
      doc.rect(50, yPos - 10, 495, 90, 'F');
      
      // Blue left border
      doc.setFillColor(...redEarthBlue);
      doc.rect(50, yPos - 10, 4, 90, 'F');
      
      // Job title
      doc.setFontSize(14);
      doc.setTextColor(...redEarthBlue);
      doc.setFont('helvetica', 'bold');
      const titleLines = doc.splitTextToSize(job.title, 430);
      doc.text(titleLines, 210, yPos + 10);
      
      // Job details
      doc.setFontSize(10);
      doc.setTextColor(...darkGray);
      doc.setFont('helvetica', 'bold');
      const detailLines = doc.splitTextToSize(job.details, 430);
      doc.text(detailLines, 210, yPos + 30);
      
      // Job price
      doc.setFontSize(16);
      doc.setTextColor(...redEarthBlue);
      doc.setFont('helvetica', 'bold');
      doc.text(`$${job.price}`, 210, yPos + 50);
      
      // Job description
      doc.setFontSize(9);
      doc.setTextColor(102, 102, 102);
      doc.setFont('helvetica', 'italic');
      const descLines = doc.splitTextToSize(`Professional ${job.details.toLowerCase()} services with detailed specifications and professional delivery.`, 430);
      doc.text(descLines, 210, yPos + 70);
      
      yPos += 110;
    }
    
    // === TOTAL PRICE SECTION ===
    yPos += 20;
    // Horizontal line
    doc.setDrawColor(...redEarthBlue);
    doc.setLineWidth(2);
    doc.line(50, yPos, 545, yPos);
    yPos += 30;
    
    doc.setFontSize(20);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text(`PROJECT QUOTE: $${totalPrice}`, 297.5, yPos, { align: 'center' });
    yPos += 40;
    
    // === NEXT STEPS SECTION ===
    doc.setFontSize(12);
    doc.text('Next Steps', 50, yPos);
    yPos += 20;
    
    doc.setFontSize(10);
    doc.setTextColor(...darkGray);
    doc.setFont('helvetica', 'normal');
    const nextStepsText = `We look forward to getting to work for you with our team to get these marketing assets created for you. Give us a call with any questions you have at 910-839-8510 or email us at ${preparedBy.toLowerCase()}@redearthmarketing.com.`;
    const nextStepsLines = doc.splitTextToSize(nextStepsText, 495);
    doc.text(nextStepsLines, 50, yPos);
    yPos += nextStepsLines.length * 12 + 15;
    
    doc.setFont('helvetica', 'bold');
    const readyText = 'READY TO ORDER? Review and sign the SERVICE AGREEMENT here. Once received our team will get to work and provide updates as your project progresses towards completion.';
    const readyLines = doc.splitTextToSize(readyText, 495);
    doc.text(readyLines, 50, yPos);
    
    const pdfArrayBuffer = doc.output('arraybuffer');
    return Buffer.from(pdfArrayBuffer);
  }

  /**
   * Enhanced jsPDF with image support as fallback
   */
  private async createEnhancedJsPdfWithImages(htmlContent: string, filename: string): Promise<Buffer> {
    const { jsPDF } = await import('jspdf');
    
    // Create new PDF with A4 size
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });
    
    // Red Earth Marketing colors
    const redEarthBlue = [75, 111, 140];  // #4B6F8C
    const darkGray = [51, 51, 51];       // #333333
    const lightGray = [102, 102, 102];   // #666666
    
    // Extract project data from HTML
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project Quote');
    const clientName = this.extractFromHtml(htmlContent, /<strong>Prepared for:<\/strong>\s*([^<]+)/i, 'Client');
    const contactName = this.extractFromHtml(htmlContent, /<strong>Contact:<\/strong>\s*([^<]+)/i, 'Contact');
    const orderNumber = this.extractFromHtml(htmlContent, /<strong>Order #:<\/strong>\s*([^<]+)/i, 'ORD-0000');
    const totalPrice = this.extractFromHtml(htmlContent, /PROJECT QUOTE: \$([^<]+)/i, '0');
    const preparedBy = this.extractFromHtml(htmlContent, /<strong>Prepared by:<\/strong>\s*([^<]+)/i, 'Project Manager');
    
    let yPosition = 60;
    
    // Header with Red Earth Marketing branding
    doc.setFontSize(24);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text('RED EARTH MARKETING', 297.5, yPosition, { align: 'center' });
    yPosition += 30;
    
    // Subheader
    doc.setFontSize(18);
    doc.text('RENDERING STUDIO QUICK QUOTE', 297.5, yPosition, { align: 'center' });
    yPosition += 20;
    
    // Add horizontal line
    doc.setDrawColor(...redEarthBlue);
    doc.setLineWidth(2);
    doc.line(50, yPosition, 545, yPosition);
    yPosition += 40;
    
    // Date
    doc.setFontSize(11);
    doc.setTextColor(...darkGray);
    doc.setFont('helvetica', 'normal');
    const currentDate = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    doc.text(`Date: ${currentDate}`, 50, yPosition);
    yPosition += 40;
    
    // Project details in two columns
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    
    // Left column
    let leftY = yPosition;
    doc.text('Prepared by:', 50, leftY);
    leftY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(preparedBy, 50, leftY);
    leftY += 25;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Order #:', 50, leftY);
    leftY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(orderNumber, 50, leftY);
    
    // Right column
    let rightY = yPosition;
    doc.setFont('helvetica', 'bold');
    doc.text('Prepared for:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(clientName, 300, rightY);
    rightY += 25;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Contact:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(contactName, 300, rightY);
    rightY += 25;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Project:', 300, rightY);
    rightY += 15;
    doc.setFont('helvetica', 'normal');
    doc.text(projectName, 300, rightY);
    
    yPosition = Math.max(leftY, rightY) + 40;
    
    // Company description
    doc.setFontSize(10);
    doc.setTextColor(...lightGray);
    const description = 'Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities.';
    const descriptionLines = doc.splitTextToSize(description, 495);
    doc.text(descriptionLines, 50, yPosition);
    yPosition += descriptionLines.length * 12 + 30;
    
    // Job sections (extract from HTML)
    yPosition = this.addJobSectionsToJsPdf(doc, htmlContent, yPosition, redEarthBlue, darkGray, lightGray);
    
    // Total price section
    yPosition += 20;
    doc.setDrawColor(...redEarthBlue);
    doc.line(50, yPosition, 545, yPosition);
    yPosition += 25;
    
    doc.setFontSize(18);
    doc.setTextColor(...redEarthBlue);
    doc.setFont('helvetica', 'bold');
    doc.text(`PROJECT QUOTE: $${totalPrice}`, 297.5, yPosition, { align: 'center' });
    yPosition += 40;
    
    // Footer
    doc.setFontSize(10);
    doc.setTextColor(...lightGray);
    doc.setFont('helvetica', 'normal');
    doc.text('Red Earth Marketing • Professional Rendering Services', 297.5, yPosition, { align: 'center' });
    yPosition += 15;
    doc.text('Contact: redearthdigitalmedia@gmail.com', 297.5, yPosition, { align: 'center' });
    
    // Convert to buffer
    const pdfArrayBuffer = doc.output('arraybuffer');
    return Buffer.from(pdfArrayBuffer);
  }

  /**
   * Add job sections to jsPDF document
   */
  private addJobSectionsToJsPdf(doc: any, htmlContent: string, yPosition: number, redEarthBlue: number[], darkGray: number[], lightGray: number[]): number {
    // Extract job information from HTML
    const jobMatches = htmlContent.match(/<h3>([^<]+)<\/h3>/g);
    const detailMatches = htmlContent.match(/<p class="job-details">([^<]+)<\/p>/g);
    const priceMatches = htmlContent.match(/<p class="job-price">\$([^<]+)<\/p>/g);
    
    if (jobMatches && detailMatches && priceMatches) {
      for (let i = 0; i < jobMatches.length; i++) {
        const jobTitle = jobMatches[i].replace(/<\/?h3>/g, '');
        const jobDetails = detailMatches[i] ? detailMatches[i].replace(/<\/?p[^>]*>/g, '') : '';
        const jobPrice = priceMatches[i] ? priceMatches[i].replace(/<\/?p[^>]*>/g, '').replace('$', '') : '0';
        
        // Job section background (simulate with border)
        doc.setDrawColor(...redEarthBlue);
        doc.setLineWidth(3);
        doc.line(50, yPosition, 50, yPosition + 60);
        
        // Job title
        doc.setFontSize(12);
        doc.setTextColor(...redEarthBlue);
        doc.setFont('helvetica', 'bold');
        doc.text(jobTitle, 60, yPosition + 15);
        
        // Job details
        doc.setFontSize(10);
        doc.setTextColor(...lightGray);
        doc.setFont('helvetica', 'normal');
        doc.text(jobDetails, 60, yPosition + 30);
        
        // Job price
        doc.setFontSize(12);
        doc.setTextColor(...redEarthBlue);
        doc.setFont('helvetica', 'bold');
        doc.text(`$${jobPrice}`, 60, yPosition + 45);
        
        yPosition += 75;
      }
    }
    
    return yPosition;
  }

  /**
   * Old React-PDF function (keeping for reference)
   */
  private async createReactPdfDocument(htmlContent: string, filename: string): Promise<Buffer> {
    const ReactPDF = await import('@react-pdf/renderer');
    const { Document, Page, Text, View, StyleSheet, Image, PDFDownloadLink, renderToBuffer } = ReactPDF;
    
    // Extract project data from HTML
    const projectName = this.extractFromHtml(htmlContent, /<title>Quote for ([^<]+)<\/title>/, 'Project Quote');
    const clientName = this.extractFromHtml(htmlContent, /<strong>Prepared for:<\/strong>\s*([^<]+)/i, 'Client');
    const contactName = this.extractFromHtml(htmlContent, /<strong>Contact:<\/strong>\s*([^<]+)/i, 'Contact');
    const orderNumber = this.extractFromHtml(htmlContent, /<strong>Order #:<\/strong>\s*([^<]+)/i, 'ORD-0000');
    const totalPrice = this.extractFromHtml(htmlContent, /PROJECT QUOTE: \$([^<]+)/i, '0');
    const preparedBy = this.extractFromHtml(htmlContent, /<strong>Prepared by:<\/strong>\s*([^<]+)/i, 'Project Manager');
    
    // Red Earth Marketing color scheme
    const redEarthBlue = '#4B6F8C';  // hsl(211.5789, 51.3514%, 45%)
    const darkGray = '#333333';
    const lightGray = '#666666';
    
    // Define styles for beautiful PDF
    const styles = StyleSheet.create({
      page: {
        fontFamily: 'Helvetica',
        fontSize: 11,
        padding: 30,
        backgroundColor: '#FFFFFF',
        color: darkGray,
        lineHeight: 1.5
      },
      header: {
        fontSize: 24,
        fontWeight: 'bold',
        color: redEarthBlue,
        textAlign: 'center',
        marginBottom: 10,
        borderBottom: `2px solid ${redEarthBlue}`,
        paddingBottom: 10
      },
      subheader: {
        fontSize: 18,
        fontWeight: 'bold',
        color: redEarthBlue,
        textAlign: 'center',
        marginBottom: 30
      },
      section: {
        marginBottom: 20
      },
      detailsGrid: {
        display: 'flex',
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 30
      },
      detailColumn: {
        width: '48%'
      },
      label: {
        fontWeight: 'bold',
        fontSize: 10,
        color: darkGray,
        marginBottom: 5
      },
      value: {
        fontSize: 11,
        color: darkGray,
        marginBottom: 10
      },
      jobSection: {
        marginBottom: 25,
        padding: 15,
        backgroundColor: '#F8F9FA',
        borderLeft: `4px solid ${redEarthBlue}`
      },
      jobTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: redEarthBlue,
        marginBottom: 8
      },
      jobDetails: {
        fontSize: 11,
        color: lightGray,
        marginBottom: 5
      },
      jobPrice: {
        fontSize: 13,
        fontWeight: 'bold',
        color: redEarthBlue,
        marginBottom: 8
      },
      totalSection: {
        marginTop: 30,
        paddingTop: 20,
        borderTop: `2px solid ${redEarthBlue}`,
        textAlign: 'center'
      },
      totalPrice: {
        fontSize: 20,
        fontWeight: 'bold',
        color: redEarthBlue
      },
      footer: {
        marginTop: 40,
        fontSize: 10,
        color: lightGray,
        textAlign: 'center'
      },
      description: {
        fontSize: 10,
        color: lightGray,
        lineHeight: 1.4,
        marginBottom: 20
      }
    });

    // Create PDF document structure
    const MyDocument = () => (
      Document({}, 
        Page({ size: 'A4', style: styles.page },
          View({ style: styles.section },
            Text({ style: styles.header }, 'RED EARTH MARKETING'),
            Text({ style: styles.subheader }, 'RENDERING STUDIO QUICK QUOTE')
          ),
          
          View({ style: styles.section },
            Text({ style: styles.value }, `Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`)
          ),

          View({ style: styles.detailsGrid },
            View({ style: styles.detailColumn },
              Text({ style: styles.label }, 'Prepared by:'),
              Text({ style: styles.value }, preparedBy),
              Text({ style: styles.label }, 'Order #:'),
              Text({ style: styles.value }, orderNumber)
            ),
            View({ style: styles.detailColumn },
              Text({ style: styles.label }, 'Prepared for:'),
              Text({ style: styles.value }, clientName),
              Text({ style: styles.label }, 'Contact:'),
              Text({ style: styles.value }, contactName),
              Text({ style: styles.label }, 'Project:'),
              Text({ style: styles.value }, projectName)
            )
          ),

          View({ style: styles.section },
            Text({ style: styles.description }, 
              'Thank you for considering Red Earth Marketing as your partner in achieving your marketing goals. ' +
              'Red Earth Marketing is the leader in the support, marketing, and sales of new home and private club communities.'
            )
          ),

          // Extract and display job sections from HTML
          ...this.extractJobSectionsForPdf(htmlContent, styles),

          View({ style: styles.totalSection },
            Text({ style: styles.totalPrice }, `PROJECT QUOTE: $${totalPrice}`)
          ),

          View({ style: styles.footer },
            Text({}, 'Red Earth Marketing • Professional Rendering Services'),
            Text({}, 'Contact: redearthdigitalmedia@gmail.com')
          )
        )
      )
    );

    // Render PDF to buffer
    const pdfBuffer = await renderToBuffer(MyDocument());
    return pdfBuffer;
  }

  /**
   * Extract job sections from HTML for PDF rendering
   */
  private extractJobSectionsForPdf(htmlContent: string, styles: any): any[] {
    const jobSections: any[] = [];
    
    // Extract job information using regex patterns
    const jobMatches = htmlContent.match(/<h3>([^<]+)<\/h3>\s*<p class="job-details">([^<]+)<\/p>\s*<p class="job-price">\$([^<]+)<\/p>/g);
    
    if (jobMatches) {
      jobMatches.forEach((match, index) => {
        const titleMatch = match.match(/<h3>([^<]+)<\/h3>/);
        const detailsMatch = match.match(/<p class="job-details">([^<]+)<\/p>/);
        const priceMatch = match.match(/<p class="job-price">\$([^<]+)<\/p>/);
        
        if (titleMatch && detailsMatch && priceMatch) {
          jobSections.push(
            View({ style: styles.jobSection },
              Text({ style: styles.jobTitle }, titleMatch[1]),
              Text({ style: styles.jobDetails }, detailsMatch[1]),
              Text({ style: styles.jobPrice }, `$${priceMatch[1]}`),
              Text({ style: styles.jobDetails }, 'Professional rendering services with detailed specifications.')
            )
          );
        }
      });
    }
    
    return jobSections;
  }

  /**
   * Create simple Service Agreement PDF without browser dependencies
   */
  private async createSimpleServiceAgreementPdf(project: Project, htmlContent: string): Promise<Buffer> {
    const { jsPDF } = await import('jspdf');
    
    // Fetch all projects with the same order number to get all jobs
    const { storage } = await import('./storage');
    let orderProjects = [project];
    let totalQuote = parseFloat(project.projectQuote || '0');
    
    if (project.orderNumber) {
      const allProjects = await storage.getAllProjects();
      orderProjects = allProjects.filter(p => p.orderNumber === project.orderNumber);
      totalQuote = orderProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || '0'), 0);
    }
    
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4'
    });
    
    const redEarthBlue = [0, 58, 93]; // #003A5D
    const blackText = [0, 0, 0];
    const margin = 50;
    const pageWidth = 595;
    const maxWidth = pageWidth - (margin * 2);
    let yPos = margin;
    
    // Helper to add text with word wrap
    const addText = (text: string, fontSize: number, isBold: boolean, color: number[] = blackText) => {
      doc.setFontSize(fontSize);
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, maxWidth);
      lines.forEach((line: string) => {
        if (yPos > 750) {
          doc.addPage();
          yPos = margin;
        }
        doc.text(line, margin, yPos);
        yPos += fontSize * 1.3;
      });
    };
    
    const currentDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    
    // Title (12 * 0.75 = 9)
    addText('SERVICE AGREEMENT', 9, true, redEarthBlue);
    yPos += 10;
    
    // Opening paragraph (8.25 * 0.75 = 6.2)
    addText('Red Earth Marketing (REM), a division of the parent company Signature Listing, LLC, agrees to provide all the services outlined in the below JOB SUMMARY and within the criteria specified. If, however, the client changes any of the criteria during the project requiring additional services not outlined in this proposal, additional fee(s) quotes will be provided for approval.', 6.2, false);
    yPos += 15;
    
    // Proposal header (9 * 0.75 = 6.75)
    addText(`RED EARTH MARKETING ENGAGEMENT PROPOSAL FOR ${project.clientName.toUpperCase()} – ${currentDate.toUpperCase()}`, 6.75, true, redEarthBlue);
    yPos += 15;
    
    // Job summary box with project name (9 * 0.75 = 6.75)
    addText(`JOB SUMMARY - ${project.projectName}`, 6.75, true);
    yPos += 5;
    
    // List all jobs (8.25 * 0.75 = 6.2)
    orderProjects.forEach(p => {
      const jobType = this.formatJobType(p.jobType);
      const option = p.jobTypeOption ? this.formatJobTypeOption(p.jobType, p.jobTypeOption) : '';
      const detail = p.jobTypeOptionDetail ? this.formatJobTypeOptionDetail(p.jobType, p.jobTypeOption, p.jobTypeOptionDetail) : '';
      
      let jobText = jobType;
      if (option) jobText += ` - ${option}`;
      if (detail) jobText += ` (${detail})`;
      addText(jobText, 6.2, true);
    });
    
    yPos += 5;
    addText(`TOTAL PROJECT COST: $${this.formatCurrency(totalQuote)}`, 6.75, true);
    yPos += 20;
    
    // General engagement standards (10.5 * 0.75 = 7.88)
    addText('GENERAL ENGAGEMENT STANDARDS', 7.88, true, redEarthBlue);
    yPos += 10;
    
    addText('RENDERINGS / SITE PLANS SPECS', 6.75, true);
    addText('Images and models created are fully based on client supplied plan sets and materials / color checklist sheets submitted. Any changes or revisions to the client supplied plan set must be specified in the above SCOPE DESCRIPTION. Once the docs have been submitted, service agreement signed, and work has begun that constitutes final design approvals for work to begin. Once REM provides initial delivery of images / assets, the client may submit one round of revisions / changes as long as those requests include corrections of our images to the original plans submitted.', 5.6, false);
    yPos += 5;
    
    addText('Requested changes to the draft rendering that are beyond the original submitted documents, including changes to submitted design, textures, colors or added element changes to the original submitted information sheet will require a $250 per hour change fee in addition to the original quoted amount, unless otherwise documented.', 5.6, false);
    yPos += 5;
    
    addText('Square footage is measured as COVERED AREA, and includes, but may not be limited to, conditioned space, porches, guest houses, garages, breezeways, out buildings, etc.', 5.6, false);
    yPos += 10;
    
    addText('MATERIALS, LANDSCAPE, HARDSCAPE', 6.75, true);
    addText('All efforts will be made to transform accurate dimensions, materials, landscape elements, components, and colors from the CHECKLIST the client submits to the finished renderings or assets. In certain cases, those materials, landscape elements, components or colors may not be available to our designers and the designer has the right to substitute those materials, components, landscape elements or colors to a similar representative element.', 5.6, false);
    yPos += 10;
    
    addText('CLIENT APPROVALS AND RESPONSIBILITY', 6.75, true);
    addText('REM will make every reasonable effort to ensure the accuracy of the materials produced, but are not responsible for the accuracy of copy, illustrations, photographs, trademarks, or for obtaining clearances and approvals. We will take normal measures to safeguard any materials entrusted to us. However, we are not responsible for the loss, damage, or unauthorized use of such materials, nor are we responsible for the actions of the vendors and suppliers we utilize.', 5.6, false);
    yPos += 5;
    
    addText('The Client will approve and proofread all final designs and type before the production of designs. It is the sole responsibility of the client organization to review and approve all materials. Any changes will be submitted to REM in writing via a corrected proof or email.', 5.6, false);
    yPos += 10;
    
    addText('OWNERSHIP', 6.75, true);
    addText('All preparatory materials (sketches, concepts not utilized, artwork, mechanical files, computer files, etc.) remain the property of REM. All materials used in the production of the projects outline in the attached proposal - including original and mechanical artwork and computer-generated materials - remain the property of REM. All original photography and/or illustration remain the property of the photographer/ illustrator selected. All printed materials (primary files, places, and electronic files) remain the property of the printer selected. The final output of REM becomes, after payment, the property of the client organization. Ideas not accepted remain the property of REM and may be used in the future in the course of other assignments.', 5.6, false);
    yPos += 10;
    
    addText('CANCELLATION', 6.75, true);
    addText('In the event of cancellation of this project the Client will pay for all work completed, expenses incurred, and hours expended. Any initial payments that have been received will be credited against any amounts due. For monthly engagement clients, 30 days\' notice of cancellation required.', 5.6, false);
    yPos += 10;
    
    addText('CLIENT AUTHORIZATION', 6.75, true);
    addText('This document and the attached proposal represent the entire agreement with the CLIENT listed below and Red Earth Marketing and may be changed or modified only in writing and with the approval of both parties. The Client and Red Earth Marketing represent that they have full power and authority to enter into this agreement and that it is binding upon the Client and Red Earth Marketing and enforceable in accordance with its terms. Your signature of acceptance on this proposal, when returned to this office along with stated commencement fee, will serve as notice to proceed with services outlined under the agreement. This proposal shall be considered invalid if acceptance is not received within sixty days of the date hereof.', 5.6, false);
    yPos += 30;
    
    // Signature section (7.5 * 0.75 = 5.6)
    doc.setDrawColor(0, 0, 0);
    doc.line(margin, yPos, margin + 200, yPos);
    yPos += 15;
    addText(project.contactName, 5.6, true);
    addText('CLIENT', 5.6, false);
    yPos += 20;
    doc.line(margin, yPos, margin + 200, yPos);
    yPos += 15;
    addText('DATE', 5.6, false);
    
    // Right side signatures
    yPos = yPos - 70;
    doc.setFontSize(5.6);
    doc.setFont('helvetica', 'bold');
    doc.line(pageWidth - margin - 200, yPos, pageWidth - margin, yPos);
    yPos += 15;
    doc.text('John Pinter', pageWidth - margin - 200, yPos);
    yPos += 10;
    doc.setFont('helvetica', 'normal');
    doc.text('CEO', pageWidth - margin - 200, yPos);
    yPos += 10;
    doc.text('Signature Listing, LLC Red Earth Marketing', pageWidth - margin - 200, yPos);
    yPos += 20;
    doc.line(pageWidth - margin - 200, yPos, pageWidth - margin, yPos);
    yPos += 15;
    doc.text('DATE', pageWidth - margin - 200, yPos);
    
    return Buffer.from(doc.output('arraybuffer'));
  }

  /**
   * Convert HTML to PDF using html-pdf-node (better for Replit environment)
   */
  private async convertHtmlToPdfWithHtmlPdfNode(htmlContent: string): Promise<Buffer> {
    const htmlPdf = await import('html-pdf-node');
    
    const options = { 
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20px',
        right: '20px',
        bottom: '20px',
        left: '20px'
      }
    };
    
    const file = { content: htmlContent };
    
    try {
      const pdfBuffer = await htmlPdf.generatePdf(file, options);
      return pdfBuffer;
    } catch (error) {
      console.error('html-pdf-node generation failed:', error);
      throw error;
    }
  }

  /**
   * Legacy Puppeteer function (kept for reference)
   */
  private async convertHtmlToPdfWithPuppeteer(htmlContent: string): Promise<Buffer> {
    const puppeteer = await import('puppeteer');
    
    // Configure for Replit environment with proper Chrome path
    const browser = await puppeteer.default.launch({
      headless: true,
      executablePath: '/home/runner/.cache/puppeteer/chrome/linux-139.0.7258.138/chrome-linux64/chrome',
      args: [
        '--no-sandbox', 
        '--disable-setuid-sandbox', 
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-extensions',
        '--no-first-run',
        '--disable-default-apps',
        '--disable-features=TranslateUI',
        '--disable-ipc-flooding-protection'
      ]
    });
    
    try {
      const page = await browser.newPage();
      
      // Set proper viewport for consistent rendering
      await page.setViewport({ width: 1200, height: 1600 });
      
      // Modify HTML to use absolute URLs for images
      const baseUrl = 'https://965d445a-31ec-40d6-902e-d0c28dc46e6c-00-7p6c50nk53wx.picard.replit.dev';
      const htmlWithAbsoluteUrls = htmlContent.replace(/src="\/attached_assets/g, `src="${baseUrl}/attached_assets`);
      
      // Set the HTML content and wait for all resources
      await page.setContent(htmlWithAbsoluteUrls, {
        waitUntil: ['networkidle0', 'domcontentloaded'],
        timeout: 30000
      });
      
      // Wait for images to load completely
      await page.waitForTimeout(2000);
      
      // Generate PDF with proper settings for Red Earth Marketing design
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,  // Preserves Red Earth colors and styling
        margin: {
          top: '0.4in',
          right: '0.4in', 
          bottom: '0.4in',
          left: '0.4in'
        },
        preferCSSPageSize: false,
        scale: 0.8  // Prevent content from going off page
      });
      
      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  /**
   * Create advanced Red Earth Marketing PDF with proper layout and design preservation
   */
  private async createAdvancedRedEarthPdf(htmlContent: string, filename: string): Promise<Buffer> {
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
        <div class="job-section" style="display: flex; align-items: flex-start; margin: 30px 0; padding: 20px; background-color: #f8f9fa; border-radius: 8px; border-left: 4px solid #003A5D;">
          <img src="${thumbnailPath}" alt="${project.jobType} thumbnail" width="200" height="200" style="width: 200px !important; height: 200px !important; max-width: 200px !important; max-height: 200px !important; object-fit: cover; margin-right: 20px; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); flex-shrink: 0; display: block;">
          <div class="job-content" style="flex: 1;">
            <h3 style="margin: 0 0 10px 0; color: #003A5D; font-size: 16pt;">${project.projectName} - JOB ${jobNumber}</h3>
            <p class="job-details" style="font-weight: bold; margin: 8px 0; color: #333;">${this.formatJobType(project.jobType)} – ${this.formatJobTypeOption(project.jobType, project.jobTypeOption || undefined)}${project.jobTypeOptionDetail ? ` – ${this.formatJobTypeOptionDetail(project.jobType, project.jobTypeOption || undefined, project.jobTypeOptionDetail)}` : ''}</p>
            <p class="job-price">$${this.formatCurrency(project.projectQuote || "0")}</p>
            <p class="job-description">${this.getJobDescription(project.jobType, project.jobTypeOption, project.jobTypeOptionDetail)}</p>
          </div>
        </div>
      `;
    });

    const totalSection = `
      <div class="total-section">
        <hr style="border: 2px solid #003A5D; margin: 30px 0;">
        <h2 style="text-align: left; color: #003A5D; font-size: 18pt;">PROJECT QUOTE: $${this.formatCurrency(totalQuote)}</h2>
        
        <div class="next-steps-section" style="margin-top: 30px;">
          <h3 style="color: #003A5D;">NEXT STEPS</h3>
          <p>We look forward to getting to work for you with our team to get these marketing assets created for you. Give us a call with any questions you have at 910-839-8510 or email us at megan@redearthmarketing.com.</p>
          <p><strong style="color: #003A5D; font-size: 16pt;">READY TO ORDER?</strong></p>
          <p>Reply to this email and we will email you our SERVICE AGREEMENT listing the full scope of the project. Once we receive the executed SERVICE AGREEMENT back, our team will get to work and provide updates as your project progresses towards completion.</p>
        </div>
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
            height: 200px;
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
            text-align: left;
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
            <img src="/attached_assets/REM Social Profile Image-01_1756234997125.png" alt="Red Earth Marketing" width="80" height="80" style="width: 80px !important; height: 80px !important; max-width: 80px !important; max-height: 80px !important; object-fit: contain; display: block;">
          </div>
          <h1 style="color: #003A5D;">RENDERING STUDIO QUICK QUOTE</h1>
        </div>
        
        <p><strong>Quote prepared for:</strong> ${firstProject.contactName}</p>
        
        <div class="project-details">
          <div class="details-grid">
            <div class="details-left">
              <p><strong>Proposal Date:</strong> ${new Date().toLocaleDateString()}</p>
              <p><strong>Prepared by:</strong> Megan</p>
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
            height: 200px;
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