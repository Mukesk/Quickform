import { StorageManager } from './storage.js';
import { FieldMatcher } from './matcher.js';
import { FieldLearner } from './learner.js';
import { CONSTANTS } from '../shared/constants.js';

const storage = new StorageManager();
const matcher = new FieldMatcher();
const learner = new FieldLearner();

// Initialize on install
chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === 'install' || details.reason === 'update') {
        // Set default settings
        await storage.saveSettings(CONSTANTS.Defaults.SETTINGS);

        // Cleanup bad mappings (aggressive scan)
        const mappings = await storage.getMappings();
        let changed = false;

        console.log('[FormFill] key scan starting. Mappings count:', Object.keys(mappings).length);

        // Iterate ALL keys to find partial matches
        Object.keys(mappings).forEach(key => {
            const lowerKey = key.toLowerCase();
            if (lowerKey.includes('your answer') ||
                lowerKey.includes('press c to copy') ||
                lowerKey.includes('press ⌘') ||
                lowerKey.includes('option 1') ||
                lowerKey.includes('untitled question')) {

                console.log('[FormFill] REMOVING BAD MAPPING:', key);
                delete mappings[key];
                changed = true;
            }
        });

        // Deep clean fuzzy cache
        if (mappings._fuzzyCache) {
            console.log('[FormFill] Scanning fuzzy cache...');
            Object.keys(mappings._fuzzyCache).forEach(key => {
                const lowerKey = key.toLowerCase();
                if (lowerKey.includes('your answer') ||
                    lowerKey.includes('press c to copy') ||
                    lowerKey.includes('press ⌘') ||
                    lowerKey.includes('option 1') ||
                    lowerKey.includes('untitled question')) {

                    console.log('[FormFill] REMOVING BAD FUZZY CACHE:', key);
                    delete mappings._fuzzyCache[key];
                    changed = true;
                }
            });
        }

        if (changed) {
            await storage.saveMappings(mappings);
            console.log('[FormFill] Cleaned up bad mappings. New count:', Object.keys(mappings).length);
        }

        console.log('[FormFill] Extension initialized/updated');
    }
});

// Message handling
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handleMessage(message, sender, sendResponse);
    return true; // Keep channel open for async response
});

async function handleMessage(message, sender, sendResponse) {
    try {
        switch (message.type) {
            case 'FIELDS_DETECTED':
                await handleFieldsDetected(message.fields, sender.tab);
                sendResponse({ success: true });
                break;

            case 'TRIGGER_AUTOFILL':
                await handleAutofillTrigger(sender.tab);
                sendResponse({ success: true });
                break;

            case 'GET_PROFILE_DATA':
                const profile = await getActiveProfile();
                sendResponse({ profile });
                break;

            case 'OPEN_PROFILE_SELECTOR':
                chrome.runtime.openOptionsPage();
                break;
        }
    } catch (error) {
        console.error('[FormFill] Error handling message:', error);
        sendResponse({ success: false, error: error.message });
    }
}

async function handleFieldsDetected(fields, tab) {
    console.log('[FormFill] handleFieldsDetected called with', fields.length, 'fields');
    const profile = await getActiveProfile();
    if (!profile) {
        console.warn('[FormFill] No active profile found. Learning/Matching aborted.');
        // Notify user about missing profile?
        return;
    }

    const mappings = await storage.getMappings();
    const settings = await storage.getSettings();

    console.log('[FormFill] Handling detected fields:', fields.length);
    console.log('[FormFill] Settings:', settings);
    console.log('[FormFill] Mappings:', mappings);

    // Match fields
    const matches = [];
    const unknownFields = [];

    for (const field of fields) {
        const matchResult = await matcher.findMatch(
            field.label,
            profile.data,
            mappings,
            settings.matchingStrategy
        );

        if (matchResult.match) {
            matches.push({
                field: field,
                matchResult: matchResult
            });
        } else {
            unknownFields.push(field);
        }
    }

    console.log('[FormFill] Matches found:', matches.length);
    if (matches.length > 0) {
        matches.forEach(m => {
            console.log(`[FormFill] MATCH: "${m.field.label}" -> "${m.matchResult.key}" (Confidence: ${m.matchResult.confidence})`);
        });
    }
    console.log('[FormFill] Unknown fields:', unknownFields.length);

    // Send matches back to content script to display FAB/Notification
    if (matches.length > 0) {
        chrome.tabs.sendMessage(tab.id, {
            type: 'MATCHES_FOUND',
            count: matches.length
        });
    }

    // Handle learning for unknown fields
    if (settings.learningMode && unknownFields.length > 0) {
        console.log('[FormFill] Processing unknown fields from URL:', tab.url);

        for (const unknown of unknownFields) {
            // Suggest mappings based on profile data
            const suggestions = await learner.suggestMappings(unknown, profile.data);

            console.log(`[FormFill] Suggesting for "${unknown.label}":`, suggestions);

            // Always add to queue
            await learner.addToLearningQueue(unknown, suggestions, {
                url: tab.url,
                title: tab.title
            });
        }
    } else {
        console.log('[FormFill] Learning skipped. Mode:', settings.learningMode, 'Unknowns:', unknownFields.length);
    }
}

async function handleAutofillTrigger(tab) {
    const profile = await getActiveProfile();
    if (!profile) {
        // Notify user to create profile
        chrome.tabs.sendMessage(tab.id, {
            type: 'SHOW_NOTIFICATION',
            message: 'Please create a profile first!',
            status: 'error'
        });
        return;
    }

    const mappings = await storage.getMappings();
    const settings = await storage.getSettings();

    // Re-detect or ask content script for current fields? 
    // Better to ask content script to send fields again or just matching logic is needed?
    // Actually, content script should already have fields. 
    // Let's ask content script to `GET_MATCHES` and we return them.

    // Simpler flow: 
    // 1. User clicks FAB.
    // 2. Content script sends 'TRIGGER_AUTOFILL'
    // 3. Background gets profile, mappings.
    // 4. Background sends 'EXECUTE_FILL' with profile data and mappings to content script.
    // 5. Content script logic can do the matching locally? No, matcher is in background.

    // Let's stick to the plan: matching in background.
    // We need the detected fields from the tab. But we don't persist them in background per tab.
    // So we ask content script for fields first.

    // Wait, the content script already sent FIELDS_DETECTED. 
    // But we didn't store them.

    // Correct flow:
    // 1. Content script sends TRIGGER_AUTOFILL
    // 2. We ask content script for current fields (or we trust what it sends in the message)

    // Refined:
    // content script should send fields in TRIGGER_AUTOFILL? 
    // Or we send back a command "SEND_FIELDS_FOR_FILLING".

    chrome.tabs.sendMessage(tab.id, { type: 'REQUEST_FIELDS_FOR_FILLING' }, async (response) => {
        if (response && response.fields) {
            const matches = [];
            for (const field of response.fields) {
                const matchResult = await matcher.findMatch(
                    field.label,
                    profile.data,
                    mappings,
                    settings.matchingStrategy
                );

                if (matchResult.match) {
                    matches.push({
                        fieldId: field.id, // Content script needs to identify field by ID
                        value: matchResult.value
                    });
                }
            }

            // Send matches to content script to execute fill
            chrome.tabs.sendMessage(tab.id, {
                type: 'EXECUTE_FILL',
                matches: matches
            });
        }
    });
}

async function getActiveProfile() {
    const settings = await storage.getSettings() || CONSTANTS.Defaults.SETTINGS;
    let profileId = settings.activeProfileId;

    if (!profileId) {
        // If no active profile set, try to find the default or first one
        const profiles = await storage.getAllProfiles();
        if (profiles.length > 0) {
            const defaultProfile = profiles.find(p => p.isDefault) || profiles[0];
            profileId = defaultProfile.id;
            // Update settings
            settings.activeProfileId = profileId;
            await storage.saveSettings(settings);
        } else {
            return null;
        }
    }

    return await storage.getProfile(profileId);
}
