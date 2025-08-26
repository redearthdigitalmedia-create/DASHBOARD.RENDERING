// Direct test of Google Sheets upload
import { formatProjectsForExport } from './server/utils/exportUtils.js';

// Test with sample project data
const testProjects = [
  {
    orderNumber: "ORD-TEST",
    entryDate: "2025-08-26",
    clientName: "Test Client",
    contactName: "Test Contact",
    projectManager: "SELENA",
    projectName: "Test Project",
    jobType: "RENDERINGS",
    jobTypeOption: "EXTERIOR",
    jobTypeOptionDetail: "FRONT_ONLY",
    projectQuote: "500.00",
    projectStatus: "QUOTE",
    projectStartDate: "",
    vendor: "",
    productionCost: "",
    actualDelivery: ""
  }
];

async function testUpload() {
  try {
    console.log('Testing Google Sheets upload...');
    
    const exportData = formatProjectsForExport(testProjects);
    console.log('Export data prepared:', exportData.length, 'rows');
    
    const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    
    if (!googleSheetsApiKey || !spreadsheetId) {
      console.error('❌ Missing API credentials');
      return;
    }
    
    console.log('✓ API credentials found');
    console.log('Spreadsheet ID:', spreadsheetId.substring(0, 10) + '...');
    
    // Upload data to Google Sheets
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
    
    console.log('Uploading to Google Sheets...');
    const response = await fetch(updateUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: exportData })
    });
    
    if (response.ok) {
      const result = await response.json();
      console.log('🎉 SUCCESS! Data uploaded to Google Sheet');
      console.log('Updated', result.updatedRows, 'rows');
      console.log('Updated', result.updatedColumns, 'columns');
      console.log('Your Google Sheet now contains the project data!');
    } else {
      const errorText = await response.text();
      console.error('❌ Upload failed:', response.status, errorText);
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

testUpload();