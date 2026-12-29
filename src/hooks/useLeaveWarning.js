import { useEffect } from 'react';

/** Lets the browser ask before the tab is closed, while there is work that is not saved. */
export function useLeaveWarning(isActive) {
  useEffect(() => {
    if (!isActive) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isActive]);
}
