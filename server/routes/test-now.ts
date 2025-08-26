import express from 'express';
import { storage } from '../storage';
import { formatProjectsForExport } from '../utils/exportUtils';

const router = express.Router();

// Trigger immediate export test
router.post('/export/test-now', async (req, res) => {
  try {
    console.log('Starting immediate export test...');
    
    const projects = await storage.getAllProjects();
    const exportData = formatProjectsForExport(projects);
    
    const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    
    if (!googleSheetsApiKey || !spreadsheetId) {
      return res.status(400).json({
        success: false,
        error: 'Missing Google Sheets API credentials'
      });
    }
    
    // Clear existing data first
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1:Z1000:clear?key=${googleSheetsApiKey}`;
    
    console.log('Clearing existing sheet data...');
    const clearResponse = await fetch(clearUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    if (!clearResponse.ok) {
      const clearError = await clearResponse.text();
      console.error('Clear failed:', clearError);
      throw new Error(`Failed to clear sheet: ${clearResponse.status} - ${clearError}`);
    }
    
    console.log('Sheet cleared successfully');
    
    // Upload new data
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
    
    console.log('Uploading', exportData.length, 'rows to Google Sheet...');
    const updateResponse = await fetch(updateUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: exportData })
    });
    
    if (!updateResponse.ok) {
      const updateError = await updateResponse.text();
      console.error('Upload failed:', updateError);
      throw new Error(`Failed to upload: ${updateResponse.status} - ${updateError}`);
    }
    
    const result = await updateResponse.json();
    console.log('Upload successful:', result);
    
    res.json({
      success: true,
      message: 'Successfully uploaded to Google Sheet!',
      updatedRows: result.updatedRows,
      updatedColumns: result.updatedColumns,
      totalProjects: exportData.length - 1,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Export test failed:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    });
  }
});

export { router as testNowRoutes };