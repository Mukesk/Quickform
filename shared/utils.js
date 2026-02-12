export const Utils = {
    // Generate a unique ID
    generateId: (prefix = 'id') => {
        return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    },

    // Deep clone an object
    deepClone: (obj) => {
        return JSON.parse(JSON.stringify(obj));
    },

    // Sleep for a given amount of time
    sleep: (ms) => {
        return new Promise(resolve => setTimeout(resolve, ms));
    },

    // Debounce function
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};
