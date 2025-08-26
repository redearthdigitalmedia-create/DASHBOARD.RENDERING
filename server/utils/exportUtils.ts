import type { Project } from '@shared/schema';

export function formatProjectsForExport(projects: Project[]): string[][] {
  // Header row
  const headers = [
    'Order Number',
    'Entry Date', 
    'Client Name',
    'Contact Name',
    'Project Manager',
    'Project Name',
    'Job Type',
    'Job Type Option',
    'Job Type Option Detail',
    'Project Quote',
    'Project Status',
    'Start Date',
    'Vendor',
    'Production Cost',
    'Production %',
    'Delivery Date',
    'Last Updated'
  ];
  
  // Data rows
  const dataRows = projects.map(project => [
    project.orderNumber || '',
    project.entryDate || '',
    project.clientName || '',
    project.contactName || '',
    project.projectManager || '',
    project.projectName || '',
    formatJobType(project.jobType),
    project.jobTypeOption ? formatJobTypeOption(project.jobTypeOption) : '',
    project.jobTypeOptionDetail ? formatJobTypeOptionDetail(project.jobTypeOptionDetail) : '',
    project.projectQuote ? `$${project.projectQuote}` : '',
    formatStatus(project.projectStatus),
    project.projectStartDate || '',
    project.vendor || '',
    project.productionCost ? `$${project.productionCost}` : '',
    calculateProductionPercentage(project.productionCost, project.projectQuote),
    project.actualDelivery || '',
    new Date().toISOString().split('T')[0] // Today's date
  ]);
  
  return [headers, ...dataRows];
}

function formatJobType(jobType: string): string {
  return jobType.replace('_', ' ');
}

function formatJobTypeOption(option: string): string {
  return option.replace('_', ' ');
}

function formatJobTypeOptionDetail(detail: string): string {
  return detail.replace('_', ' ');
}

function formatStatus(status: string): string {
  return status.replace('_', ' ');
}

function calculateProductionPercentage(productionCost: string | null, quote: string | null): string {
  if (!productionCost || !quote || parseFloat(productionCost) === 0 || parseFloat(quote) === 0) {
    return "0%";
  }
  const percentage = (parseFloat(productionCost) / parseFloat(quote)) * 100;
  return `${Math.round(percentage)}%`;
}