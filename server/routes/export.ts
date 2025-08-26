import express from 'express';
import { storage } from '../storage';
import { formatProjectsForExport } from '../utils/exportUtils';

const router = express.Router();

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