/** Only the authenticated server's coded conflict opens a destructive confirmation. */
export function unsaveCollectionCount(error: unknown): number | null {
  if (!error || typeof error !== 'object' || !('response' in error)) return null;
  const response = error.response;
  if (!response || typeof response !== 'object' || !('data' in response)) return null;
  const data = response.data;
  if (
    !data ||
    typeof data !== 'object' ||
    !('code' in data) ||
    data.code !== 'COLLECTION_CONFIRMATION_REQUIRED' ||
    !('collectionCount' in data)
  )
    return null;
  return typeof data.collectionCount === 'number' &&
    Number.isSafeInteger(data.collectionCount) &&
    data.collectionCount > 0
    ? data.collectionCount
    : null;
}
