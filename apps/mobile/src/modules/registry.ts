// Custom native screens (`native:<id>` and module ids from plan §13 N rows).
// 1.0.4: the WhatsApp inbox (`flxc-inbox`) is not here any more: the WhatsApp tab opens the site's Call Center
// screen (admin.php?page=flx-chat) in the webview, like the site (Ahmet's choice). modules/inbox is kept unused.
import { lazy, type ComponentType } from 'react';

const tasks = lazy(() => import('./tasks/TasksScreen'));
const review = lazy(() => import('./review/ReviewScreen'));
const post = lazy(() => import('./post/PostScreen'));
const media = lazy(() => import('./media/MediaScreen'));
const social = lazy(() => import('./social/SocialScreen'));
const studio = lazy(() => import('./studio/StudioScreen'));
const ai = lazy(() => import('./ai/AiScreen'));
const tv = lazy(() => import('./tv/TvScreen'));

export const NATIVE: Record<string, ComponentType<{ params: Record<string, string> }>> = {
  dashboard: lazy(() => import('./dashboard')),
  'flxg-tasks': tasks,
  'flxb-review': review,
  'core-post': post,
  'core-media': media,
  'flxsm-compose': social,
  studio,
  'flx-studio': studio,
  'flx-ai': ai,
  // Flux AI's site manifest names its chat screen `flxai-chat`; without this the menu fell back to the web page.
  'flxai-chat': ai,
  'tv-remote': tv,
  'flx-tv-remote': tv,
};
