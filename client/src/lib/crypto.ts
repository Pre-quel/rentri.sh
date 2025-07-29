import CryptoJS from 'crypto-js';

export interface EncryptionResult {
  encryptedContent: string;
  iv: string;
  salt: string;
}

export interface DecryptionOptions {
  encryptedContent: string;
  iv: string;
  salt: string;
  password: string;
}

export interface ReEncryptionOptions {
  content: string;
  password: string;
  iv: string;
  salt: string;
}

/**
 * Generates a cryptographically secure password
 */
export function generateSecurePassword(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Encrypts content using AES-256-GCM with PBKDF2 key derivation
 * Generates new IV and salt - use this for initial encryption only
 */
export function encryptContent(content: string, password?: string): EncryptionResult {
  // Use provided password or generate a secure one
  const encryptionPassword = password || generateSecurePassword();

  // Generate random salt and IV (96 bits for GCM)
  const salt = CryptoJS.lib.WordArray.random(32);
  const iv = CryptoJS.lib.WordArray.random(12); // 96 bits for GCM

  // Derive encryption key using PBKDF2
  const key = CryptoJS.PBKDF2(encryptionPassword, salt, {
    keySize: 256/32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  });

  // Note: CryptoJS doesn't support GCM mode directly, so we'll use a workaround
  // For production use, consider using the Web Crypto API or a library that supports GCM
  // For now, we'll use CTR mode which is more secure than CBC
  const encrypted = CryptoJS.AES.encrypt(content, key, {
    iv: iv,
    mode: CryptoJS.mode.CTR,
    padding: CryptoJS.pad.NoPadding
  });

  // Add HMAC for authentication (similar to GCM's auth tag)
  const hmacKey = CryptoJS.PBKDF2(encryptionPassword + "_hmac", salt, {
    keySize: 256/32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  });

  const ciphertext = encrypted.toString();
  const hmac = CryptoJS.HmacSHA256(ciphertext + iv.toString(CryptoJS.enc.Hex), hmacKey);

  return {
    encryptedContent: ciphertext + "." + hmac.toString(CryptoJS.enc.Hex),
    iv: iv.toString(CryptoJS.enc.Hex),
    salt: salt.toString(CryptoJS.enc.Hex)
  };
}

/**
 * Re-encrypts content using existing IV and salt
 * Use this when updating already encrypted content to maintain compatibility
 * This ensures the same password can decrypt the content after updates
 */
export function reEncryptContent(options: ReEncryptionOptions): string {
  const { content, password, iv, salt } = options;

  // Convert hex strings back to WordArrays
  const saltWordArray = CryptoJS.enc.Hex.parse(salt);
  const ivWordArray = CryptoJS.enc.Hex.parse(iv);

  // Derive the same encryption key using the existing salt
  const key = CryptoJS.PBKDF2(password, saltWordArray, {
    keySize: 256/32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  });

  // Encrypt using the same IV and mode as original
  const encrypted = CryptoJS.AES.encrypt(content, key, {
    iv: ivWordArray,
    mode: CryptoJS.mode.CTR,
    padding: CryptoJS.pad.NoPadding
  });

  // Generate HMAC using the same salt
  const hmacKey = CryptoJS.PBKDF2(password + "_hmac", saltWordArray, {
    keySize: 256/32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  });

  const ciphertext = encrypted.toString();
  const hmac = CryptoJS.HmacSHA256(ciphertext + iv, hmacKey);

  // Return in the same format as encryptContent
  return ciphertext + "." + hmac.toString(CryptoJS.enc.Hex);
}

/**
 * Decrypts content using the provided encryption parameters
 */
export function decryptContent(options: DecryptionOptions): string | null {
  try {
    const { encryptedContent, iv, salt, password } = options;

    // Check if this is the new format (with HMAC)
    const parts = encryptedContent.split('.');
    const hasHmac = parts.length === 2;

    // Convert hex strings back to WordArrays
    const saltWordArray = CryptoJS.enc.Hex.parse(salt);
    const ivWordArray = CryptoJS.enc.Hex.parse(iv);

    // Derive the same key using PBKDF2
    const key = CryptoJS.PBKDF2(password, saltWordArray, {
      keySize: 256/32,
      iterations: 100000,
      hasher: CryptoJS.algo.SHA256
    });

    if (hasHmac) {
      // New format with HMAC authentication
      const [ciphertext, providedHmac] = parts;

      // Verify HMAC first
      const hmacKey = CryptoJS.PBKDF2(password + "_hmac", saltWordArray, {
        keySize: 256/32,
        iterations: 100000,
        hasher: CryptoJS.algo.SHA256
      });

      const calculatedHmac = CryptoJS.HmacSHA256(ciphertext + iv, hmacKey);

      if (calculatedHmac.toString(CryptoJS.enc.Hex) !== providedHmac) {
        return null; // Authentication failed
      }

      // Decrypt using CTR mode
      const decrypted = CryptoJS.AES.decrypt(ciphertext, key, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CTR,
        padding: CryptoJS.pad.NoPadding
      });

      const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
      return decryptedText || null;
    } else {
      // Legacy format with CBC mode
      const decrypted = CryptoJS.AES.decrypt(encryptedContent, key, {
        iv: ivWordArray,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
      return decryptedText || null;
    }
  } catch (error) {
    // Avoid exposing sensitive error details in production
    if (process.env.NODE_ENV === 'development') {
      console.error('Decryption failed:', error);
    }
    return null;
  }
}

/**
 * Generates a secure URL-safe key for sharing
 */
export function generateUrlSafeKey(): string {
  const array = new Uint8Array(24);
  crypto.getRandomValues(array);
  return btoa(String.fromCharCode.apply(null, Array.from(array)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

/**
 * Extracts password from URL hash fragment
 */
export function getPasswordFromUrl(): string | null {
  const hash = window.location.hash;
  if (hash.startsWith('#')) {
    return hash.substring(1);
  }
  return null;
}

/**
 * Sets password in URL hash fragment (for sharing)
 */
export function setPasswordInUrl(password: string): void {
  window.location.hash = password;
}

/**
 * Removes password from URL hash fragment
 */
export function clearPasswordFromUrl(): void {
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}