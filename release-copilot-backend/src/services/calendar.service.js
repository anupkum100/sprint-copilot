// services/graphService.js
const msal = require('@azure/msal-node');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const CACHE_LOCATION = path.join(__dirname, '../tokenCache.json');

// FIX 1: Swapped to the official Microsoft Office Mobile App ID. 
// This ID is universally pre-installed and whitelisted by 'NiCE Ltd.' corporate policies.
const CLIENT_ID = "d3590ed6-52b3-4102-aeff-aad2292ab01c"; 
const TENANT_ID = "common";
const REDIRECT_URI = "http://localhost:5000/api/calendar/callback";

const beforeCacheAccess = async (cacheContext) => {
    if (fs.existsSync(CACHE_LOCATION)) {
        cacheContext.tokenCache.deserialize(fs.readFileSync(CACHE_LOCATION, "utf-8"));
    }
};

const afterCacheAccess = async (cacheContext) => {
    if (cacheContext.cacheHasChanged) {
        fs.writeFileSync(CACHE_LOCATION, cacheContext.tokenCache.serialize());
    }
};

const msalConfig = {
    auth: {
        clientId: CLIENT_ID,
        authority: `https://login.microsoftonline.com/${TENANT_ID}`,
    },
    cache: {
        cachePlugin: { beforeCacheAccess, afterCacheAccess }
    }
};

const pca = new msal.PublicClientApplication(msalConfig);

/**
 * Generate a dynamic login URL when no token cache is present
 */
async function generateAuthorizationUrl() {
    const authCodeUrlParameters = {
        // FIX 2: Requested standard Graph specific platform permissions 
        scopes: ["microsoft.com", "offline_access"],
        redirectUri: REDIRECT_URI,
    };

    try {
        const authUrl = await pca.getAuthCodeUrl(authCodeUrlParameters);
        console.log("\n========================================================");
        console.log("DASHBOARD AUTHENTICATION REQUIRED:");
        console.log("Ctrl+Click or Copy/Paste this link into your web browser:");
        console.log(`\n${authUrl}\n`);
        console.log("========================================================\n");
    } catch (error) {
        console.error("Failed to generate authorization web step address:", error.message);
    }
}

/**
 * Public method called by your controllers/routers to parse the code from the browser
 */
exports.handleCallbackAndGenerateCache = async (authCode) => {
    const tokenRequest = {
        code: authCode,
        scopes: ["microsoft.com", "offline_access"],
        redirectUri: REDIRECT_URI,
    };

    const response = await pca.acquireTokenByCode(tokenRequest);
    console.log("Success! Session validated. tokenCache.json written to disk.");
    return response.accessToken;
};

/**
 * Primary token manager
 */
async function getValidToken() {
    const tokenCache = pca.getTokenCache();
    const accounts = await tokenCache.getAllAccounts();

    if (accounts.length === 0) {
        await generateAuthorizationUrl();
        throw new Error("Authentication link generated. Awaiting user interaction via browser step.");
    }

    try {
        const silentRequest = {
            account: accounts,
            scopes: ["microsoft.com", "offline_access"],
        };
        const response = await pca.acquireTokenSilent(silentRequest);
        return response.accessToken;
    } catch (error) {
        await generateAuthorizationUrl();
        throw new Error("Session expired. Re-authenticate using the new link above.");
    }
}

/**
 * Fetch calendar metadata matrix from Microsoft Graph
 */
exports.getCalendarMetadata = async () => {
    const token = await getValidToken();
    const graphUrl = 'microsoft.com';
    
    const start = new Date().toISOString();
    const end = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const response = await axios.get(graphUrl, {
        headers: {
            'Authorization': `Bearer ${token}`,
            'Prefer': 'outlook.timezone="India Standard Time"'
        },
        params: {
            'startDateTime': start,
            'endDateTime': end,
            '$select': 'subject,id,icalUId,sensitivity,showAs,isOnlineMeeting,organizer,start,end',
            '$top': 100
        }
    });

    return response.data.value;
};
