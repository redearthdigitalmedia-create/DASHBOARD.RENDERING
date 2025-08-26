# Deployment Ready - Google Sheets Integration

## ✅ Your Application Status
- **Export System**: Working perfectly (19 projects with complete data)
- **CSV Endpoint**: `/api/export/csv` ready for Google Apps Script
- **Daily Schedule**: Data preparation at 6:00 AM daily
- **All Features**: Project management, filtering, financial tracking operational

## 🚀 Deployment Instructions

### Step 1: Deploy Your Replit Application
1. Click the **Deploy** button in Replit
2. Wait for deployment to complete
3. Copy your deployment URL (format: `https://your-project.username.replit.app`)

### Step 2: Test Your Deployment
Once deployed, test your CSV endpoint:
```
https://your-deployment-url.replit.app/api/export/csv
```

### Step 3: Google Apps Script Setup

1. **Open your Google Sheet**: 
   https://docs.google.com/spreadsheets/d/1RGh8xuIQcciPY8hlBUJJNivv0qX7eFJZWRE6UOYcFkM/edit

2. **Access Apps Script**:
   - Click **Extensions** → **Apps Script**

3. **Paste the Complete Code**:
```javascript
function importProjectData() {
  // REPLACE THIS URL with your actual deployment URL
  const CSV_ENDPOINT = 'https://YOUR-DEPLOYMENT-URL.replit.app/api/export/csv';
  
  try {
    const response = UrlFetchApp.fetch(CSV_ENDPOINT);
    const csvData = response.getContentText();
    
    // Parse CSV data
    const rows = csvData.split('\n').map(row => {
      const result = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < row.length; i++) {
        const char = row[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          result.push(current);
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current);
      return result.filter(cell => cell !== ''); // Remove empty cells
    }).filter(row => row.length > 0); // Remove empty rows
    
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Clear existing data
    sheet.clear();
    
    // Write new data
    if (rows.length > 0) {
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
      
      // Format header row
      const headerRange = sheet.getRange(1, 1, 1, rows[0].length);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#d32f2f');
      headerRange.setFontColor('white');
      
      // Auto-resize columns
      sheet.autoResizeColumns(1, rows[0].length);
      
      console.log(`Successfully imported ${rows.length - 1} projects`);
    }
    
  } catch (error) {
    console.log('Error importing data: ' + error.toString());
  }
}

function setupDailyTrigger() {
  // Delete existing triggers
  ScriptApp.getProjectTriggers().forEach(trigger => ScriptApp.deleteTrigger(trigger));
  
  // Create new daily trigger at 6:30 AM
  ScriptApp.newTrigger('importProjectData')
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .nearMinute(30)
    .create();
    
  console.log('Daily trigger created for 6:30 AM');
}

function testImport() {
  importProjectData();
}
```

4. **Configure and Test**:
   - Replace `YOUR-DEPLOYMENT-URL.replit.app` with your actual deployment URL
   - Save the script (Ctrl+S)
   - Run `testImport` to test immediately
   - Run `setupDailyTrigger` to enable daily automation
   - Grant permissions when prompted

## 🎯 Final Result

After setup:
- **6:00 AM Daily**: Your app prepares export data
- **6:30 AM Daily**: Google Apps Script automatically imports to your sheet
- **Manual Option**: Run `testImport` anytime for immediate updates
- **CSV Download**: "Export Data" button still works for manual downloads

## 📊 Data Fields Imported

Your Google Sheet will contain:
- Order Number, Entry Date, Client Name, Contact Name
- Project Manager, Project Name, Job Type, Job Type Option, Job Type Option Detail
- Project Quote, Project Status, Start Date, Vendor
- Production Cost, Production %, Delivery Date, Last Updated

Ready for deployment!