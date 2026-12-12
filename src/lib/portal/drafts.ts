/** Client-side form drafts kept in localStorage. */

export const DRAFT_PREFIX = "portal:draft:";

/** Id of the form-footer slot the "draft saved" status is rendered into. */
export const DRAFT_STATUS_SLOT = "request-draft-status";

/** What createRequest accepts as a draft id to echo back in its redirect. */
export const DRAFT_ID_RE = /^[A-Za-z0-9-]{1,64}$/;

export type RequestDraft = {
  id: string;
  type: string;
  title: string;
  description: string;
  priority: string;
  savedAt: number;
};

// Storage can throw (private mode, quota, disabled cookies); a draft is a nicety, never an error.
export function readDraft(key: string): RequestDraft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<RequestDraft>;
    if (typeof d.id !== "string" || typeof d.savedAt !== "number") return null;
    return {
      id: d.id,
      type: String(d.type ?? ""),
      title: String(d.title ?? ""),
      description: String(d.description ?? ""),
      priority: String(d.priority ?? ""),
      savedAt: d.savedAt,
    };
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: RequestDraft): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function removeDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // nothing to do
  }
}

/** Removes every saved draft with this id: the one a successful submit came from. */
export function removeDraftById(id: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(DRAFT_PREFIX) && readDraft(key)?.id === id) localStorage.removeItem(key);
    }
  } catch {
    // nothing to do
  }
}

/** Removes every saved draft, so unsent text doesn't outlive the session on a shared computer. */
export function removeAllDrafts() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(DRAFT_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // nothing to do
  }
}
