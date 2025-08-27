import fs from 'fs';
import path from 'path';
import type { Project } from '@shared/schema';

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
  
  /**
   * Generate a formal quote document for a project
   */
  async generateQuoteDocument(project: Project): Promise<string> {
    const template = this.loadTemplate('quote-template.txt');
    const mappedFields = this.mapProjectToTemplate(project);
    
    let document = template;
    
    // Replace single bracket fields [field]
    Object.entries(mappedFields).forEach(([placeholder, value]) => {
      document = document.replace(new RegExp(`\\${placeholder}`, 'g'), value);
    });
    
    // Process double bracket fields [[description]]
    document = this.processJobTypeDescriptions(document, project);
    
    // Process triple bracket fields [[[SERVICE AGREEMENT]]]
    document = this.processDocumentLinks(document, project);
    
    return document;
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
      '[quote]': project.projectQuote ? `$${parseFloat(project.projectQuote).toFixed(2)}` : '$0.00',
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
   * Format job type for display
   */
  private formatJobType(jobType: string): string {
    switch (jobType) {
      case 'RENDERINGS': return 'Renderings';
      case 'FLOORPLANS': return 'Floor Plans';
      case 'SITE_PLANS': return 'Site Plans';
      case 'VIRTUAL_STAGING': return 'Virtual Staging';
      default: return jobType;
    }
  }

  /**
   * Format job type option for display
   */
  private formatJobTypeOption(option: string): string {
    return option.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }

  /**
   * Format job type option detail for display
   */
  private formatJobTypeOptionDetail(detail: string): string {
    return detail.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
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
  getThumbnailForJobType(jobType: string): string {
    // Placeholder - will be populated when user provides images
    const thumbnailMap: Record<string, string> = {
      'RENDERINGS': 'thumbnails/renderings.png',
      'FLOORPLANS': 'thumbnails/floorplans.png',
      'SITE_PLANS': 'thumbnails/siteplans.png',
      'VIRTUAL_STAGING': 'thumbnails/virtual-staging.png'
    };
    
    return thumbnailMap[jobType] || 'thumbnails/default.png';
  }
}