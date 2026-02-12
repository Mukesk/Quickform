export class FieldLearner {
    constructor() {
        this.pendingMappings = new Map();
    }

    async detectUnknownFields(detectedFields, existingMappings) {
        const unknownFields = [];

        for (const field of detectedFields) {
            const normalizedLabel = field.normalizedLabel;

            // Check if we have a mapping
            let hasMapping = existingMappings && existingMappings[normalizedLabel];

            // Check fuzzy cache if no direct mapping
            if (!hasMapping && existingMappings) {
                hasMapping = this.checkFuzzyCache(normalizedLabel, existingMappings._fuzzyCache);
            }

            if (!hasMapping) {
                unknownFields.push(field);
            }
        }

        return unknownFields;
    }

    checkFuzzyCache(label, cache) {
        if (!cache) return false;

        for (const cacheKey of Object.keys(cache)) {
            if (label.includes(cacheKey) || cacheKey.includes(label)) {
                return true;
            }
        }

        return false;
    }

    async suggestMappings(unknownField, profileData) {
        const suggestions = [];
        const label = unknownField.normalizedLabel;

        // Extract keywords
        const keywords = label.split(/\s+/).filter(w => w.length > 2);

        // Search profile keys for matches
        for (const [key, value] of Object.entries(profileData)) {
            if (typeof value !== 'string' && typeof value !== 'number') continue;

            let score = 0;

            // Keyword matching
            keywords.forEach(keyword => {
                if (key.toLowerCase().includes(keyword)) {
                    score += 0.3;
                }
            });

            // Levenshtein similarity (simplified here, ideally reuse Matcher logic)
            const similarity = this.calculateSimilarity(label, key);
            score += similarity * 0.7;

            if (score > 0.4) {
                suggestions.push({
                    profileKey: key,
                    value: value,
                    confidence: score
                });
            }
        }

        // Sort by confidence
        suggestions.sort((a, b) => b.confidence - a.confidence);

        return suggestions.slice(0, 3); // Top 3 suggestions
    }

    calculateSimilarity(str1, str2) {
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;
        if (longer.length === 0) return 1.0;

        let matches = 0;
        for (let i = 0; i < shorter.length; i++) {
            if (longer.includes(shorter[i])) matches++;
        }
        return matches / longer.length;
    }

    async addToLearningQueue(unknownField, suggestions, formContext) {
        const queueItem = {
            id: `queue_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            fieldLabel: unknownField.label,
            normalizedLabel: unknownField.normalizedLabel,
            detectedOn: formContext.url,
            formTitle: formContext.title,
            suggestedMappings: suggestions.map(s => s.profileKey),
            confidence: suggestions[0]?.confidence || 0,
            timestamp: Date.now(),
            status: 'pending'
        };

        // Store in chrome.storage
        const result = await chrome.storage.local.get('learningQueue');
        const queue = result.learningQueue || {};

        // Avoid duplicates
        const alreadyExists = Object.values(queue).some(item =>
            item.normalizedLabel === queueItem.normalizedLabel && item.status === 'pending'
        );

        if (!alreadyExists) {
            queue[queueItem.id] = queueItem;
            console.log('[FormFill] Saving learning queue:', Object.keys(queue).length, 'items');
            await chrome.storage.local.set({ learningQueue: queue });

            // Notify user via badge
            const pendingCount = Object.values(queue).filter(q => q.status === 'pending').length;
            this.updateBadge(pendingCount);
        }

        return queueItem;
    }

    updateBadge(count) {
        if (count > 0) {
            chrome.action.setBadgeText({ text: String(count) });
            chrome.action.setBadgeBackgroundColor({ color: '#FF5722' });
        } else {
            chrome.action.setBadgeText({ text: '' });
        }
    }
}
