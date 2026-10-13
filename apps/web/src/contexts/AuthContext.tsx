import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { api, ApiError } from '../api/client';
import { User, SYSTEM_ROLE_IDS } from '@ems/shared';

export interface UserProfile extends User {
  permissions: string[];
}

interface AuthContextType {
  firebaseUser: FirebaseUser | null;
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isApproved: boolean;
  isPending: boolean;
  isSuspended: boolean;
  isAdmin: boolean;
  isSupervisor: boolean;
  hasPermission: (permissionKey: string) => boolean;
  loginWithDiscord: () => void;
  signInWithToken: (customToken: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchUserProfile = useCallback(async () => {
    try {
      const profile = await api.get<UserProfile>('/auth/me');
      setUser(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      } else {
        console.error('Failed to fetch user profile:', err);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fUser) => {
      setFirebaseUser(fUser);
      if (fUser) {
        await fetchUserProfile();
      } else {
        setUser(null);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [fetchUserProfile]);

  const loginWithDiscord = () => {
    const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID || '1559511255138443304';
    const redirectUri = `${window.location.origin}/auth/callback`;
    const authUrl = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(
      redirectUri
    )}&response_type=token&scope=identify`;
    window.location.href = authUrl;
  };

  const signInWithToken = async (customToken: string) => {
    setIsLoading(true);
    try {
      const credential = await signInWithCustomToken(auth, customToken);
      setFirebaseUser(credential.user);
      await fetchUserProfile();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await api.post('/auth/logout').catch(() => {});
      await firebaseSignOut(auth);
      setUser(null);
      setFirebaseUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const hasPermission = (permissionKey: string): boolean => {
    if (!user) return false;
    if (user.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN)) return true;
    return user.permissions?.includes(permissionKey) || false;
  };

  const isApproved = user?.accountStatus === 'approved';
  const isPending = user?.accountStatus === 'pending';
  const isSuspended = user?.accountStatus === 'suspended';
  const isAdmin = user?.roleIds.includes(SYSTEM_ROLE_IDS.SUPER_ADMIN) ||
    user?.roleIds.includes(SYSTEM_ROLE_IDS.ADMIN) ||
    hasPermission('members.approve');
  const isSupervisor = isAdmin ||
    user?.roleIds.includes(SYSTEM_ROLE_IDS.EMS_SUPERVISOR) ||
    hasPermission('attendance.view_department');

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        isLoading,
        isAuthenticated: !!firebaseUser && !!user,
        isApproved,
        isPending,
        isSuspended,
        isAdmin,
        isSupervisor,
        hasPermission,
        loginWithDiscord,
        signInWithToken,
        logout,
        refreshUser: fetchUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
