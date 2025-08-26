import cron from 'node-cron';
import { storage } from './storage';
import { formatProjectsForExport } from './utils/exportUtils';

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
    
    await uploadToExcelSheet(exportData);
    
    console.log(`${trigger} export completed successfully - ${exportData.length - 1} projects uploaded`);
    return { 
      success: true, 
      projectCount: projects.length, 
      rowCount: exportData.length - 1,
      message: 'Export completed successfully'
    };
  } catch (error) {
    console.error(`${trigger} export failed:`, error);
    throw error;
  }
}

async function uploadToExcelSheet(data: any[]) {
  const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  
  if (!googleSheetsApiKey || !spreadsheetId) {
    throw new Error('Missing Google Sheets API credentials');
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