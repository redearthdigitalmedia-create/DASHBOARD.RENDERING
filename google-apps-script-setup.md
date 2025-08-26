# Google Apps Script Setup for Automatic Data Import

## Step 1: Create Google Apps Script Project

1. Go to your Google Sheet: https://docs.google.com/spreadsheets/d/1RGh8xuIQcciPY8hlBUJJNivv0qX7eFJZWRE6UOYcFkM/edit
2. Click **Extensions** → **Apps Script**
3. Delete the default `myFunction` and replace with the code below

## Step 2: Apps Script Code

```javascript
function importProjectData() {
  // Your Replit application URL - update this with your actual deployment URL
  const CSV_ENDPOINT = 'https://your-replit-app.replit.app/api/export/csv';
  
  try {
    // Fetch CSV data from your Replit application
    const response = UrlFetchApp.fetch(CSV_ENDPOINT);
    const csvData = response.getContentText();
    
    // Parse CSV data into rows
    const rows = csvData.split('\n').map(row => {
      // Simple CSV parser - handles quoted fields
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
      return result;
    });
    
    // Get the active sheet
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Clear existing data
    sheet.clear();
    
    // Write new data
    if (rows.length > 0) {
      sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
      
      // Format header row
      const headerRange = sheet.getRange(1, 1, 1, rows[0].length);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#4285f4');
      headerRange.setFontColor('white');
      
      // Auto-resize columns
      sheet.autoResizeColumns(1, rows[0].length);
      
      Logger.log(`Successfully imported ${rows.length - 1} projects`);
    }
    
  } catch (error) {
    Logger.log('Error importing data: ' + error.toString());
    
    // Optional: Send email notification on error
    // MailApp.sendEmail('your-email@domain.com', 'Import Error', error.toString());
  }
}

function setupDailyTrigger() {
  // Delete existing triggers
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(trigger => ScriptApp.deleteTrigger(trigger));
  
  // Create new daily trigger at 6:30 AM
  ScriptApp.newTrigger('importProjectData')
    .timeBased()
    .everyDays(1)
    .atHour(6)
    .nearMinute(30)
    .create();
    
  Logger.log('Daily trigger created for 6:30 AM');
}

function testImport() {
  // Use this function to test the import manually
  importProjectData();
}
```

## Step 3: Setup Instructions

1. **Update the URL**: Replace `your-replit-app.replit.app` with your actual Replit deployment URL
2. **Save the script**: Click the save icon or Ctrl+S
3. **Run setup**: Click **Run** → **setupDailyTrigger** to create the daily automation
4. **Test import**: Click **Run** → **testImport** to test the import immediately
5. **Authorize**: Google will ask for permissions - grant access to your spreadsheet and external URLs

## Step 4: Deployment URL

You'll need to deploy your Replit application and get the public URL:
1. In Replit, click the **Deploy** button
2. Copy the deployment URL (it will be something like `https://project-name.username.replit.app`)
3. Update the `CSV_ENDPOINT` in the Apps Script code

## How It Works

- **Daily Automation**: Script runs every day at 6:30 AM (30 minutes after your application prepares data)
- **Data Fetching**: Pulls CSV data directly from your application's export endpoint
- **Sheet Update**: Clears old data and imports fresh project data
- **Formatting**: Applies header formatting and auto-resizes columns
- **Error Handling**: Logs errors and can optionally send email notifications

## Manual Updates

You can also trigger updates manually:
- In Google Sheets: **Extensions** → **Apps Script** → **Run** → **testImport**
- Or create a button in your sheet that runs the import

## Benefits

- ✅ No OAuth2 complexity
- ✅ Fully automated daily updates
- ✅ Uses your existing CSV export functionality
- ✅ Runs on Google's infrastructure (reliable)
- ✅ Easy to modify and maintain