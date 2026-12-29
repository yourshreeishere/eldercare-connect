import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import core from "../locales/core";
import features from "../locales/features";
import daily from "../locales/daily";
import family from "../locales/family";

export const LANGUAGES = [
    { code: "en", nativeLabel: "English", locale: "en-IN" },
    { code: "hi", nativeLabel: "हिन्दी", locale: "hi-IN" },
    { code: "mr", nativeLabel: "मराठी", locale: "mr-IN" },
];

const STORAGE_KEY = "eldercare-language";

const packs = [core, features, daily, family];

function mergePacks(code) {
    return packs.reduce((all, pack) => ({ ...all, ...(pack[code] || {}) }), {});
}

const dictionaries = {
    en: mergePacks("en"),
    hi: mergePacks("hi"),
    mr: mergePacks("mr"),
};

const LanguageContext = createContext(undefined);

export function LanguageProvider({ children }) {
    const [language, setLanguageState] = useState("en");
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let active = true;

        AsyncStorage.getItem(STORAGE_KEY)
            .then((saved) => {
                if (active && saved && dictionaries[saved]) {
                    setLanguageState(saved);
                }
            })
            .catch(() => { })
            .finally(() => {
                if (active) {
                    setReady(true);
                }
            });

        return () => {
            active = false;
        };
    }, []);

    const setLanguage = useCallback((code) => {
        if (!dictionaries[code]) {
            return;
        }
        setLanguageState(code);
        AsyncStorage.setItem(STORAGE_KEY, code).catch(() => { });
    }, []);

    const value = useMemo(() => {
        const current = LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];

        function t(key, params) {
            let text = dictionaries[language][key];
            if (text === undefined) {
                text = dictionaries.en[key];
            }
            if (text === undefined) {
                return key;
            }
            if (params) {
                Object.keys(params).forEach((name) => {
                    text = text.split(`{${name}}`).join(String(params[name]));
                });
            }
            return text;
        }

        return { language, setLanguage, t, locale: current.locale };
    }, [language, setLanguage]);

    if (!ready) {
        return null;
    }

    return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error("useLanguage must be used within a LanguageProvider");
    }
    return context;
}