import nodemailer from 'nodemailer';
import type { Project } from '@shared/schema';

interface EmailAttachment {
  filename: string;
  content: Buffer;
  contentType: string;
}

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    // Use Gmail if credentials are available, otherwise fall back to SMTP
    const useGmail = process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD;
    
    this.transporter = nodemailer.createTransport(useGmail ? {
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    } : {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  /**
   * Send quote document to specified email or project manager
   */
  async sendQuoteDocument(project: Project, pdfBuffer: Buffer, emailTo?: string): Promise<void> {
    const targetEmail = emailTo || this.getManagerEmail(project.projectManager);
    const attachment: EmailAttachment = {
      filename: `Quote_${project.projectName}_${project.orderNumber || project.id}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf'
    };

    const fromEmail = process.env.GMAIL_USER || process.env.SMTP_USER || 'noreply@redearthmarketing.com';
    
    const mailOptions = {
      from: fromEmail,
      to: targetEmail,
      subject: `Red Earth Marketing - Quote Document: ${project.projectName}`,
      html: this.generateQuoteEmailTemplate(project),
      attachments: [attachment]
    };

    await this.transporter.sendMail(mailOptions);
    console.log(`Quote document emailed to ${targetEmail} for project ${project.projectName}`);
  }

  /**
   * Send a CSV backup of all project data to the studio's own inbox
   */
  async sendDataBackup(csvContent: string, dateLabel: string): Promise<void> {
    const backupEmail = process.env.GMAIL_USER || process.env.SMTP_USER;
    if (!backupEmail) {
      throw new Error('No backup email configured (GMAIL_USER missing) — cannot send daily backup');
    }

    const mailOptions = {
      from: backupEmail,
      to: backupEmail,
      subject: `Rendering Studio Daily Backup — ${dateLabel}`,
      text: `Attached is your automatic backup of all Rendering Studio Dashboard project data as of ${dateLabel}.\n\nThis backup was sent because the dashboard was opened for the first time today. Keep these emails — they are your data safety net.`,
      attachments: [{
        filename: `rendering-studio-backup-${dateLabel}.csv`,
        content: Buffer.from(csvContent, 'utf-8'),
        contentType: 'text/csv'
      }]
    };

    await this.transporter.sendMail(mailOptions);
    console.log(`Daily backup email sent to ${backupEmail} (${dateLabel})`);
  }

  /**
   * Send service agreement document to project manager (temporarily until Adobe Sign integration)
   */
  async sendServiceAgreement(project: Project, pdfBuffer: Buffer, htmlContent?: string): Promise<void> {
    const managerEmail = this.getManagerEmail(project.projectManager);
    const attachment: EmailAttachment = {
      filename: `Service_Agreement_${project.projectName}_${project.orderNumber || project.id}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf'
    };

    const fromEmail = process.env.GMAIL_USER || process.env.SMTP_USER || 'noreply@redearthmarketing.com';
    
    const mailOptions = {
      from: fromEmail,
      to: managerEmail,
      subject: `Red Earth Marketing - Service Agreement for ${project.projectName}`,
      html: htmlContent || this.generateServiceAgreementEmailTemplate(project),
      attachments: [attachment]
    };

    await this.transporter.sendMail(mailOptions);
    console.log(`Service Agreement emailed to ${managerEmail} for project ${project.projectName}`);
  }

  /**
   * Get manager email address
   */
  private getManagerEmail(manager: string): string {
    const managerEmails = {
      'JOHN': 'john@redearthmarketing.com',
      'GREG': 'greg@redearthmarketing.com',
      'MOLLY': 'molly@redearthmarketing.com'
    };
    
    return managerEmails[manager as keyof typeof managerEmails] || 'info@redearthmarketing.com';
  }

  /**
   * Generate email template for quote document
   */
  private generateQuoteEmailTemplate(project: Project): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #d2691e;">New Quote Document Generated</h2>
        
        <div style="background-color: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 5px;">
          <h3>Project Details:</h3>
          <p><strong>Project Name:</strong> ${project.projectName}</p>
          <p><strong>Client:</strong> ${project.clientName}</p>
          <p><strong>Contact:</strong> ${project.contactName}</p>
          <p><strong>Job Type:</strong> ${this.formatJobType(project.jobType)}</p>
          ${project.jobTypeOption ? `<p><strong>Option:</strong> ${this.formatOption(project.jobTypeOption)}</p>` : ''}
          ${project.projectQuote ? `<p><strong>Quote:</strong> $${parseFloat(project.projectQuote).toFixed(2)}</p>` : ''}
          <p><strong>Order #:</strong> ${project.orderNumber || project.id}</p>
        </div>
        
        <p>A formal quote document has been generated and is attached to this email.</p>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; font-size: 12px; color: #666;">
          <p>This email was automatically generated by the Red Earth Marketing project management system.</p>
        </div>
      </div>
    `;
  }

  /**
   * Generate email template for service agreement
   */
  private generateServiceAgreementEmailTemplate(project: Project): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #d2691e;">New Service Agreement Generated</h2>
        
        <div style="background-color: #f5f5f5; padding: 20px; margin: 20px 0; border-radius: 5px;">
          <h3>Project Details:</h3>
          <p><strong>Project Name:</strong> ${project.projectName}</p>
          <p><strong>Client:</strong> ${project.clientName}</p>
          <p><strong>Contact:</strong> ${project.contactName}</p>
          <p><strong>Job Type:</strong> ${this.formatJobType(project.jobType)}</p>
          ${project.jobTypeOption ? `<p><strong>Option:</strong> ${this.formatOption(project.jobTypeOption)}</p>` : ''}
          ${project.projectQuote ? `<p><strong>Quote:</strong> $${parseFloat(project.projectQuote).toFixed(2)}</p>` : ''}
          <p><strong>Order #:</strong> ${project.orderNumber || project.id}</p>
        </div>
        
        <p>A service agreement document has been generated and is attached to this email.</p>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ccc; font-size: 12px; color: #666;">
          <p>This email was automatically generated by the Red Earth Marketing project management system.</p>
        </div>
      </div>
    `;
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
   * Format option for display
   */
  private formatOption(option: string): string {
    return option.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }
}