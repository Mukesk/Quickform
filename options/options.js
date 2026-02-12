import { StorageManager } from '../background/storage.js';
import { CONSTANTS } from '../shared/constants.js';

const storage = new StorageManager();

document.addEventListener('DOMContentLoaded', async () => {
    await loadSettings();

    document.getElementById('settings-form').addEventListener('submit', (e) => {
        e.preventDefault();
        saveSettings();
    });

    document.getElementById('clear-mappings-btn').addEventListener('click', async () => {
        if (confirm('Clear all learned field mappings? This cannot be undone.')) {
            await storage.saveMappings({});
            alert('Mappings cleared.');
        }
    });
});

async function loadSettings() {
    const current = await storage.getSettings() || CONSTANTS.Defaults.SETTINGS;

    // Apply to form
    document.getElementById('autoFillEnabled').checked = current.autoFillEnabled;
    document.getElementById('showNotifications').checked = current.showNotifications;
    document.getElementById('learningMode').checked = current.learningMode;
    document.getElementById('matchingStrategy').value = current.matchingStrategy || 'fuzzy';
    document.getElementById('autoFillDelay').value = current.autoFillDelay || 500;
}

async function saveSettings() {
    const settings = await storage.getSettings() || CONSTANTS.Defaults.SETTINGS;

    settings.autoFillEnabled = document.getElementById('autoFillEnabled').checked;
    settings.showNotifications = document.getElementById('showNotifications').checked;
    settings.learningMode = document.getElementById('learningMode').checked;
    settings.matchingStrategy = document.getElementById('matchingStrategy').value;
    settings.autoFillDelay = parseInt(document.getElementById('autoFillDelay').value, 10);

    await storage.saveSettings(settings);

    const status = document.getElementById('save-status');
    status.textContent = 'Settings saved!';
    status.classList.add('visible');

    setTimeout(() => {
        status.classList.remove('visible');
    }, 2000);
}
