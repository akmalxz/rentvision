import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ThemeContext } from './ThemeContext';

const STORAGE_KEY = 'rentvision-theme';

export default function ThemeProvider({ children }) {
  const [resolvedTheme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  const changeTheme = useCallback((nextTheme) => {
    setTheme(nextTheme);
    try {
      localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {
      // The selected theme still applies when browser storage is unavailable.
    }
  }, []);

  const value = useMemo(() => ({ resolvedTheme, changeTheme }), [resolvedTheme, changeTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
