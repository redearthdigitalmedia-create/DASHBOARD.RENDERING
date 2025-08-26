import express from 'express';
import { storage } from '../storage';
import { formatProjectsForExport } from '../utils/exportUtils';

const router = express.Router();

// Trigger manual export now
router.post('/export/trigger-now', async (req, res) => {
  try {
    const { runExport } = await import('../scheduler');
    const result = await runExport('manual');
    
    res.json({
      success: true,
      message: 'Export completed successfully!',
      projectCount: result.projectCount,
      rowsUploaded: result.rowCount,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Manual export trigger failed:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Export failed'
    });
  }
});

// Test actual Google Sheets upload
router.post('/export/test-upload', async (req, res) => {
  try {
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
    
    const clearResponse = await fetch(clearUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    });
    
    if (!clearResponse.ok) {
      throw new Error(`Failed to clear sheet: ${clearResponse.statusText}`);
    }
    
    // Upload new data
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Projects!A1?valueInputOption=RAW&key=${googleSheetsApiKey}`;
    
    const updateResponse = await fetch(updateUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: exportData
      })
    });
    
    if (!updateResponse.ok) {
      const errorText = await updateResponse.text();
      throw new Error(`Failed to upload to Google Sheets: ${updateResponse.statusText} - ${errorText}`);
    }
    
    const result = await updateResponse.json();
    
    return res.json({
      success: true,
      message: 'Successfully uploaded to Google Sheets!',
      updatedRows: result.updatedRows,
      updatedColumns: result.updatedColumns,
      totalProjects: exportData.length - 1
    });
    
  } catch (error) {
    console.error('Google Sheets upload test failed:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Download CSV export
router.get('/export/csv', async (req, res) => {
  try {
    console.log('CSV export requested');
    const { runCsvExport } = await import('../scheduler');
    const csvData = await runCsvExport();
    
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `rendering-studio-projects-${timestamp}.csv`;
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvData);
  } catch (error) {
    console.error('CSV export failed:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

// Manual export endpoint for testing
router.post('/export/manual', async (req, res) => {
  try {
    const projects = await storage.getAllProjects();
    const exportData = formatProjectsForExport(projects);
    
    // Return the data that would be sent to Excel
    res.json({
      success: true,
      message: 'Export data prepared successfully',
      rowCount: exportData.length - 1, // Subtract header row
      preview: exportData.slice(0, 5) // Show first 5 rows as preview
    });
  } catch (error) {
    console.error('Manual export failed:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to prepare export data'
    });
  }
});

// Check export configuration
router.get('/export/config', (req, res) => {
  const hasApiKey = !!process.env.GOOGLE_SHEETS_API_KEY;
  const hasSpreadsheetId = !!process.env.GOOGLE_SPREADSHEET_ID;
  
  res.json({
    configured: hasApiKey && hasSpreadsheetId,
    hasApiKey,
    hasSpreadsheetId,
    nextExport: '6:00 AM daily'
  });
});

export { router as exportRoutes };