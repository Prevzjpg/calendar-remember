import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let profileUnsub = null;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Clean up previous profile listener
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      if (firebaseUser) {
        setUser(firebaseUser);

        try {
          // Fetch or create user profile
          const userRef = doc(db, 'users', firebaseUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            const profileData = userSnap.data();
            // Auto-complete profile for existing accounts that already have a name
            if (!profileData.profileComplete && profileData.displayName) {
              await updateDoc(userRef, { profileComplete: true });
              setUserProfile({ ...profileData, profileComplete: true });
            } else {
              setUserProfile(profileData);
            }
          } else {
            // Create new user profile
            const newProfile = {
              email: firebaseUser.email,
              displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0],
              photoURL: firebaseUser.photoURL,
              profileComplete: false,
              createdAt: serverTimestamp(),
            };
            await setDoc(userRef, newProfile);
            setUserProfile(newProfile);
          }

          // Listen to profile changes in real-time
          profileUnsub = onSnapshot(
            userRef,
            (snap) => { if (snap.exists()) setUserProfile(snap.data()); },
            (err) => console.error('Profile snapshot error:', err)
          );
        } catch (err) {
          console.error('Error loading user profile:', err);
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }

      setLoading(false);
    });

    return () => {
      unsubscribe();
      if (profileUnsub) profileUnsub();
    };
  }, []);

  const updateProfile = useCallback(async (updates) => {
    if (!user) return;
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    // Profile will auto-update via onSnapshot listener
  }, [user]);

  const profileComplete = userProfile?.profileComplete === true;

  const value = {
    user,
    userProfile,
    loading,
    isAuthenticated: !!user,
    profileComplete,
    updateProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
