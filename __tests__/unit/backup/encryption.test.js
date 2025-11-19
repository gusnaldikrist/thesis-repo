import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  encryptFile,
  decryptFile,
  generateEncryptionKey,
  deriveKeyFromPassword
} from '../../../src/services/backup/encryption.js';
import { createTempDir, createTempFile, cleanupDir, fileExists } from '../../helpers/testHelpers.js';

describe('Encryption Service', () => {
  let tempDir;

  beforeEach(async () => {
    tempDir = await createTempDir('encryption-test-');
  });

  afterEach(async () => {
    await cleanupDir(tempDir);
  });

  describe('encryptFile', () => {
    it('should encrypt a file successfully', async () => {
      const testContent = 'This is secret content';
      const inputFile = await createTempFile(tempDir, 'test.txt', testContent);
      const outputFile = path.join(tempDir, 'test.txt.enc');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, outputFile, key);

      expect(await fileExists(outputFile)).toBe(true);

      // Encrypted file should be different from original
      const encryptedContent = await fs.readFile(outputFile);
      expect(encryptedContent.toString()).not.toBe(testContent);
    });

    it('should include IV in the encrypted file', async () => {
      const inputFile = await createTempFile(tempDir, 'test.txt', 'content');
      const outputFile = path.join(tempDir, 'test.txt.enc');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, outputFile, key);

      const encryptedData = await fs.readFile(outputFile);
      // First 16 bytes should be the IV
      expect(encryptedData.length).toBeGreaterThan(16);
    });

    it('should throw error for non-existent input file', async () => {
      const inputFile = path.join(tempDir, 'nonexistent.txt');
      const outputFile = path.join(tempDir, 'output.enc');
      const key = crypto.randomBytes(32);

      await expect(encryptFile(inputFile, outputFile, key)).rejects.toThrow();
    });

    it('should auto-handle invalid key length with PBKDF2', async () => {
      const inputFile = await createTempFile(tempDir, 'test.txt', 'content');
      const outputFile = path.join(tempDir, 'test.txt.enc');
      const invalidKey = crypto.randomBytes(16); // Not 32 bytes, will be derived

      // Implementation auto-handles by deriving a proper key
      await expect(encryptFile(inputFile, outputFile, invalidKey)).resolves.not.toThrow();
      expect(await fileExists(outputFile)).toBe(true);
    });

    it('should handle large files', async () => {
      // Create a 1MB file
      const largeContent = Buffer.alloc(1024 * 1024, 'a');
      const inputFile = path.join(tempDir, 'large.txt');
      await fs.writeFile(inputFile, largeContent);

      const outputFile = path.join(tempDir, 'large.txt.enc');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, outputFile, key);

      expect(await fileExists(outputFile)).toBe(true);
      const stats = await fs.stat(outputFile);
      expect(stats.size).toBeGreaterThan(0);
    }, 15000);
  });

  describe('decryptFile', () => {
    it('should decrypt a file successfully', async () => {
      const originalContent = 'Secret message';
      const inputFile = await createTempFile(tempDir, 'original.txt', originalContent);
      const encryptedFile = path.join(tempDir, 'encrypted.enc');
      const decryptedFile = path.join(tempDir, 'decrypted.txt');
      const key = crypto.randomBytes(32);

      // Encrypt then decrypt
      await encryptFile(inputFile, encryptedFile, key);
      await decryptFile(encryptedFile, decryptedFile, key);

      const decryptedContent = await fs.readFile(decryptedFile, 'utf-8');
      expect(decryptedContent).toBe(originalContent);
    });

    it('should fail with wrong decryption key', async () => {
      const inputFile = await createTempFile(tempDir, 'test.txt', 'content');
      const encryptedFile = path.join(tempDir, 'encrypted.enc');
      const decryptedFile = path.join(tempDir, 'decrypted.txt');
      const key1 = crypto.randomBytes(32);
      const key2 = crypto.randomBytes(32);

      await encryptFile(inputFile, encryptedFile, key1);

      // Try to decrypt with different key
      await expect(decryptFile(encryptedFile, decryptedFile, key2)).rejects.toThrow();
    });

    it('should handle large files', async () => {
      const largeContent = Buffer.alloc(1024 * 1024, 'b');
      const inputFile = path.join(tempDir, 'large.txt');
      await fs.writeFile(inputFile, largeContent);

      const encryptedFile = path.join(tempDir, 'large.enc');
      const decryptedFile = path.join(tempDir, 'large-decrypted.txt');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, encryptedFile, key);
      await decryptFile(encryptedFile, decryptedFile, key);

      const decryptedContent = await fs.readFile(decryptedFile);
      expect(decryptedContent.length).toBe(largeContent.length);
    }, 15000);

    it('should throw error for corrupted encrypted file', async () => {
      const corruptedFile = await createTempFile(tempDir, 'corrupted.enc', 'not encrypted data');
      const decryptedFile = path.join(tempDir, 'decrypted.txt');
      const key = crypto.randomBytes(32);

      await expect(decryptFile(corruptedFile, decryptedFile, key)).rejects.toThrow();
    });
  });

  describe('generateEncryptionKey', () => {
    it('should generate a 32-byte key', () => {
      const key = generateEncryptionKey();
      expect(key).toBeInstanceOf(Buffer);
      expect(key.length).toBe(32);
    });

    it('should generate unique keys', () => {
      const key1 = generateEncryptionKey();
      const key2 = generateEncryptionKey();
      expect(key1.equals(key2)).toBe(false);
    });

    it('should generate keys that can be used for encryption', async () => {
      const key = generateEncryptionKey();
      const inputFile = await createTempFile(tempDir, 'test.txt', 'content');
      const outputFile = path.join(tempDir, 'test.enc');

      await expect(encryptFile(inputFile, outputFile, key)).resolves.not.toThrow();
    });
  });

  describe('deriveKeyFromPassword', () => {
    it('should derive a 32-byte key from password', async () => {
      const password = 'mySecurePassword123';
      const key = await deriveKeyFromPassword(password);

      expect(key).toBeInstanceOf(Buffer);
      expect(key.length).toBe(32);
    });

    it('should derive same key for same password and salt', async () => {
      const password = 'testPassword';
      const salt = crypto.randomBytes(16);

      const key1 = await deriveKeyFromPassword(password, salt);
      const key2 = await deriveKeyFromPassword(password, salt);

      expect(key1.equals(key2)).toBe(true);
    });

    it('should derive different keys for different passwords', async () => {
      const salt = crypto.randomBytes(16);

      const key1 = await deriveKeyFromPassword('password1', salt);
      const key2 = await deriveKeyFromPassword('password2', salt);

      expect(key1.equals(key2)).toBe(false);
    });

    it('should derive different keys for different salts', async () => {
      const password = 'samePassword';

      const salt1 = crypto.randomBytes(16);
      const salt2 = crypto.randomBytes(16);

      const key1 = await deriveKeyFromPassword(password, salt1);
      const key2 = await deriveKeyFromPassword(password, salt2);

      // With different salts, keys should be different
      expect(key1.equals(key2)).toBe(false);
    });

    it('should use strong key derivation (PBKDF2 with 100k iterations)', async () => {
      const password = 'password';
      const salt = crypto.randomBytes(16);

      const startTime = Date.now();
      await deriveKeyFromPassword(password, salt);
      const duration = Date.now() - startTime;

      // PBKDF2 with 100k iterations should take at least 10ms
      expect(duration).toBeGreaterThan(10);
    });
  });

  describe('Encryption/Decryption Round-Trip', () => {
    it('should maintain data integrity through encrypt-decrypt cycle', async () => {
      const testData = 'The quick brown fox jumps over the lazy dog. 🦊🐕';
      const inputFile = await createTempFile(tempDir, 'input.txt', testData);
      const encryptedFile = path.join(tempDir, 'encrypted.enc');
      const decryptedFile = path.join(tempDir, 'decrypted.txt');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, encryptedFile, key);
      await decryptFile(encryptedFile, decryptedFile, key);

      const result = await fs.readFile(decryptedFile, 'utf-8');
      expect(result).toBe(testData);
    });

    it('should handle binary data', async () => {
      const binaryData = Buffer.from([0x00, 0x01, 0x02, 0x03, 0xFF, 0xFE, 0xFD]);
      const inputFile = path.join(tempDir, 'binary.dat');
      await fs.writeFile(inputFile, binaryData);

      const encryptedFile = path.join(tempDir, 'binary.enc');
      const decryptedFile = path.join(tempDir, 'binary-decrypted.dat');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, encryptedFile, key);
      await decryptFile(encryptedFile, decryptedFile, key);

      const result = await fs.readFile(decryptedFile);
      expect(result.equals(binaryData)).toBe(true);
    });

    it('should handle empty files', async () => {
      const inputFile = await createTempFile(tempDir, 'empty.txt', '');
      const encryptedFile = path.join(tempDir, 'empty.enc');
      const decryptedFile = path.join(tempDir, 'empty-decrypted.txt');
      const key = crypto.randomBytes(32);

      await encryptFile(inputFile, encryptedFile, key);
      await decryptFile(encryptedFile, decryptedFile, key);

      const result = await fs.readFile(decryptedFile, 'utf-8');
      expect(result).toBe('');
    });
  });
});
