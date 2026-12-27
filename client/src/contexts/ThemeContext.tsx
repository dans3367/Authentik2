import React, { createContext, useContext, useEffect, useState } from 'react';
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

  useEffect(() => {
    const root = document.documentElement;
    
    // Remove both classes first
    root.classList.remove('light', 'dark');
    
    // Add the current theme class
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('theme', savedTheme);
  }, [savedTheme]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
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