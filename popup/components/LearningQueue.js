import { StorageManager } from '../../background/storage.js';

export class LearningQueue {
    constructor(containerElement, badgeElement) {
        this.container = containerElement;
        this.badge = badgeElement;
        this.storage = new StorageManager();
    }

    async loadQueue() {
        const result = await chrome.storage.local.get('learningQueue');
        const queue = result.learningQueue || {};
        const pendingItems = Object.values(queue).filter(item => item.status === 'pending');

        this.renderQueue(pendingItems);
        this.updateBadge(pendingItems.length);
    }

    updateBadge(count) {
        if (count > 0) {
            this.badge.textContent = count;
            this.badge.style.display = 'inline-block';
        } else {
            this.badge.style.display = 'none';
        }
    }

    async renderQueue(items) {
        this.container.innerHTML = '';

        if (items.length === 0) {
            this.container.innerHTML = `
        <div class="empty-state">
          <p>No new fields to review</p>
        </div>
      `;
            return;
        }

        // Fetch active profile details
        const settings = await this.storage.getSettings() || {};
        const profileId = settings.activeProfileId;
        let profileKeys = [];
        let profileName = 'Profile';

        if (profileId) {
            const profile = await this.storage.getProfile(profileId);
            if (profile) {
                profileName = profile.name;
                if (profile.data) {
                    profileKeys = Object.keys(profile.data).concat(
                        profile.data.customFields ? Object.keys(profile.data.customFields) : []
                    );
                    profileKeys = [...new Set(profileKeys)].filter(k => k !== 'customFields');
                }
            }
        }

        // Add "Add All" button if multiple items
        if (items.length > 1) {
            const batchActions = document.createElement('div');
            batchActions.className = 'batch-actions';
            batchActions.style.marginBottom = '12px';
            batchActions.style.padding = '8px';
            batchActions.style.background = '#e8f0fe';
            batchActions.style.borderRadius = '6px';
            batchActions.style.display = 'flex';
            batchActions.style.justifyContent = 'space-between';
            batchActions.style.alignItems = 'center';

            const label = document.createElement('span');
            label.textContent = `${items.length} new fields`;
            label.style.fontWeight = '600';
            label.style.fontSize = '12px';
            label.style.color = '#1a73e8';

            const addAllBtn = document.createElement('button');
            addAllBtn.textContent = `Add All to ${profileName}`;
            addAllBtn.className = 'btn-secondary'; // Assuming class exists or style it
            addAllBtn.style.fontSize = '12px';
            addAllBtn.style.padding = '4px 8px';
            addAllBtn.style.background = '#fff';
            addAllBtn.style.border = '1px solid #1a73e8';
            addAllBtn.style.color = '#1a73e8';
            addAllBtn.style.cursor = 'pointer';
            addAllBtn.style.borderRadius = '4px';

            addAllBtn.onclick = () => this.addAllToProfile(items);

            batchActions.appendChild(label);
            batchActions.appendChild(addAllBtn);
            this.container.appendChild(batchActions);
        }

        items.forEach(item => {
            const el = document.createElement('div');
            el.className = 'learning-item';

            const header = document.createElement('div');
            header.className = 'learning-header';
            header.innerHTML = `
        <span class="learning-label">${item.fieldLabel}</span>
      `;

            const context = document.createElement('div');
            context.className = 'learning-context';
            context.textContent = `Found in: ${item.formTitle || 'Unknown Form'}`;

            const suggestions = document.createElement('div');
            suggestions.className = 'learning-suggestions';

            // 1. "Add to Profile" Quick Action (Primary)
            const quickAddBtn = document.createElement('div');
            quickAddBtn.className = 'suggestion-chip';
            quickAddBtn.style.background = '#e6fffa';
            quickAddBtn.style.color = '#00796b';
            quickAddBtn.style.borderColor = '#b2dfdb';
            quickAddBtn.style.fontWeight = '500';
            quickAddBtn.innerHTML = `<span>+ Add to ${profileName}</span>`;
            quickAddBtn.title = `Create field "${this.toCamelCase(item.normalizedLabel)}" in execution profile`;
            quickAddBtn.onclick = () => this.addToProfile(item);
            suggestions.appendChild(quickAddBtn);

            // 2. Existing Suggestions
            if (item.suggestedMappings && item.suggestedMappings.length > 0) {
                item.suggestedMappings.forEach(key => {
                    const chip = document.createElement('span');
                    chip.className = 'suggestion-chip';
                    chip.textContent = `Map to: ${key}`;
                    chip.onclick = () => this.confirmMapping(item.id, key);
                    suggestions.appendChild(chip);
                });
            }

            // 3. Manual Mapping Dropdown
            const manualMapContainer = document.createElement('div');
            manualMapContainer.style.marginTop = '8px';
            manualMapContainer.style.display = 'flex';
            manualMapContainer.style.gap = '4px';

            const select = document.createElement('select');
            select.style.padding = '4px';
            select.style.borderRadius = '4px';
            select.style.border = '1px solid #ccc';
            select.style.maxWidth = '150px';

            const defaultOption = document.createElement('option');
            defaultOption.text = 'Map to existing...';
            defaultOption.value = '';
            select.appendChild(defaultOption);

            profileKeys.forEach(key => {
                const opt = document.createElement('option');
                opt.value = key;
                opt.text = key;
                select.appendChild(opt);
            });

            const confirmBtn = document.createElement('button');
            confirmBtn.textContent = '✓';
            confirmBtn.style.padding = '4px 8px';
            confirmBtn.style.cursor = 'pointer';
            confirmBtn.title = 'Confirm Mapping';
            confirmBtn.onclick = () => {
                if (select.value) this.confirmMapping(item.id, select.value);
            };

            manualMapContainer.appendChild(select);
            manualMapContainer.appendChild(confirmBtn);
            suggestions.appendChild(manualMapContainer);

            // 4. Manual Ignore button
            const ignoreBtn = document.createElement('span');
            ignoreBtn.className = 'suggestion-chip';
            ignoreBtn.style.color = '#777';
            ignoreBtn.style.borderColor = '#ccc';
            ignoreBtn.textContent = 'Ignore';
            ignoreBtn.style.float = 'right';
            ignoreBtn.onclick = () => this.ignoreMapping(item.id);
            suggestions.appendChild(ignoreBtn);

            el.appendChild(header);
            el.appendChild(context);
            el.appendChild(suggestions);
            this.container.appendChild(el);
        });
    }

    toCamelCase(str) {
        return str
            .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => {
                return index === 0 ? word.toLowerCase() : word.toUpperCase();
            })
            .replace(/\s+/g, '');
    }

    async addAllToProfile(items) {
        if (!confirm(`Add ${items.length} new fields to your profile?`)) return;

        for (const item of items) {
            await this.addToProfile(item, false); // false = don't reload queue each time
        }
        this.loadQueue(); // Reload once at the end
    }

    async addToProfile(item, reload = true) {
        try {
            const settings = await this.storage.getSettings() || {};
            const profileId = settings.activeProfileId;
            if (!profileId) {
                alert('No active profile found');
                return;
            }

            const profile = await this.storage.getProfile(profileId);
            if (!profile) {
                alert('Profile not found');
                return;
            }

            // Generate key
            const newKey = this.toCamelCase(item.normalizedLabel);

            // Add to custom fields
            if (!profile.data.customFields) profile.data.customFields = {};

            // Only set if not already present to avoid overwriting (though unlikely given it's "unknown")
            if (!profile.data.customFields[newKey] && !profile.data[newKey]) {
                // Prompt user for a default value
                const defaultValue = prompt(`Enter a default value for "${item.fieldLabel}":`, "") || "";
                profile.data.customFields[newKey] = defaultValue;
            }

            // Save Profile
            await this.storage.saveProfile(profile);

            // Create Mapping
            await this.confirmMapping(item.id, newKey, false); // false = internal call, don't reload yet if batch

            if (reload) this.loadQueue();

            // Trigger autofill on the active tab so user sees immediate result
            const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
            if (tabs && tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, { type: 'TRIGGER_AUTOFILL' });
            }

        } catch (e) {
            console.error('Failed to add to profile', e);
            alert('Error adding field to profile');
        }
    }

    async confirmMapping(queueId, profileKey, reload = true) {
        // This logic should ideally be in background or shared learner,
        // but for simplicity we can implement it here accessing storage directly.

        const result = await chrome.storage.local.get(['learningQueue', 'fieldMappings']);
        const queue = result.learningQueue || {};
        const mappings = result.fieldMappings || {};
        const item = queue[queueId];

        if (!item) return;

        // Update mappings
        mappings[item.normalizedLabel] = profileKey;

        // Update fuzzy cache (simplified version)
        if (!mappings._fuzzyCache) mappings._fuzzyCache = {};
        const keywords = item.normalizedLabel.split(/\s+/).filter(w => w.length > 2);
        keywords.forEach(k => {
            if (!mappings._fuzzyCache[k]) mappings._fuzzyCache[k] = [];
            if (!mappings._fuzzyCache[k].includes(profileKey)) mappings._fuzzyCache[k].push(profileKey);
        });

        // Update item status
        item.status = 'mapped';
        item.mappedTo = profileKey;
        queue[queueId] = item;

        await chrome.storage.local.set({ learningQueue: queue, fieldMappings: mappings });
        if (reload) this.loadQueue();
    }

    async ignoreMapping(queueId) {
        const result = await chrome.storage.local.get('learningQueue');
        const queue = result.learningQueue || {};

        if (queue[queueId]) {
            queue[queueId].status = 'ignored';
            await chrome.storage.local.set({ learningQueue: queue });
            this.loadQueue();
        }
    }
}
