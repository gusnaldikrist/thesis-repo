# Testing Documentation

## Overview

This document describes the testing infrastructure for the backup & restore system.

## Test Structure

```
__tests__/
├── setup.js                    # Global test setup and configuration
├── helpers/
│   └── testHelpers.js         # Utility functions for tests
├── mocks/
│   └── prismaMock.js          # Mock Prisma client
├── unit/
│   ├── backup/
│   │   ├── encryption.test.js      # Encryption service tests
│   │   └── backupService.test.js   # Backup service tests
│   └── restore/
│       └── restoreService.test.js  # Restore service tests
└── integration/
    └── backupController.test.js    # Controller integration tests
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests with coverage
```bash
npm run test:coverage
```

### Run tests in watch mode
```bash
npm run test:watch
```

### Run specific test suites
```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Backup-related tests
npm run test:backup

# Restore-related tests
npm run test:restore
```

## Test Coverage Goals

The test suite aims for the following coverage thresholds:
- **Branches**: 70%
- **Functions**: 70%
- **Lines**: 70%
- **Statements**: 70%

## Unit Tests

### Encryption Service Tests (`encryption.test.js`)

Tests for file encryption and decryption functionality:
- ✅ File encryption with AES-256-CBC
- ✅ File decryption and integrity verification
- ✅ IV (Initialization Vector) handling
- ✅ Key generation (32-byte random keys)
- ✅ Password-based key derivation (PBKDF2)
- ✅ Large file handling (1MB+)
- ✅ Binary data support
- ✅ Error handling for invalid keys and corrupted files
- ✅ Round-trip encryption/decryption integrity

**Total Tests**: 18 test cases

### Backup Service Tests (`backupService.test.js`)

Tests for backup creation and management:
- ✅ Full backup creation (database + files)
- ✅ Database-only backup
- ✅ Files-only backup
- ✅ Backup encryption
- ✅ Backup validation
- ✅ Cleanup of old backups
- ✅ Retention policy enforcement
- ✅ Error handling and status updates
- ✅ Metadata file creation
- ✅ Database size calculation

**Total Tests**: 12 test cases

### Restore Service Tests (`restoreService.test.js`)

Tests for restore operations:
- ✅ Full restore (database + files)
- ✅ Database-only restore
- ✅ Files-only restore
- ✅ Encrypted backup restore
- ✅ Restore point creation
- ✅ Rollback functionality
- ✅ Database integrity verification
- ✅ File conflict resolution
- ✅ Error handling and status updates

**Total Tests**: 10 test cases

## Integration Tests

### Backup Controller Tests (`backupController.test.js`)

Tests for backup HTTP endpoints:
- ✅ List backups with pagination
- ✅ Filter backups by status
- ✅ Filter backups by type
- ✅ Create full backup
- ✅ Create database-only backup
- ✅ Show backup details
- ✅ Delete backup
- ✅ Validate backup
- ✅ Get backup statistics
- ✅ Cleanup old backups
- ✅ Authentication/authorization checks
- ✅ SUPER_ADMIN role enforcement
- ✅ Error handling

**Total Tests**: 15 test cases

## Test Helpers

### `testHelpers.js`

Utility functions for testing:
- `createTempDir()` - Creates temporary test directories
- `cleanupDir()` - Removes directories after tests
- `createTempFile()` - Creates temporary test files
- `createMockBackup()` - Generates mock backup objects
- `createMockRestore()` - Generates mock restore objects
- `createMockUser()` - Generates mock user objects
- `createMockRequest()` - Creates Express request mocks
- `createMockResponse()` - Creates Express response mocks
- `calculateChecksum()` - Calculates SHA-256 checksums
- `fileExists()` - Checks if files exist
- `getFileSize()` - Gets file sizes

### `prismaMock.js`

Mock Prisma client for database operations:
- Mocks all Prisma models (`backupHistory`, `restoreHistory`, `user`)
- Supports CRUD operations
- Transaction support
- Raw query support

## Mocking Strategy

### Database Mocking
- Prisma client is fully mocked using Jest
- No real database connections during unit tests
- Integration tests can use test database if needed

### File System Operations
- Real file operations in temporary directories
- Automatic cleanup after each test
- Uses `/tmp` directory for test files

### External Dependencies
- pg_dump/pg_restore are mocked in unit tests
- Encryption uses real crypto operations
- File compression uses real archiver library

## Test Environment

Environment variables set for testing (in `setup.js`):
```javascript
NODE_ENV=test
DATABASE_URL=postgresql://test:test@localhost:5432/test_db
BACKUP_DIR=./test-backups
BACKUP_ENCRYPTION_KEY=<test-key>
BACKUP_ENABLED=true
```

## Best Practices

1. **Test Isolation**: Each test is independent and doesn't rely on others
2. **Cleanup**: All temporary files and directories are cleaned up
3. **Mocking**: External dependencies are mocked to ensure fast, reliable tests
4. **Coverage**: Aim for high test coverage on critical paths
5. **Descriptive Names**: Test names clearly describe what is being tested
6. **Arrange-Act-Assert**: Tests follow AAA pattern

## Adding New Tests

When adding new tests:

1. Place unit tests in `__tests__/unit/<service>/`
2. Place integration tests in `__tests__/integration/`
3. Use test helpers for common operations
4. Mock external dependencies
5. Clean up resources in `afterEach()` hooks
6. Run tests before committing: `npm test`

## Continuous Integration

Tests should be run:
- Before every commit
- On pull request creation
- Before deployment to production

## Troubleshooting

### Tests are slow
- Check for missing mocks
- Ensure cleanup is happening in `afterEach()`
- Use `--maxWorkers=50%` flag for parallel execution

### Tests are flaky
- Check for shared state between tests
- Ensure proper cleanup
- Use unique temporary directories per test

### Coverage is low
- Add tests for uncovered branches
- Test error paths and edge cases
- Use `npm run test:coverage` to see coverage report

## Future Improvements

- [ ] Add E2E tests with real database
- [ ] Add performance benchmarks
- [ ] Add load testing for concurrent operations
- [ ] Add tests for scheduled backups
- [ ] Add tests for email notifications
- [ ] Increase coverage to 90%+

## Contributing

When contributing tests:
1. Follow existing test structure
2. Use descriptive test names
3. Add comments for complex test logic
4. Update this README if adding new test categories
5. Ensure all tests pass before submitting PR

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Supertest Documentation](https://github.com/ladjs/supertest)
- [Testing Best Practices](https://testingjavascript.com/)
