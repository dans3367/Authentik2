import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'wouter';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setUserTheme: (userTheme: Theme | undefined) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [savedTheme, setTheme] = useState<Theme>(() => {
    // Check localStorage first
    const storedTheme = localStorage.getItem('theme') as Theme | null;
    if (storedTheme) {
      return storedTheme;
    }
    
    // Check system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    
    return 'light';
  });

  // Sign in and create account are always light. The saved preference is left
  // alone, so it applies again everywhere else.
  const theme = location.replace(/\/$/, '') === '/auth' ? 'light' : savedTheme;

  // Layout effect, so the class is already on <html> when flushSync returns and
  // the view transition in toggleTheme captures the new theme.
  useLayoutEffect(() => {
    const root = document.documentElement;
    
    // Remove both classes first
    root.classList.remove('light', 'dark');
    
    // Add the current theme class
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('theme', savedTheme);
  }, [savedTheme]);

  const activeTransition = useRef<ViewTransition | null>(null);

  const toggleTheme = () => {
    const switchTheme = () =>
      setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));

    // Switch instantly where a crossfade is unsupported or unwanted
    if (
      !document.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      switchTheme();
      return;
    }

    // Crossfade the whole page (styles in index.css under .theme-switching)
    const root = document.documentElement;
    const transition = document.startViewTransition(() => {
      root.classList.add('theme-switching');
      flushSync(switchTheme);
    });
    activeTransition.current = transition;

    // Rejects when the fade is skipped, e.g. by a second click. The theme still changes.
    transition.ready.catch(() => {});
    transition.finished.finally(() => {
      if (activeTransition.current === transition) {
        activeTransition.current = null;
        root.classList.remove('theme-switching');
      }
    });
  };

  // Method to set theme from user preference (forces update from backend)
  const setUserTheme = (userTheme: Theme | undefined) => {
    if (userTheme && userTheme !== savedTheme) {
      console.log(`🎨 [ThemeContext] Setting user theme: ${userTheme} (current: ${savedTheme})`);
      setTheme(userTheme);
      // Also update localStorage to ensure consistency
      localStorage.setItem('theme', userTheme);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setUserTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}