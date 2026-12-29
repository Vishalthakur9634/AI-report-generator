const PREFIX = 'aarogya_unsaved:';

/**
 * Keeps typed work that is not saved yet, for one person in one center.
 * It survives a page reload and an expired login. The browser removes it when the tab is closed.
 */
export function openUnsaved(scope) {
  const getName = (key) => `${PREFIX}${scope}:${key}`;
  return {
    read(key) {
      try {
        return JSON.parse(sessionStorage.getItem(getName(key))) || {};
      } catch {
        return {};
      }
    },
    /** A value without any content removes the entry. */
    write(key, { notes, changes, ...rest } = {}) {
      try {
        if (!notes?.trim() && !changes) sessionStorage.removeItem(getName(key));
        else sessionStorage.setItem(getName(key), JSON.stringify({ notes, changes, ...rest }));
      } catch {
        // Storage is full or blocked: the text is still on the page
      }
    },
  };
}

const getEntries = () => Object.keys(sessionStorage).filter((key) => key.startsWith(PREFIX));
export const hasUnsaved = () => getEntries().length > 0;

/** Removes patient data from the browser. `userId` keeps the entries of the person who logs in again. */
export function clearUnsaved(userId) {
  for (const key of getEntries()) {
    if (!userId || !key.startsWith(`${PREFIX}${userId}:`)) sessionStorage.removeItem(key);
  }
}

/** The fields that differ from the saved report, or null. */
export function getChanges(saved, edited) {
  const changed = Object.entries(edited).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key]));
  return changed.length > 0 ? Object.fromEntries(changed) : null;
}
