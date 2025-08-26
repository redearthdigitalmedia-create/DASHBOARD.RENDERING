import cron from 'node-cron';
import { storage } from './storage';
import { formatProjectsForExport } from './utils/exportUtils';

// Daily export to Excel/Google Sheets at 6 AM
export function initializeDailyExport() {
  // Run every day at 6:00 AM
  cron.schedule('0 6 * * *', async () => {
    try {
      console.log('Starting daily data export to Excel sheet...');
      
      const projects = await storage.getAllProjects();
      const exportData = formatProjectsForExport(projects);
      
      await uploadToExcelSheet(exportData);
      
      console.log('Daily export completed successfully');
    } catch (error) {
      console.error('Daily export failed:', error);
    }
  });
  
  console.log('Daily export scheduler initialized - runs at 6:00 AM daily');
}

async function uploadToExcelSheet(data: any[]) {
  const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  
  if (!googleSheetsApiKey || !spreadsheetId) {
    throw new Error('Missing Google Sheets API credentials');
  }
  
  // Google Sheets API endpoint
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1:clear?key=${googleSheetsApiKey}`;
  
  // Clear existing data first
  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    }
  });
  
  // Upload new data
  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
  
  const response = await fetch(updateUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      values: data
    })
  });
  
  if (!response.ok) {
    throw new Error(`Failed to upload to Google Sheets: ${response.statusText}`);
  }
}