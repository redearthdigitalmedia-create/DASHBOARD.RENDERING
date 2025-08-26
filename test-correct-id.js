// Test with the correct spreadsheet ID
const correctId = '1RGh8xuIQcciPY8hlBUJJNivv0qX7eFJZWRE6UOYcFkM';
const environmentId = process.env.GOOGLE_SPREADSHEET_ID;
console.log('Environment spreadsheet ID:', environmentId);
const apiKey = process.env.GOOGLE_SHEETS_API_KEY;

async function testWithCorrectId() {
  console.log('Testing with correct spreadsheet ID:', correctId);
  
  if (!apiKey) {
    console.error('No API key found');
    return;
  }
  
  // Test basic access
  const testUrl = `https://sheets.googleapis.com/v4/spreadsheets/${correctId}?key=${apiKey}`;
  
  try {
    const response = await fetch(testUrl);
    const result = await response.text();
    
    console.log('Status:', response.status);
    console.log('Response:', result.substring(0, 500));
    
    if (response.ok) {
      const data = JSON.parse(result);
      console.log('Sheet titles:', data.sheets?.map(s => s.properties.title));
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testWithCorrectId();