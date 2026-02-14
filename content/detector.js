export class GoogleFormDetector {
    constructor() {
        this.detectedFields = [];
        this.observerActive = false;
    }

    // Main detection function
    detectAllFields() {
        let fields = [];

        // Google Forms wraps each question in .Qr7Oae
        const questionContainers = document.querySelectorAll('.Qr7Oae');
        const totalFields = questionContainers.length;

        questionContainers.forEach((container, index) => {
            const field = this.extractFieldInfo(container, index, totalFields);
            if (field) {
                fields.push(field);
            }
        });

        // Fallback: If no Google Form specific fields found, try generic inputs
        if (fields.length === 0) {
            console.log('[FormFill] Standard detection failed, trying generic inputs...');
            fields = this.detectGenericFields();
        }

        this.detectedFields = fields;

        // Notify background script
        if (fields.length > 0) {
            chrome.runtime.sendMessage({
                type: 'FIELDS_DETECTED',
                fields: fields.map(f => ({
                    id: f.id,
                    label: f.label,
                    normalizedLabel: f.normalizedLabel,
                    type: f.type,
                    isRequired: f.isRequired,
                    options: f.options,
                    context: f.context // Send rich context to background
                }))
            });
        }

        return fields;
    }

    detectGenericFields() {
        const fields = [];
        // Try to find inputs with aria-labels or preceding labels
        const inputs = document.querySelectorAll('input:not([type="hidden"]), textarea, select');
        const totalFields = inputs.length;

        inputs.forEach((input, index) => {
            // Skip if it seems to be part of the extension UI
            if (input.closest('.formfill-fab-container')) return;

            let label = input.getAttribute('aria-label') || input.name || input.placeholder;

            // Try identifying by ID
            if (!label && input.id) {
                const labelElement = document.querySelector(`label[for="${input.id}"]`);
                if (labelElement) label = labelElement.textContent;
            }

            if (label) {
                const blacklist = [
                    'your answer',
                    'option 1',
                    'add option',
                    'press ⌘+c to copy',
                    'untitled question'
                ];

                if (blacklist.some(b => label.toLowerCase().includes(b))) {
                    console.log('[FormFill] Generic detection ignoring blacklisted label:', label);
                    return;
                }

                fields.push({
                    id: `field_gen_${index}`,
                    label: label,
                    normalizedLabel: this.normalizeLabel(label),
                    description: null,
                    type: input.tagName.toLowerCase() === 'textarea' ? 'textarea' : (input.type || 'text'),
                    isRequired: input.required,
                    element: input,
                    container: input.parentElement,
                    options: null,
                    dataEntryId: null,
                    context: {
                        description: null,
                        placeholder: input.placeholder || null,
                        inputType: input.type || 'text',
                        isRequired: input.required,
                        position: index,
                        totalFields: totalFields,
                        relativePosition: this.getRelativePosition(index, totalFields),
                        surroundingText: '',
                        nearbyKeywords: []
                    }
                });
            }
        });

        return fields;
    }

    extractFieldInfo(container, index, totalFields) {
        // Extract label (most reliable identifier)
        const label = this.extractLabel(container);
        if (!label) return null;

        // Determine field type
        const fieldType = this.determineFieldType(container);

        // Extract input element or interactive component
        const inputElement = this.findInputElement(container, fieldType);

        // Check if required
        const isRequired = container.querySelector('.freebirdFormviewerComponentsQuestionBaseRequiredAsterisk') !== null;

        // Extract description (helpful for context)
        const description = this.extractDescription(container);

        // Extract options (for dropdowns, radio, checkboxes)
        const options = this.extractOptions(container, fieldType);

        // Level 4: Context Extraction
        const placeholder = this.extractPlaceholder(container);
        const surroundingText = this.extractSurroundingText(container);
        const nearbyKeywords = this.extractNearbyKeywords(container, label, description);
        const relativePosition = this.getRelativePosition(index, totalFields);

        return {
            id: `field_${index}`,
            label: label,
            normalizedLabel: this.normalizeLabel(label),
            description: description,
            type: fieldType,
            isRequired: isRequired,
            element: inputElement,
            container: container,
            options: options,
            dataEntryId: inputElement?.getAttribute('data-answer-entry-id') || null,
            // Rich Context Object
            context: {
                description: description,
                placeholder: placeholder,
                inputType: fieldType,
                isRequired: isRequired,
                position: index,
                totalFields: totalFields,
                relativePosition: relativePosition, // "early" | "middle" | "late"
                surroundingText: surroundingText,
                nearbyKeywords: nearbyKeywords
            }
        };
    }

    extractLabel(container) {
        const blacklist = [
            'your answer',
            'option 1',
            'add option',
            'press ⌘+c to copy',
            'press ctrl+c to copy',
            'untitled question'
        ];

        let label = null;

        // Modern Google Forms Selectors (2024+)
        const titleSelectors = [
            '.M7eMe', // Most common text span
            '.HoXoMd[role="heading"]', // Heading container
            '.freebirdFormviewerComponentsQuestionBaseTitle' // Legacy
        ];

        for (const selector of titleSelectors) {
            const el = container.querySelector(selector);
            if (el) {
                // If it's the heading container, look for the text span inside or use own text
                // Also remove * for required
                const text = el.innerText.replace(/\*/g, '').trim();
                if (text) {
                    label = text;
                    break;
                }
            }
        }

        // Fallback: check for aria-label on input
        if (!label) {
            const input = container.querySelector('input, textarea, select');
            if (input) {
                // check aria-labelledby
                const ariaLabelledBy = input.getAttribute('aria-labelledby');
                if (ariaLabelledBy) {
                    // Start splitting by space to find the label ID (usually the first one)
                    const ids = ariaLabelledBy.split(/\s+/);
                    for (const id of ids) {
                        const labelElement = document.getElementById(id);
                        if (labelElement) {
                            label = labelElement.textContent.replace(/\*/g, '').trim();
                            if (label) break;
                        }
                    }
                }
            }
        }

        if (label && blacklist.some(b => label.toLowerCase().includes(b))) {
            console.log('[FormFill] Blacklisted field ignored:', label);
            return null;
        }

        return label;
    }

    extractDescription(container) {
        const descElement = container.querySelector('.freebirdFormviewerComponentsQuestionBaseDescription');
        return descElement ? descElement.textContent.trim() : null;
    }

    extractPlaceholder(container) {
        const input = container.querySelector('input, textarea');
        return input?.getAttribute('placeholder') || null;
    }

    extractSurroundingText(container) {
        // Get text from parent and sibling elements
        const parent = container.parentElement;
        if (!parent) return '';

        const siblings = Array.from(parent.children || []);
        const contextTexts = [];

        siblings.forEach(sibling => {
            if (sibling !== container) {
                const text = sibling.textContent.trim();
                if (text && text.length < 200) { // Avoid huge text blocks
                    contextTexts.push(text);
                }
            }
        });

        return contextTexts.join(' ');
    }

    extractNearbyKeywords(container, label, description) {
        const keywords = new Set();
        const importantWords = [
            'official', 'university', 'college', 'student', 'registration',
            'enrollment', 'id', 'number', 'code', 'contact', 'personal',
            'academic', 'year', 'semester', 'branch', 'department', 'mobile', 'email'
        ];

        // Check label
        if (label) {
            const labelLower = label.toLowerCase();
            importantWords.forEach(word => {
                if (labelLower.includes(word)) {
                    keywords.add(word);
                }
            });
        }

        // Check description
        if (description) {
            const descLower = description.toLowerCase();
            importantWords.forEach(word => {
                if (descLower.includes(word)) {
                    keywords.add(word);
                }
            });
        }

        return Array.from(keywords);
    }

    getRelativePosition(index, total) {
        if (total === 0) return 'middle';
        if (index < total * 0.33) return 'early';
        if (index > total * 0.66) return 'late';
        return 'middle';
    }

    determineFieldType(container) {
        // Check for specific input types
        if (container.querySelector('input[type="text"]')) return 'text';
        if (container.querySelector('input[type="email"]')) return 'email';
        if (container.querySelector('input[type="tel"]')) return 'tel';
        if (container.querySelector('input[type="date"]')) return 'date';
        if (container.querySelector('input[type="time"]')) return 'time';
        if (container.querySelector('input[type="url"]')) return 'url';
        if (container.querySelector('input[type="number"]')) return 'number';
        if (container.querySelector('textarea')) return 'textarea';

        // Check for custom Google Forms components
        if (container.querySelector('[role="listbox"]')) return 'dropdown';
        if (container.querySelector('[role="radiogroup"]')) return 'radio';
        if (container.querySelector('[role="group"]') || container.querySelector('[role="checkbox"]')) return 'checkbox';

        // Grid/scale questions
        if (container.querySelector('.freebirdFormviewerComponentsQuestionGridCell')) return 'grid';

        return 'unknown';
    }

    findInputElement(container, fieldType) {
        switch (fieldType) {
            case 'text':
            case 'email':
            case 'tel':
            case 'url':
            case 'number':
                return container.querySelector('input.whsOnd');

            case 'textarea':
                return container.querySelector('textarea.KHxj8b');

            case 'date':
            case 'time':
                return container.querySelector('input[type="date"], input[type="time"]');

            case 'dropdown':
                return container.querySelector('[role="listbox"]');

            case 'radio':
                return container.querySelector('[role="radiogroup"]');

            case 'checkbox':
                return container.querySelector('[role="group"]');

            default:
                return container.querySelector('input, textarea, select');
        }
    }

    extractOptions(container, fieldType) {
        const options = [];

        switch (fieldType) {
            case 'dropdown':
                const dropdownOptions = container.querySelectorAll('[role="option"] .vRMGwf');
                dropdownOptions.forEach(opt => {
                    options.push(opt.textContent.trim());
                });
                break;

            case 'radio':
                const radioOptions = container.querySelectorAll('[role="radio"] .vd3tt');
                radioOptions.forEach(opt => {
                    options.push(opt.textContent.trim());
                });
                break;

            case 'checkbox':
                const checkboxOptions = container.querySelectorAll('[role="checkbox"] .vd3tt');
                checkboxOptions.forEach(opt => {
                    options.push(opt.textContent.trim());
                });
                break;
        }

        return options.length > 0 ? options : null;
    }

    normalizeLabel(label) {
        return label
            .toLowerCase()
            .replace(/[^a-z0-9\s]/g, '') // Remove special chars
            .replace(/\s+/g, ' ')         // Normalize whitespace
            .trim();
    }

    // MutationObserver for dynamic content (Previous implementation logic maintained)
    startObserving() {
        if (this.observerActive) return;

        const targetNode = document.querySelector('.freebirdFormviewerViewFormContent') || document.body;

        const observer = new MutationObserver((mutations) => {
            let shouldRedetect = false;

            for (const mutation of mutations) {
                // Check if new form fields were added
                if (mutation.addedNodes.length > 0) {
                    for (const node of mutation.addedNodes) {
                        if (node.nodeType === 1 && (
                            node.classList?.contains('Qr7Oae') ||
                            node.querySelector?.('.Qr7Oae')
                        )) {
                            shouldRedetect = true;
                            break;
                        }
                    }
                }
            }

            if (shouldRedetect) {
                console.log('[FormFill] New fields detected, re-scanning...');
                this.detectAllFields();
            }
        });

        observer.observe(targetNode, {
            childList: true,
            subtree: true
        });

        this.observerActive = true;
        console.log('[FormFill] MutationObserver started');
    }

    stopObserving() {
        if (this.observer) {
            this.observer.disconnect();
            this.observerActive = false;
        }
    }
}
