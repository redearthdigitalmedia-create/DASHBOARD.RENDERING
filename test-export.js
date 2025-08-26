// Direct test of the export functionality
const { formatProjectsForExport } = require('./server/utils/exportUtils');

// Test data similar to your projects
const testProjects = [
  {
    orderNumber: "ORD-0013",
    entryDate: "2025-08-26",
    clientName: "Hagood",
    contactName: "JP",
    projectManager: "SELENA",
    projectName: "",
    jobType: "RENDERINGS",
    jobTypeOption: "EXTERIOR",
    jobTypeOptionDetail: "FRONT_ONLY",
    projectQuote: "450.00",
    projectStatus: "MODELING_WORKING",
    projectStartDate: "2025-08-26",
    vendor: "",
    productionCost: "",
    actualDelivery: ""
  }
];

async function testGoogleSheetsUpload() {
  try {
    const exportData = formatProjectsForExport(testProjects);
    console.log('Formatted export data:', JSON.stringify(exportData, null, 2));
    
    const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    
    if (!googleSheetsApiKey || !spreadsheetId) {
      console.error('Missing API credentials');
      return;
    }
    
    console.log('Using spreadsheet ID:', spreadsheetId);
    
    // Clear existing data first
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1:Z1000:clear?key=${googleSheetsApiKey}`;
    console.log('Clearing sheet...');
    
    const clearResponse = await fetch(clearUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    console.log('Clear response status:', clearResponse.status);
    
    // Upload new data
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
    console.log('Uploading data...');
    
    const updateResponse = await fetch(updateUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: exportData })
    });
    
    console.log('Upload response status:', updateResponse.status);
    
    if (updateResponse.ok) {
      const result = await updateResponse.json();
      console.log('SUCCESS! Upload completed:', result);
    } else {
      const error = await updateResponse.text();
      console.error('Upload failed:', error);
    }
    
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testGoogleSheetsUpload();