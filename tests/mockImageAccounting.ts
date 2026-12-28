import type { TestContext } from 'node:test';
import { imageStorage } from '../server/services/imageStorage';

// Image processing tests exercise S3 commands without requiring a database.
// The real ledger is covered separately by image-storage.test.ts.
export function mockImageAccounting(t: TestContext) {
  t.mock.method(imageStorage, 'usage', async () => ({
    usedBytes: 0, limitBytes: 5_000_000_000, remainingBytes: 5_000_000_000, objectCount: 0,
  }));
  t.mock.method(imageStorage, 'mutate', async (...args: Parameters<typeof imageStorage.mutate>) => args[4]());
}
