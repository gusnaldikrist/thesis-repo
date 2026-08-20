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
 * @returns {Buffer} 32-byte encryption key
 */
export function generateEncryptionKey() {
  return crypto.randomBytes(KEY_LENGTH);
}

/**
 * Derive key from password using PBKDF2
 * @param {string} password - User password
 * @param {Buffer|string} salt - Salt (optional, uses default if not provided)
 * @returns {Promise<Buffer>} 32-byte derived key
 */
export async function deriveKeyFromPassword(password, salt = PBKDF2_SALT) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, KEY_LENGTH, 'sha256', (error, derivedKey) => {
      if (error) {
        reject(error);
      } else {
        resolve(derivedKey);
      }
    });
  });
}

export default {
  encryptFile,
  decryptFile,
  generateEncryptionKey,
  deriveKeyFromPassword,
};
