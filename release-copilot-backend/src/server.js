const app = require("./app");
require("./scheduler");
// Import the service directly to trigger the startup authentication hook
const graphService = require("./services/calendar.service");

const PORT = 5000;

app.listen(PORT,'0.0.0.0', async () => {
  console.log(`Server running on port ${PORT}`);
  
  // Force MSAL to check for the tokenCache.json file on boot.
  // If the file is missing, it will print the login URL and code instantly.
  try {
    console.log("Checking Microsoft Graph synchronization state...");
    await graphService.getCalendarMetadata();
    console.log("Outlook sync status: ACTIVE & SECURED");
  } catch (error) {
    console.log("Device code generation ready. Follow the terminal verification steps above.");
  }
});
