import { createContext, useContext, useState, useEffect, useRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";

const AuthContext = createContext(undefined);

const PROFILE_CACHE_KEY = "eldercare-profile-cache";

async function readCachedProfile(userId) {
  try {
    const raw = await AsyncStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const cached = JSON.parse(raw);
    return cached && cached.id === userId ? cached : null;
  } catch (e) {
    return null;
  }
}

async function writeCachedProfile(profile) {
  try {
    await AsyncStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
  } catch (e) {
    // Cache is best-effort.
  }
}

async function clearCachedProfile() {
  try {
    await AsyncStorage.removeItem(PROFILE_CACHE_KEY);
  } catch (e) {
    // Cache is best-effort.
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const [loading, setLoading] = useState(true);
  const profileRef = useRef(null);

  function applyProfile(next) {
    profileRef.current = next;
    setProfile(next);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) {
        fetchProfile(data.session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        if (newSession) {
          fetchProfile(newSession.user.id);
        } else {
          applyProfile(null);
          setProfileError(false);
          clearCachedProfile();
          setLoading(false);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function fetchProfile(userId) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, role, family_id, is_emergency")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.log("Error fetching profile:", error.message);

      const alreadyLoaded = profileRef.current && profileRef.current.id === userId;
      if (!alreadyLoaded) {
        const cached = await readCachedProfile(userId);
        if (cached) {
          applyProfile(cached);
          setProfileError(false);
        } else {
          applyProfile(null);
          setProfileError(true);
        }
      }
    } else if (data) {
      applyProfile(data);
      setProfileError(false);
      writeCachedProfile(data);
    } else {
      applyProfile(null);
      setProfileError(false);
    }

    setLoading(false);
  }

  async function refreshProfile() {
    if (session) {
      await fetchProfile(session.user.id);
    }
  }

  async function retryProfile() {
    if (session) {
      setLoading(true);
      await fetchProfile(session.user.id);
    }
  }

  const value = {
    session,
    profile,
    role: profile ? profile.role : null,
    familyId: profile ? profile.family_id : null,
    loading,
    profileError,
    refreshProfile,
    retryProfile,
    signOut: () => supabase.auth.signOut(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}