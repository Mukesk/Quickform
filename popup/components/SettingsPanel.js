export class SettingsPanel {
    // Allow Quick Access to settings from Popup
    constructor() {
        // For now, settings are redirect to Options page
        // But we could add quick toggles here
    }

    openOptions() {
        if (chrome.runtime.openOptionsPage) {
            chrome.runtime.openOptionsPage();
        } else {
            window.open(chrome.runtime.getURL('options/options.html'));
        }
    }
}
