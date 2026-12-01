import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import COLORS from '../constants/colors';

const DARK_MODE_KEY = '@casalai_dark_mode';

// Paleta oscura: se reutilizan los colores de marca (primary, success, etc.)
// y solo cambian las superficies, textos y bordes.
export const DARK_COLORS = {
  ...COLORS,
  // `white` se mantiene como blanco real (textos sobre botones de color).
  // Las superficies oscuras se logran con card/background/lightGray/borderLight.
  lightGray: '#2A2A2A',      // antes '#f8f9fa'
  gray: '#9AA0A6',
  darkGray: '#E8EAED',
  black: '#F1F3F4',
  background: '#121212',     // fondo principal (estándar Material dark)
  card: '#1E1E1E',
  border: '#3A3A3A',
  borderLight: '#2A2A2A',
  text: '#F1F3F4',
  textSecondary: '#9AA0A6',
  placeholder: '#5F6368',
  overlay: 'rgba(0, 0, 0, 0.7)',
  shadow: 'rgba(0, 0, 0, 0.4)',
};

const ThemeContext = createContext({
  isDark: false,
  colors: COLORS,
  toggleDarkMode: () => {},
  setDarkMode: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(DARK_MODE_KEY);
        if (saved !== null) {
          setIsDark(saved === 'true');
        } else {
          // Sin preferencia guardada: seguir el tema del sistema
          setIsDark(Appearance.getColorScheme() === 'dark');
        }
      } catch (e) {
        // silencioso: si falla, queda modo claro
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const persist = useCallback(async (value) => {
    try {
      await AsyncStorage.setItem(DARK_MODE_KEY, String(value));
    } catch (e) {
      // silencioso
    }
  }, []);

  const setDarkMode = useCallback((value) => {
    setIsDark(value);
    persist(value);
  }, [persist]);

  const toggleDarkMode = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      persist(next);
      return next;
    });
  }, [persist]);

  const value = useMemo(() => ({
    isDark,
    colors: isDark ? DARK_COLORS : COLORS,
    toggleDarkMode,
    setDarkMode,
    loaded,
  }), [isDark, toggleDarkMode, setDarkMode, loaded]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

export default ThemeContext;
