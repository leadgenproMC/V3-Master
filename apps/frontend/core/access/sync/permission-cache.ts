type CachedPermissions = {
  workspaceId: string;
  features: string[];
  plan: string;
  timestamp: number;
};

const cache = new Map<string, CachedPermissions>();

const TTL = 1000 * 60 * 5; // 5 min

export function getCachedPermissions(workspaceId: string) {
  const entry = cache.get(workspaceId);

  if (!entry) return null;

  const expired = Date.now() - entry.timestamp > TTL;

  if (expired) {
    cache.delete(workspaceId);
    return null;
  }

  return entry;
}

export function setCachedPermissions(data: CachedPermissions) {
  cache.set(data.workspaceId, {
    ...data,
    timestamp: Date.now(),
  });
}

export function invalidateWorkspacePermissions(workspaceId: string) {
  cache.delete(workspaceId);
}


