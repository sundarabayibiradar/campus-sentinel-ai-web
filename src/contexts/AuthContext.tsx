import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type { CampusUser, UserRole } from '../types/campus';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: CampusUser | null;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CampusUser | null>(null);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError('');

      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          const createdRaw = data.createdAt as { toDate?: () => Date } | string | undefined;
          setProfile({
            uid: String(data.uid ?? user.uid),
            name: String(data.name ?? user.displayName ?? 'Campus User'),
            email: String(data.email ?? user.email ?? ''),
            role: (data.role as UserRole) || 'student',
            department: String(data.department ?? 'General Campus'),
            createdAt:
              typeof createdRaw === 'string'
                ? createdRaw
                : createdRaw?.toDate?.().toISOString() ?? new Date().toISOString(),
          });
        } else {
          const isBootstrapAdmin =
            user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL;
          const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'student';
          const displayName = (user.displayName || user.email?.split('@')[0] || 'Campus User').slice(0, 100);
          const safeEmail = (user.email || '').slice(0, 160);

          await setDoc(userRef, {
            uid: user.uid,
            name: displayName,
            email: safeEmail,
            role: initialRole,
            department: isBootstrapAdmin ? 'Campus Infrastructure Office' : 'Student Body',
            createdAt: serverTimestamp(),
          });

          setProfile({
            uid: user.uid,
            name: displayName,
            email: safeEmail,
            role: initialRole,
            department: isBootstrapAdmin ? 'Campus Infrastructure Office' : 'Student Body',
            createdAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error('Failed to sync user profile:', err);
        try {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        } catch {
          setAuthError('Unable to load your Campus Sentinel profile. Please try again.');
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError('Google sign-in failed. Please allow popups and try again.');
    }
  };

  const logout = async () => {
    setAuthError('');
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ authReady, firebaseUser, profile, authError, signInWithGoogle, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
