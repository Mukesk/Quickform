export const CONSTANTS = {
    StorageKeys: {
        PROFILES: 'profiles',
        FIELD_MAPPINGS: 'fieldMappings',
        SETTINGS: 'settings',
        LEARNING_QUEUE: 'learningQueue',
        ANALYTICS: 'analytics',
        ENCRYPTION_KEY: '_encryptionKey'
    },

    Defaults: {
        SETTINGS: {
            autoFillEnabled: true,
            autoFillDelay: 500,
            showNotifications: true,
            requireConfirmation: false,
            activeProfileId: null, // Will be set to first created profile
            encryptionEnabled: true,
            learningMode: true,
            matchingStrategy: 'fuzzy',
            theme: 'light'
        }
    },

    MessageTypes: {
        FIELDS_DETECTED: 'FIELDS_DETECTED',
        FIELDS_UPDATED: 'FIELDS_UPDATED',
        TRIGGER_AUTOFILL: 'TRIGGER_AUTOFILL',
        OPEN_PROFILE_SELECTOR: 'OPEN_PROFILE_SELECTOR',
        GET_PROFILE_DATA: 'GET_PROFILE_DATA'
    }
};
