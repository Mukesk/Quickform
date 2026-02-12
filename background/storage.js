import { StorageEncryption } from './encryption.js';
import { CONSTANTS } from '../shared/constants.js';

export class StorageManager {
    constructor() {
        this.encryption = new StorageEncryption();
    }

    async saveProfile(profileData) {
        if (!profileData.id) {
            throw new Error("Profile ID is required");
        }

        const encrypted = await this.encryption.encrypt(profileData);
        await chrome.storage.local.set({
            [`profile_${profileData.id}`]: encrypted
        });

        // Also update the list of profiles (just IDs and names for quick access)
        await this.updateProfileList(profileData.id, profileData.name);
    }

    async getProfile(profileId) {
        const key = `profile_${profileId}`;
        const result = await chrome.storage.local.get(key);
        const encrypted = result[key];

        if (!encrypted) return null;

        return await this.encryption.decrypt(encrypted);
    }

    async getAllProfiles() {
        const list = await this.getProfileList();
        const profiles = [];

        for (const item of list) {
            const profile = await this.getProfile(item.id);
            if (profile) profiles.push(profile);
        }

        return profiles;
    }

    async updateProfileList(id, name) {
        const result = await chrome.storage.local.get('profile_list');
        let list = result.profile_list || [];

        const index = list.findIndex(p => p.id === id);
        if (index >= 0) {
            list[index].name = name;
        } else {
            list.push({ id, name });
        }

        await chrome.storage.local.set({ 'profile_list': list });
    }

    async getProfileList() {
        const result = await chrome.storage.local.get('profile_list');
        return result.profile_list || [];
    }

    async deleteProfile(id) {
        await chrome.storage.local.remove(`profile_${id}`);

        const result = await chrome.storage.local.get('profile_list');
        let list = result.profile_list || [];
        list = list.filter(p => p.id !== id);
        await chrome.storage.local.set({ 'profile_list': list });
    }

    async saveSettings(settings) {
        await chrome.storage.local.set({ 'settings': settings });
    }

    async getSettings() {
        const result = await chrome.storage.local.get('settings');
        // Merge with defaults to ensure new keys like 'learningMode' exist
        return { ...CONSTANTS.Defaults.SETTINGS, ...result.settings };
    }

    async getMappings() {
        const result = await chrome.storage.local.get('fieldMappings');
        return result.fieldMappings || {};
    }

    async saveMappings(mappings) {
        await chrome.storage.local.set({ 'fieldMappings': mappings });
    }
}
