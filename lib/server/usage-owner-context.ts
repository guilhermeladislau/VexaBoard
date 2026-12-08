import { AsyncLocalStorage } from 'node:async_hooks';

const usageOwnerStorage = new AsyncLocalStorage<string>();

/** Run `fn` with `ownerId` bound as the default owner for usage records written inside it. */
export function withUsageOwner<T>(ownerId: string, fn: () => Promise<T>): Promise<T> {
  return usageOwnerStorage.run(ownerId, fn);
}

/** Current request or background owner bound via {@link withUsageOwner}, if any. */
export function currentUsageOwnerId(): string | undefined {
  return usageOwnerStorage.getStore();
}
