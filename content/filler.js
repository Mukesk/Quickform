export class FormFiller {
    constructor() {
        this.fillDelay = 100; // ms between fills
    }

    async fillAllFields(matches, detectedFields) {
        console.log(`[FormFill] Filling ${matches.length} fields...`);

        let filled = 0;
        let skipped = 0;

        for (const match of matches) {
            // Find the field object from detectedFields by ID
            const field = detectedFields.find(f => f.id === match.fieldId);

            if (!field || !match.value) {
                skipped++;
                continue;
            }

            try {
                await this.fillField(field, match.value);
                this.highlightField(field, true);
                filled++;

                // Small delay to avoid detection
                await this.sleep(this.fillDelay);
            } catch (err) {
                console.error(`[FormFill] Error filling field "${field.label}":`, err);
                this.highlightField(field, false);
                skipped++;
            }
        }

        console.log(`[FormFill] Complete: ${filled} filled, ${skipped} skipped`);
        return { filled, skipped };
    }

    async fillField(field, value) {
        switch (field.type) {
            case 'text':
            case 'email':
            case 'tel':
            case 'url':
            case 'number':
                return this.fillTextInput(field.element, value);

            case 'textarea':
                return this.fillTextarea(field.element, value);

            case 'date':
            case 'time':
                // Ensure format is compatible
                return this.fillDateTimeInput(field.element, value);

            case 'dropdown':
                return this.fillDropdown(field.element, value, field.options);

            case 'radio':
                return this.fillRadio(field.element, value, field.options);

            case 'checkbox':
                return this.fillCheckbox(field.element, value, field.options);

            default:
                console.warn(`[FormFill] Unknown field type: ${field.type}`);
        }
    }

    fillTextInput(input, value) {
        if (!input) return;

        // Set value
        input.value = value;

        // Trigger events that Google Forms listens to
        this.triggerInputEvents(input);

        // Update data attribute
        input.setAttribute('data-initial-value', value);
    }

    fillTextarea(textarea, value) {
        if (!textarea) return;

        textarea.value = value;
        this.triggerInputEvents(textarea);
    }

    fillDateTimeInput(input, value) {
        if (!input) return;

        input.value = value;
        this.triggerInputEvents(input);
    }

    fillDropdown(container, value, options) {
        if (!container) return;

        // Open dropdown first usually
        // But Google Forms custom dropdowns are tricky.
        // Try to click container to open listbox if not native select

        // For now, let's try direct clicking on options if visible, 
        // or simulate finding the option.
        // Google Forms dropdowns are custom. 
        // Usually need to click detection logic here is complex.
        // Simplified approach: log warning if complex interaction needed.

        const optionElements = container.querySelectorAll('[role="option"]');

        if (optionElements.length > 0) {
            for (const optionEl of optionElements) {
                const optionText = optionEl.textContent.trim();

                if (optionText === value || optionText.toLowerCase() === value.toLowerCase()) {
                    optionEl.click();
                    // Trigger change event on container
                    const changeEvent = new Event('change', { bubbles: true });
                    container.dispatchEvent(changeEvent);
                    this.triggerInputEvents(container);
                    return;
                }
            }
        }

        // Fallback: Check if we need to open the dropdown
        // This is getting complex for MVP, might need user interaction for dropdowns if hidden.
        // Often Google Forms dropdowns load options only after click.
        // Attempt click on container to open.
        const trigger = container.querySelector('.MocG8c');
        if (trigger) {
            trigger.click();
            // Wait for options to appear?
            setTimeout(() => {
                // In a real implementation we'd need to re-query for options
                // This is a limitation for now.
            }, 300);
        }

        console.warn(`[FormFill] Could not reliably fill dropdown option: "${value}"`);
    }

    fillRadio(container, value, options) {
        if (!container) return;

        const radioButtons = container.querySelectorAll('[role="radio"]');

        for (const radio of radioButtons) {
            const labelText = radio.querySelector('.vd3tt')?.textContent.trim();

            if (labelText === value || labelText.toLowerCase() === value.toLowerCase()) {
                // Click the radio button
                radio.click();

                // Trigger change
                const changeEvent = new Event('change', { bubbles: true });
                container.dispatchEvent(changeEvent);

                return;
            }
        }
    }

    fillCheckbox(container, values, options) {
        if (!container) return;

        // Ensure values is array
        const valueArray = Array.isArray(values) ? values : [values];

        const checkboxes = container.querySelectorAll('[role="checkbox"]');

        checkboxes.forEach(checkbox => {
            const labelText = checkbox.querySelector('.vd3tt')?.textContent.trim();

            const shouldCheck = valueArray.some(val =>
                val === labelText || val.toLowerCase() === labelText.toLowerCase()
            );

            const isChecked = checkbox.getAttribute('aria-checked') === 'true';

            if (shouldCheck && !isChecked) {
                checkbox.click();
            } else if (!shouldCheck && isChecked) {
                // Uncheck if needed (optional)
                checkbox.click();
            }
        });

        const changeEvent = new Event('change', { bubbles: true });
        container.dispatchEvent(changeEvent);
    }

    triggerInputEvents(element) {
        // Google Forms listens to these events
        const events = [
            new Event('input', { bubbles: true }),
            new Event('change', { bubbles: true }),
            new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
            new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }),
            new FocusEvent('blur', { bubbles: true })
        ];

        events.forEach(event => element.dispatchEvent(event));

        // Also trigger React synthetic events if present
        let prototype = window.HTMLInputElement.prototype;
        if (element instanceof HTMLTextAreaElement) {
            prototype = window.HTMLTextAreaElement.prototype;
        } else if (element instanceof HTMLSelectElement) {
            prototype = window.HTMLSelectElement.prototype;
        }

        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            prototype,
            'value'
        );

        if (nativeInputValueSetter && nativeInputValueSetter.set) {
            nativeInputValueSetter.set.call(element, element.value);
        }

        const inputEvent = new Event('input', { bubbles: true });
        element.dispatchEvent(inputEvent);
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Visual feedback during filling
    highlightField(field, success = true) {
        const container = field.container;
        const originalBorder = container.style.border;

        container.style.border = success ? '2px solid #4CAF50' : '2px solid #FF5722';
        container.style.transition = 'border 0.3s ease';

        setTimeout(() => {
            container.style.border = originalBorder;
        }, 1000);
    }
}
