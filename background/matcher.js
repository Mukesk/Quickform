export class FieldMatcher {
    constructor() {
        this.strategies = {
            exact: this.exactMatch.bind(this),
            fuzzy: this.fuzzyMatch.bind(this)
        };
    }

    // Main matching function
    async findMatch(fieldLabel, profileData, mappings, strategy = 'fuzzy') {
        // Hard block for garbage labels that sneak past detector
        const blacklist = [
            'your answer',
            'press ⌘+c to copy',
            'press ctrl+c to copy',
            'option 1',
            'untitled question'
        ];

        if (blacklist.some(b => fieldLabel.toLowerCase().includes(b))) {
            return { match: false, reason: 'blacklisted' };
        }

        const normalizedLabel = this.normalize(fieldLabel);

        // Flatten profile data to include customFields
        const flatProfile = { ...profileData };
        if (profileData.customFields) {
            Object.assign(flatProfile, profileData.customFields);
        }

        // 1. Check cached mappings first (highest priority)
        if (mappings && mappings[normalizedLabel]) {
            return this.resolveMapping(mappings[normalizedLabel], flatProfile);
        }

        // 2. Try exact match
        const exactResult = this.exactMatch(normalizedLabel, flatProfile);
        if (exactResult.match) return exactResult;

        // 3. Apply selected strategy
        if (strategy === 'fuzzy') {
            return this.fuzzyMatch(normalizedLabel, flatProfile, mappings);
        }

        return { match: false, value: null, confidence: 0 };
    }

    normalize(text) {
        if (!text) return '';
        return text
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    // Strategy 1: Exact Match
    exactMatch(label, profileData) {
        if (!profileData) return { match: false };

        // Direct key match
        if (profileData[label] !== undefined) {
            return { match: true, value: profileData[label], confidence: 1.0, key: label };
        }

        // Common variations
        const variations = this.generateVariations(label);
        for (const variation of variations) {
            if (profileData[variation]) {
                return { match: true, value: profileData[variation], confidence: 0.95, key: variation };
            }
        }

        return { match: false, value: null, confidence: 0 };
    }

    generateVariations(label) {
        const variations = [label];

        // camelCase
        const camelCase = label.replace(/\s+(.)/g, (_, char) => char.toUpperCase());
        variations.push(camelCase);

        // Remove spaces
        variations.push(label.replace(/\s+/g, ''));

        // snake_case
        variations.push(label.replace(/\s+/g, '_'));

        // Common abbreviations
        const abbrevMap = {
            'email': 'mail',
            'phone': 'mobile',
            'number': 'no',
            'address': 'addr'
        };

        Object.entries(abbrevMap).forEach(([full, abbrev]) => {
            if (label.includes(full)) {
                variations.push(label.replace(full, abbrev));
            }
            if (label.includes(abbrev)) {
                variations.push(label.replace(abbrev, full));
            }
        });

        return [...new Set(variations)];
    }

    // Strategy 2: Fuzzy Match (Levenshtein distance + keyword)
    fuzzyMatch(label, profileData, mappings) {
        if (!profileData) return { match: false };

        let bestMatch = { match: false, value: null, confidence: 0, key: null };

        // Extract keywords from label
        const keywords = this.extractKeywords(label);

        // Search through profile keys
        for (const [key, value] of Object.entries(profileData)) {
            if (typeof value !== 'string' && typeof value !== 'number') continue;

            // Calculate similarity
            const similarity = this.calculateSimilarity(label, key);

            // Keyword boost
            let keywordBoost = 0;
            keywords.forEach(keyword => {
                if (key.toLowerCase().includes(keyword)) {
                    keywordBoost += 0.2;
                }
            });

            const finalScore = Math.min(similarity + keywordBoost, 1.0);

            if (finalScore > bestMatch.confidence && finalScore > 0.6) {
                bestMatch = {
                    match: true,
                    value: value,
                    confidence: finalScore,
                    key: key
                };
            }
        }

        // Check fuzzy cache in mappings
        if (mappings && mappings._fuzzyCache) {
            for (const [cacheKey, profileKeys] of Object.entries(mappings._fuzzyCache)) {
                // Ignore very short or empty keys which cause false positives
                if (cacheKey.length < 3) continue;

                if (label.includes(cacheKey) || cacheKey.includes(label)) {
                    for (const profileKey of profileKeys) {
                        if (profileData[profileKey]) {
                            const cacheConfidence = 0.85;
                            if (cacheConfidence > bestMatch.confidence) {
                                bestMatch = {
                                    match: true,
                                    value: profileData[profileKey],
                                    confidence: cacheConfidence,
                                    key: profileKey,
                                    source: 'fuzzy_cache(' + cacheKey + ')'
                                };
                            }
                        }
                    }
                }
            }
        }

        return bestMatch;
    }

    extractKeywords(label) {
        const stopWords = ['the', 'your', 'is', 'are', 'of', 'in', 'a', 'an', 'and', 'or', 'please', 'enter'];
        const words = label.split(/\s+/);
        return words.filter(word => word.length > 2 && !stopWords.includes(word));
    }

    calculateSimilarity(str1, str2) {
        // Levenshtein distance
        const longer = str1.length > str2.length ? str1 : str2;
        const shorter = str1.length > str2.length ? str2 : str1;

        if (longer.length === 0) return 1.0;

        const distance = this.levenshteinDistance(longer, shorter);
        return (longer.length - distance) / longer.length;
    }

    levenshteinDistance(str1, str2) {
        const matrix = [];

        for (let i = 0; i <= str2.length; i++) {
            matrix[i] = [i];
        }

        for (let j = 0; j <= str1.length; j++) {
            matrix[0][j] = j;
        }

        for (let i = 1; i <= str2.length; i++) {
            for (let j = 1; j <= str1.length; j++) {
                if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1,
                        matrix[i][j - 1] + 1,
                        matrix[i - 1][j] + 1
                    );
                }
            }
        }

        return matrix[str2.length][str1.length];
    }

    resolveMapping(mappingKeys, profileData) {
        if (!profileData) return { match: false };

        // mappingKeys can be array or string
        const keys = Array.isArray(mappingKeys) ? mappingKeys : [mappingKeys];

        for (const key of keys) {
            if (profileData[key] !== undefined) {
                return {
                    match: true,
                    value: profileData[key],
                    confidence: 1.0,
                    key: key,
                    source: 'cached_mapping'
                };
            }
        }

        return { match: false, value: null, confidence: 0 };
    }
}
