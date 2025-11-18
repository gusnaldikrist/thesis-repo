import crypto from 'crypto';
import { createReadStream, createWriteStream } from 'fs';
import fs from 'fs/promises';
import { pipeline } from 'stream/promises';
import {
  BACKUP_ENCRYPTION_KEY,
  BACKUP_ENCRYPTION_ALGORITHM,
} from '../../config/backup.js';
import logger from '../../utils/logger.js';

// Encryption constants
const IV_LENGTH = 16; // AES block size
const KEY_LENGTH = 32; // 256 bits
const PBKDF2_ITERATIONS = 100000;
const PBKDF2_SALT = 'thesis-backup-salt-v1'; // Should be from env in production

/**
 * Encrypt a file using AES-256-CBC
 * @param {string} inputPath - Path to file to encrypt
 * @param {string} outputPath - Path where encrypted file will be saved
 * @param {string} encryptionKey - Encryption key (hex string, optional)
 * @returns {Promise<Object>} Encryption result with IV and path
 */
export async function encryptFile(inputPath, outputPath, encryptionKey = BACKUP_ENCRYPTION_KEY) {
  logger.info('Starting file encryption', { inputPath, outputPath });

  try {
    // Validate encryption key
    if (!encryptionKey) {
      throw new Error('Encryption key is required but not configured');
    }

    // Derive key if it's a string (password)
    const key = deriveKeyFromString(encryptionKey);

    // Generate random IV
    const iv = crypto.randomBytes(IV_LENGTH);

    // Create cipher
    const cipher = crypto.createCipheriv(BACKUP_ENCRYPTION_ALGORITHM, key, iv);

    // Get input file size
    const inputStats = await fs.stat(inputPath);
    const inputSize = inputStats.size;

    // Create streams
    const inputStream = createReadStream(inputPath);
    const outputStream = createWriteStream(outputPath);

    // Write IV at the beginning of the output file
    outputStream.write(iv);

    // Encrypt and write
    await pipeline(inputStream, cipher, outputStream);

    // Get output file size
    const outputStats = await fs.stat(outputPath);

    logger.info('File encryption completed', {
      inputPath,
      outputPath,
      inputSize,
      outputSize: outputStats.size,
    });

    return {
      success: true,
      path: outputPath,
      iv: iv.toString('hex'),
      inputSize,
      outputSize: outputStats.size,
    };
  } catch (error) {
    logger.error('File encryption failed', {
      error: error.message,
      stack: error.stack,
      inputPath,
      outputPath,
    });
    throw error;
  }
}

/**
 * Decrypt a file using AES-256-CBC
 * @param {string} inputPath - Path to encrypted file
 * @param {string} outputPath - Path where decrypted file will be saved
 * @param {string} encryptionKey - Encryption key (hex string, optional)
 * @returns {Promise<Object>} Decryption result
 */
export async function decryptFile(inputPath, outputPath, encryptionKey = BACKUP_ENCRYPTION_KEY) {
  logger.info('Starting file decryption', { inputPath, outputPath });

  try {
    // Validate encryption key
    if (!encryptionKey) {
      throw new Error('Encryption key is required but not configured');
    }

    // Derive key if it's a string (password)
    const key = deriveKeyFromString(encryptionKey);

    // Read IV from the beginning of the file
    const fileHandle = await fs.open(inputPath, 'r');
    const iv = Buffer.alloc(IV_LENGTH);

    try {
      await fileHandle.read(iv, 0, IV_LENGTH, 0);
    } finally {
      await fileHandle.close();
    }

    // Create decipher
    const decipher = crypto.createDecipheriv(BACKUP_ENCRYPTION_ALGORITHM, key, iv);

    // Get input file size
    const inputStats = await fs.stat(inputPath);
    const inputSize = inputStats.size;

    // Create streams (skip IV in input)
    const inputStream = createReadStream(inputPath, { start: IV_LENGTH });
    const outputStream = createWriteStream(outputPath);

    // Decrypt and write
    await pipeline(inputStream, decipher, outputStream);

    // Get output file size
    const outputStats = await fs.stat(outputPath);

    logger.info('File decryption completed', {
      inputPath,
      outputPath,
      inputSize,
      outputSize: outputStats.size,
    });

    return {
      success: true,
      path: outputPath,
      inputSize,
      outputSize: outputStats.size,
    };
  } catch (error) {
    logger.error('File decryption failed', {
      error: error.message,
      stack: error.stack,
      inputPath,
      outputPath,
    });

    // Provide helpful error message for wrong key
    if (error.message.includes('bad decrypt') || error.message.includes('wrong final block length')) {
      throw new Error('Decryption failed: Invalid encryption key or corrupted file');
    }

    throw error;
  }
}

/**
 * Derive encryption key from string
 * @param {string} keyString - Key string (password or hex key)
 * @returns {Buffer} Derived key
 */
function deriveKeyFromString(keyString) {
  // If it's already a valid hex key of correct length, use it directly
  if (isValidHexKey(keyString)) {
    return Buffer.from(keyString, 'hex');
  }

  // Otherwise, derive key using PBKDF2
  return crypto.pbkdf2Sync(
    keyString,
    PBKDF2_SALT,
    PBKDF2_ITERATIONS,
    KEY_LENGTH,
    'sha256'
  );
}

/**
 * Check if string is a valid hex key
 * @param {string} keyString - String to check
 * @returns {boolean} True if valid hex key
 */
function isValidHexKey(keyString) {
  if (typeof keyString !== 'string') {
    return false;
  }

  // Check if it's hex and correct length
  const hexRegex = /^[0-9a-f]+$/i;
  return hexRegex.test(keyString) && keyString.length === KEY_LENGTH * 2;
}

/**
 * Generate a secure random encryption key
 * @returns {string} Hex-encoded encryption key
 */
export function generateEncryptionKey() {
  const key = crypto.randomBytes(KEY_LENGTH);
  return key.toString('hex');
}

/**
 * Derive key from password using PBKDF2
 * @param {string} password - User password
 * @param {string} salt - Salt (optional, uses default if not provided)
 * @returns {Promise<string>} Hex-encoded derived key
 */
export async function deriveKeyFromPassword(password, salt = PBKDF2_SALT) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256', (error, derivedKey) => {
      if (error) {
        reject(error);
      } else {
        resolve(derivedKey.toString('hex'));
      }
    });
  });
}

/**
 * Verify if a file is encrypted
 * @param {string} filePath - Path to file
 * @returns {Promise<boolean>} True if file appears to be encrypted
 */
export async function isFileEncrypted(filePath) {
  try {
    // Read first few bytes
    const fileHandle = await fs.open(filePath, 'r');
    const buffer = Buffer.alloc(16);

    try {
      await fileHandle.read(buffer, 0, 16, 0);

      // Encrypted files should have high entropy (randomness)
      // This is a simple heuristic - not 100% reliable
      const entropy = calculateEntropy(buffer);

      // Encrypted data typically has entropy > 7.5 (out of 8)
      return entropy > 7.5;
    } finally {
      await fileHandle.close();
    }
  } catch (error) {
    logger.error('Failed to check if file is encrypted', {
      error: error.message,
      filePath,
    });
    return false;
  }
}

/**
 * Calculate Shannon entropy of a buffer
 * @param {Buffer} buffer - Buffer to analyze
 * @returns {number} Entropy value (0-8)
 */
function calculateEntropy(buffer) {
  const frequency = new Array(256).fill(0);

  // Count byte frequencies
  for (const byte of buffer) {
    frequency[byte]++;
  }

  // Calculate entropy
  let entropy = 0;
  const length = buffer.length;

  for (const count of frequency) {
    if (count === 0) continue;

    const probability = count / length;
    entropy -= probability * Math.log2(probability);
  }

  return entropy;
}

/**
 * Test encryption/decryption roundtrip
 * @param {string} testFilePath - Path to test file
 * @param {string} encryptionKey - Encryption key to test
 * @returns {Promise<boolean>} True if roundtrip successful
 */
export async function testEncryptionRoundtrip(testFilePath, encryptionKey) {
  const tempDir = '/tmp/encryption-test';
  const encryptedPath = `${tempDir}/encrypted.tmp`;
  const decryptedPath = `${tempDir}/decrypted.tmp`;

  try {
    // Ensure temp directory
    await fs.mkdir(tempDir, { recursive: true });

    // Read original file
    const originalContent = await fs.readFile(testFilePath);

    // Encrypt
    await encryptFile(testFilePath, encryptedPath, encryptionKey);

    // Decrypt
    await decryptFile(encryptedPath, decryptedPath, encryptionKey);

    // Read decrypted content
    const decryptedContent = await fs.readFile(decryptedPath);

    // Compare
    const matches = Buffer.compare(originalContent, decryptedContent) === 0;

    // Cleanup
    await fs.unlink(encryptedPath).catch(() => {});
    await fs.unlink(decryptedPath).catch(() => {});

    return matches;
  } catch (error) {
    logger.error('Encryption roundtrip test failed', {
      error: error.message,
      testFilePath,
    });

    // Cleanup on error
    await fs.unlink(encryptedPath).catch(() => {});
    await fs.unlink(decryptedPath).catch(() => {});

    return false;
  }
}

export default {
  encryptFile,
  decryptFile,
  generateEncryptionKey,
  deriveKeyFromPassword,
  isFileEncrypted,
  testEncryptionRoundtrip,
};
