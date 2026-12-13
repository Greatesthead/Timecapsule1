export const PIN_ICONS = ['📍', '⭐', '❤️', '📅', '💡'];

export type Pin = { icon: string; label: string };
export type NotebookPage = { text: string; pins: Pin[] };
export type Notebook = { title: string; pages: NotebookPage[] };
export type EmailDraft = { to: string; subject: string; body: string };
