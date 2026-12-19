const cache = new Map<string, any>();

export function setPermissionCache(workspaceId: string, data: any) {
  cache.set(workspaceId, {
    data,
    ts: Date.now(),
  });
}

export function getPermissionCache(workspaceId: string) {
  return cache.get(workspaceId)?.data;
}

export function clearPermissionCache(workspaceId: string) {
  cache.delete(workspaceId);
}


