import crypto from 'crypto';

export interface ServerEncryptionResult {
  encryptedContent: string;
  iv: string;
  salt: string;
}

export interface ServerDecryptionOptions {
  encryptedContent: string;
  iv: string;
  salt: string;
}

// Generate or use a consistent server encryption key
// In production, this should be stored as an environment variable
const getServerEncryptionKey = (): string => {
  return process.env.SERVER_ENCRYPTION_KEY || 'default-server-key-change-in-production';
};

/**
 * Encrypts content using server-side AES-256-CBC encryption
 */
export function encryptContentServer(content: string): ServerEncryptionResult {
  const serverKey = getServerEncryptionKey();
  
  // Generate random salt and IV
  const salt = crypto.randomBytes(32);
  const iv = crypto.randomBytes(16);
  
  // Derive encryption key using PBKDF2
  const key = crypto.pbkdf2Sync(serverKey, salt, 100000, 32, 'sha256');
  
  // Create cipher
  const cipher = crypto.createCipher('aes-256-cbc', key);
  
  // Encrypt the content
  let encrypted = cipher.update(content, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  return {
    encryptedContent: encrypted,
    iv: iv.toString('hex'),
    salt: salt.toString('hex')
  };
}

/**
 * Decrypts content using server-side AES-256-CBC decryption
 */
export function decryptContentServer(options: ServerDecryptionOptions): string | null {
  try {
    const { encryptedContent, iv, salt } = options;
    const serverKey = getServerEncryptionKey();
    
    // Convert hex strings back to buffers
    const saltBuffer = Buffer.from(salt, 'hex');
    
    // Derive the same key using PBKDF2
    const key = crypto.pbkdf2Sync(serverKey, saltBuffer, 100000, 32, 'sha256');
    
    // Create decipher
    const decipher = crypto.createDecipher('aes-256-cbc', key);
    
    // Decrypt the content
    let decrypted = decipher.update(encryptedContent, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Server decryption failed:', error);
    return null;
  }
}