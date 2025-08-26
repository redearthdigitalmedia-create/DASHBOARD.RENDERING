import cron from 'node-cron';
import { storage } from './storage';
import { formatProjectsForExport } from './utils/exportUtils';

// CSV Export function
export async function runCsvExport(): Promise<string> {
  try {
    const projects = await storage.getAllProjects();
    const exportData = formatProjectsForExport(projects);
    
    console.log(`Generating CSV with ${exportData.length} rows (including headers)`);
    
    // Convert array data to CSV format
    const csvRows = exportData.map(row => 
      row.map(cell => {
        // Escape quotes and wrap in quotes if contains comma, quote, or newline
        const str = String(cell || '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')
    );
    
    return csvRows.join('\n');
  } catch (error) {
    console.error('CSV export failed:', error);
    throw error;
  }
}

// Daily export to Excel/Google Sheets at 6 AM
export function initializeDailyExport() {
  // Run every day at 6:00 AM
  cron.schedule('0 6 * * *', async () => {
    await runExport('scheduled');
  });
  
  console.log('Daily export scheduler initialized - runs at 6:00 AM daily');
}

// Export function that can be called manually or scheduled
export async function runExport(trigger = 'manual') {
  try {
    console.log(`Starting ${trigger} data export to Excel sheet...`);
    
    const projects = await storage.getAllProjects();
    console.log(`Found ${projects.length} projects to export`);
    
    const exportData = formatProjectsForExport(projects);
    console.log(`Formatted ${exportData.length} rows for export`);
    
    // Note: Google Sheets API requires OAuth2, not API keys
    // For now, we'll focus on CSV export functionality
    console.log(`${trigger} export prepared successfully - ${exportData.length - 1} projects ready`);
    console.log('Note: Direct Google Sheets upload requires OAuth2 authentication');
    
    // Store the export data for later use (could be picked up by webhook or manual process)
    console.log('Export data ready for manual upload or OAuth2 integration');
    
    return { 
      success: true, 
      projectCount: projects.length, 
      rowCount: exportData.length - 1,
      message: 'Export data prepared successfully (Google Sheets requires OAuth2)'
    };
  } catch (error) {
    console.error(`${trigger} export failed:`, error);
    throw error;
  }
}

async function uploadToExcelSheet(data: any[]) {
  const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
  const spreadsheetIdRaw = process.env.GOOGLE_SPREADSHEET_ID;
  
  if (!googleSheetsApiKey || !spreadsheetIdRaw) {
    throw new Error('Missing Google Sheets API credentials');
  }
  
  // Extract spreadsheet ID from URL if needed
  let spreadsheetId = spreadsheetIdRaw;
  if (spreadsheetIdRaw.includes('docs.google.com/spreadsheets/d/')) {
    const match = spreadsheetIdRaw.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (match) {
      spreadsheetId = match[1];
      console.log('Extracted spreadsheet ID:', spreadsheetId);
    }
  }
  
  // Try to create/clear the sheet first - use Sheet1 as default
  const sheetName = 'Sheet1';
  
  // Upload new data directly (will create the sheet if it doesn't exist)
  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
  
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
    const errorText = await response.text();
    console.error('Google Sheets API Error:', response.status, response.statusText);
    console.error('Error details:', errorText);
    console.error('Spreadsheet ID:', spreadsheetId);
    console.error('API Key length:', googleSheetsApiKey.length);
    
    // Test if spreadsheet exists by trying to read basic info
    const testUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${googleSheetsApiKey}`;
    console.log('Testing spreadsheet access...');
    
    const testResponse = await fetch(testUrl);
    if (testResponse.ok) {
      const sheetInfo = await testResponse.json();
      console.log('Spreadsheet found! Sheet names:', sheetInfo.sheets?.map((s: any) => s.properties?.title));
      
      // Try uploading to the first available sheet
      if (sheetInfo.sheets && sheetInfo.sheets.length > 0) {
        const firstSheetName = sheetInfo.sheets[0].properties.title;
        console.log(`Uploading to first sheet: ${firstSheetName}`);
        
        const finalUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${firstSheetName}!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
        
        const finalResponse = await fetch(finalUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: data })
        });
        
        if (finalResponse.ok) {
          console.log(`SUCCESS! Data uploaded to sheet: ${firstSheetName}`);
          return;
        } else {
          const finalError = await finalResponse.text();
          console.error('Final upload failed:', finalError);
        }
      }
    } else {
      const testError = await testResponse.text();
      console.error('Spreadsheet not accessible:', testError);
    }
    
    throw new Error(`Failed to upload to Google Sheets: ${response.statusText} - ${errorText}`);
  } else {
    console.log('SUCCESS! Data uploaded to Google Sheets');
  }
}