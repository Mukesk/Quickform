export class SecurityManager {
    static async sanitizeData(data) {
        // Remove sensitive patterns before logging or if needed for export
        // Note: Use this only when data needs to be exposed/logged, 
        // internal storage should keep data encrypted but intact.
        const sanitized = JSON.parse(JSON.stringify(data));

        const sensitiveKeys = ['password', 'ssn', 'credit', 'cvv', 'key', 'token'];

        const recursiveSanitize = (obj) => {
            for (const key in obj) {
                if (typeof obj[key] === 'object' && obj[key] !== null) {
                    recursiveSanitize(obj[key]);
                } else if (sensitiveKeys.some(sk => key.toLowerCase().includes(sk))) {
                    obj[key] = '***REDACTED***';
                }
            }
        };

        recursiveSanitize(sanitized);
        return sanitized;
    }

    static validateOrigin(url) {
        // Only allow Google Forms
        const allowedOrigins = [
            'https://docs.google.com/forms'
        ];

        return allowedOrigins.some(origin => url.startsWith(origin));
    }

    static async generateSecureId() {
        const array = new Uint8Array(16);
        crypto.getRandomValues(array);
        return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
    }
}
