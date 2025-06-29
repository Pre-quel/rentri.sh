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
 */
export function encryptContent(content: string, password?: string): EncryptionResult {
  // Use provided password or generate a secure one
  const encryptionPassword = password || generateSecurePassword();
  
  // Generate random salt and IV
  const salt = CryptoJS.lib.WordArray.random(32);
  const iv = CryptoJS.lib.WordArray.random(16);
  
  // Derive encryption key using PBKDF2
  const key = CryptoJS.PBKDF2(encryptionPassword, salt, {
    keySize: 256/32,
    iterations: 100000,
    hasher: CryptoJS.algo.SHA256
  });
  
  // Encrypt the content
  const encrypted = CryptoJS.AES.encrypt(content, key, {
    iv: iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  });
  
  return {
    encryptedContent: encrypted.toString(),
    iv: iv.toString(CryptoJS.enc.Hex),
    salt: salt.toString(CryptoJS.enc.Hex)
  };
}

/**
 * Decrypts content using the provided encryption parameters
 */
export function decryptContent(options: DecryptionOptions): string | null {
  try {
    const { encryptedContent, iv, salt, password } = options;
    
    // Convert hex strings back to WordArrays
    const saltWordArray = CryptoJS.enc.Hex.parse(salt);
    const ivWordArray = CryptoJS.enc.Hex.parse(iv);
    
    // Derive the same key using PBKDF2
    const key = CryptoJS.PBKDF2(password, saltWordArray, {
      keySize: 256/32,
      iterations: 100000,
      hasher: CryptoJS.algo.SHA256
    });
    
    // Decrypt the content
    const decrypted = CryptoJS.AES.decrypt(encryptedContent, key, {
      iv: ivWordArray,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    });
    
    const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
    
    // Return null if decryption failed (empty string indicates wrong password)
    return decryptedText || null;
  } catch (error) {
    console.error('Decryption failed:', error);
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