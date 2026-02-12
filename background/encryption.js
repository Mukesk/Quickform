export class StorageEncryption {
    constructor() {
        this.algorithm = 'AES-GCM';
        this.keyLength = 256;
    }

    async generateKey() {
        // Generate encryption key using Web Crypto API
        const key = await crypto.subtle.generateKey(
            {
                name: this.algorithm,
                length: this.keyLength
            },
            true,
            ['encrypt', 'decrypt']
        );

        // Export and store in chrome.storage.local (not synced)
        const exportedKey = await crypto.subtle.exportKey('raw', key);
        const keyArray = Array.from(new Uint8Array(exportedKey));

        await chrome.storage.local.set({
            '_encryptionKey': keyArray
        });

        return key;
    }

    async getKey() {
        const result = await chrome.storage.local.get('_encryptionKey');

        if (!result._encryptionKey) {
            return await this.generateKey();
        }

        const keyBuffer = new Uint8Array(result._encryptionKey).buffer;
        return await crypto.subtle.importKey(
            'raw',
            keyBuffer,
            this.algorithm,
            true,
            ['encrypt', 'decrypt']
        );
    }

    async encrypt(data) {
        const key = await this.getKey();
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(JSON.stringify(data));

        // Generate random IV
        const iv = crypto.getRandomValues(new Uint8Array(12));

        const encryptedBuffer = await crypto.subtle.encrypt(
            {
                name: this.algorithm,
                iv: iv
            },
            key,
            dataBuffer
        );

        // Combine IV and encrypted data
        const encryptedArray = new Uint8Array(encryptedBuffer);
        const combined = new Uint8Array(iv.length + encryptedArray.length);
        combined.set(iv);
        combined.set(encryptedArray, iv.length);

        // Convert to base64 for storage
        return btoa(String.fromCharCode(...combined));
    }

    async decrypt(encryptedData) {
        try {
            const key = await this.getKey();

            // Decode from base64
            const combined = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));

            // Extract IV and encrypted data
            const iv = combined.slice(0, 12);
            const data = combined.slice(12);

            const decryptedBuffer = await crypto.subtle.decrypt(
                {
                    name: this.algorithm,
                    iv: iv
                },
                key,
                data
            );

            const decoder = new TextDecoder();
            return JSON.parse(decoder.decode(decryptedBuffer));
        } catch (e) {
            console.error("Decryption failed:", e);
            return null;
        }
    }
}
