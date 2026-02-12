import { StorageManager } from '../../background/storage.js';
import { Utils } from '../../shared/utils.js';

export class ProfileEditor {
    constructor(formElement, overlayElement, saveCallback) {
        this.form = formElement;
        this.overlay = overlayElement;
        this.storage = new StorageManager();
        this.saveCallback = saveCallback;

        this.init();
    }

    init() {
        this.form.onsubmit = (e) => this.save(e);

        document.getElementById('close-editor-btn').onclick = () => this.close();

        // Auto-save JSON validation
        const jsonInput = document.getElementById('custom-json');
        jsonInput.onblur = () => {
            try {
                if (jsonInput.value.trim()) {
                    const parsed = JSON.parse(jsonInput.value);
                    jsonInput.value = JSON.stringify(parsed, null, 2);
                    jsonInput.setCustomValidity('');
                }
            } catch (e) {
                jsonInput.setCustomValidity('Invalid JSON format');
            }
        };
        jsonInput.oninput = () => jsonInput.setCustomValidity('');
    }

    open(profile = null) {
        this.form.reset();
        document.getElementById('editor-title').textContent = profile ? 'Edit Profile' : 'New Profile';
        document.getElementById('profile-id').value = profile ? profile.id : '';

        if (profile) {
            document.getElementById('profile-name').value = profile.name || '';

            // Populate fields
            const data = profile.data || {};
            const inputs = this.form.querySelectorAll('input:not([type="hidden"])');

            inputs.forEach(input => {
                if (data[input.name]) {
                    input.value = data[input.name];
                }
            });

            // Handle custom fields separately
            if (data.customFields) {
                document.getElementById('custom-json').value = JSON.stringify(data.customFields, null, 2);
            }
        }

        this.overlay.classList.remove('hidden');
    }

    close() {
        this.overlay.classList.add('hidden');
    }

    async save(e) {
        e.preventDefault();

        const formData = new FormData(this.form);
        const profileId = document.getElementById('profile-id').value;
        const name = document.getElementById('profile-name').value;

        const profileData = {
            id: profileId || Utils.generateId('profile'),
            name: name,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            data: {}
        };

        // Extract standard fields
        for (const [key, value] of formData.entries()) {
            if (value.trim() !== '') {
                profileData.data[key] = value.trim();
            }
        }

        // Extract JSON custom fields
        const jsonVal = document.getElementById('custom-json').value;
        if (jsonVal.trim()) {
            try {
                profileData.data.customFields = JSON.parse(jsonVal);
            } catch (err) {
                alert('Invalid JSON in Custom Fields');
                return;
            }
        }

        await this.storage.saveProfile(profileData);

        this.close();
        if (this.saveCallback) this.saveCallback();
    }
}
