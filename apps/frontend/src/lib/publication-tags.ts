import { api } from '@/lib/api';
import type { PublicationTag } from '../../../backend/src/common/tags/tag-format';

export {
  readTag,
  tagSearchKey,
  TAG_ERROR,
  TAG_LIMIT,
} from '../../../backend/src/common/tags/tag-format';
export type { PublicationTag };
export type TagScope = 'classifieds' | 'events';

export async function suggestTags(q: string, scope?: TagScope, signal?: AbortSignal) {
  const { data } = await api.get<PublicationTag[]>('/tags', { params: { q, scope }, signal });
  return Array.isArray(data) ? data : [];
}
