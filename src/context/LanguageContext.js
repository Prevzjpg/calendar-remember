import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { translations, LANGUAGES } from '../utils/translations';

const LANGUAGE_STORAGE_KEY = '@calendar_remember_language';

const LanguageContext = createContext(null);

/**
 * Language Provider - manages language selection across the app
 */
export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(null); // null = not yet loaded
  const [isLoading, setIsLoading] = useState(true);

  // Load saved language on startup
  useEffect(() => {
    async function loadLanguage() {
      try {
        const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'fr')) {
          setLanguageState(savedLanguage);
        }
        // If no saved language, keep it null to show language selection
      } catch (error) {
        console.error('Error loading language:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadLanguage();
  }, []);

  // Set and save language
  const setLanguage = useCallback(async (lang) => {
    try {
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      setLanguageState(lang);
    } catch (error) {
      console.error('Error saving language:', error);
    }
  }, []);

  // Get translation for a key
  const t = useCallback((key) => {
    const lang = language || 'en'; // Default to English if not set
    return translations[lang]?.[key] || translations.en[key] || key;
  }, [language]);

  // Get speech recognition language code
  const getSpeechLang = useCallback(() => {
    const lang = language || 'en';
    return LANGUAGES[lang]?.code || 'en-US';
  }, [language]);

  const value = {
    language,
    setLanguage,
    t,
    getSpeechLang,
    isLoading,
    isLanguageSelected: language !== null,
    languages: LANGUAGES,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

/**
 * Hook to use language context
 */
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
