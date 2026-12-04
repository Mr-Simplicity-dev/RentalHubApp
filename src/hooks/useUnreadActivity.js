import { useSyncExternalStore } from 'react';
import { getUnreadActivitySnapshot, subscribeUnreadActivity } from '../services/appBadgeService';

export default function useUnreadActivity() {
  return useSyncExternalStore(subscribeUnreadActivity, getUnreadActivitySnapshot, getUnreadActivitySnapshot);
}
