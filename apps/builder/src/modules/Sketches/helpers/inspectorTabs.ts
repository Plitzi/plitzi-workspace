/** What the inspector shows of a page or a layer or object: its properties, what reads wrong on it, its comments. */
export type InspectorTab = 'properties' | 'issues' | 'comments';

export const INSPECTOR_TABS: readonly { id: InspectorTab; label: string; icon: string }[] = [
  { id: 'properties', label: 'Properties', icon: 'fa-solid fa-sliders' },
  { id: 'issues', label: 'Issues', icon: 'fa-solid fa-triangle-exclamation' },
  { id: 'comments', label: 'Comments', icon: 'fa-regular fa-comment' }
];
