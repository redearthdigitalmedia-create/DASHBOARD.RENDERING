import express from 'express';

const router = express.Router();

router.get('/export/debug', async (req, res) => {
  try {
    const googleSheetsApiKey = process.env.GOOGLE_SHEETS_API_KEY;
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    
    if (!googleSheetsApiKey || !spreadsheetId) {
      return res.json({
        success: false,
        error: 'Missing credentials',
        hasApiKey: !!googleSheetsApiKey,
        hasSpreadsheetId: !!spreadsheetId
      });
    }
    
    // Test API key with a simple request
    const testUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${googleSheetsApiKey}`;
    
    const response = await fetch(testUrl);
    const result = await response.text();
    
    res.json({
      success: response.ok,
      status: response.status,
      statusText: response.statusText,
      spreadsheetId: spreadsheetId.substring(0, 10) + '...',
      apiKeyLength: googleSheetsApiKey.length,
      response: response.ok ? JSON.parse(result) : result
    });
    
  } catch (error) {
    res.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export { router as debugSheetsRoutes };