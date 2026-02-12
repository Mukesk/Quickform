import { GoogleFormDetector } from './detector.js';
import { FormFiller } from './filler.js';
import { UIInjector } from './ui-injector.js';

class ContentManager {
    constructor() {
        this.detector = new GoogleFormDetector();
        this.filler = new FormFiller();
        this.ui = new UIInjector();
        this.detectedFields = [];
    }

    init() {
        console.log('[FormFill] Content script initialized');

        // Always inject FAB for visibility check
        this.ui.injectFAB();

        // Initial detection
        this.detect();

        // Start observing matching potential DOM changes
        this.detector.startObserving();

        // Listen for messages
        chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    }

    detect() {
        this.detectedFields = this.detector.detectAllFields();
        if (this.detectedFields.length > 0) {
            console.log(`[FormFill] Detected ${this.detectedFields.length} fields`);
            this.ui.injectFAB();
            // The detector sends the message to background automatically
        }
    }

    async handleMessage(message, sender, sendResponse) {
        console.log('[FormFill] Received message:', message.type);

        switch (message.type) {
            case 'MATCHES_FOUND':
                // Show FAB if not already shown
                this.ui.injectFAB();
                // Maybe show a badge on FAB?
                break;

            case 'EXECUTE_FILL':
                const result = await this.filler.fillAllFields(message.matches, this.detectedFields);
                if (result.filled > 0) {
                    this.ui.showNotification(`Successfully filled ${result.filled} fields`, 'success');
                } else {
                    this.ui.showNotification('No fields could be filled', 'error');
                }
                break;

            case 'REQUEST_FIELDS_FOR_FILLING':
                // Re-detect to ensure freshness
                this.detectedFields = this.detector.detectAllFields();
                sendResponse({
                    fields: this.detectedFields.map(f => ({
                        id: f.id,
                        label: f.label
                    }))
                });
                break;

            case 'SHOW_NOTIFICATION':
                this.ui.showNotification(message.message, message.status || 'success');
                break;
        }
    }
}

// Start
const manager = new ContentManager();
// Allow some time for Google Forms to render dynamic content
setTimeout(() => {
    manager.init();
}, 1000);
