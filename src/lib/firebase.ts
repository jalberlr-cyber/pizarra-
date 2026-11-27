import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  type User as FirebaseUser
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase client app (reuse if already initialized)
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

// Google Auth Provider with Non-Restricted Drive Scope
export const googleAuthProvider = new GoogleAuthProvider();

// IMPORTANT: We use ONLY drive.file which is a non-sensitive/non-restricted scope.
// Requesting restricted scopes (like spreadsheets or documents) in unverified Google Cloud projects
// causes Google Error 403: access_denied ("no ha completado el proceso de verificación de Google").
// drive.file grants full capability to create folders and save files/spreadsheets in personal Google Drive
// without triggering Google OAuth verification blocks for any Google account.
export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file'
];

// Add non-restricted drive.file scope to the provider
WORKSPACE_SCOPES.forEach((scope) => {
  googleAuthProvider.addScope(scope);
});

// Prompt consent for access token
googleAuthProvider.setCustomParameters({
  prompt: 'consent',
  access_type: 'online',
});

// In-memory token caching (MANDATORY: Never store in localStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export const initAuth = (
  onAuthSuccess?: (user: FirebaseUser, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: FirebaseUser | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // User logged in but token not yet in memory
        if (onAuthSuccess) onAuthSuccess(user, null);
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: FirebaseUser; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleAuthProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      console.warn('Google sign-in succeeded without direct accessToken credential, using auth instance');
    }

    cachedAccessToken = credential?.accessToken || null;
    return { user: result.user, accessToken: cachedAccessToken || '' };
  } catch (error: any) {
    const code = String(error?.code || '');
    const msg = String(error?.message || '');
    if (code === 'auth/popup-closed-by-user' || msg.includes('access_denied')) {
      throw new Error(
        'Google restringió la ventana emergente OAuth (Error 403 / modo pruebas de Firebase). No te preocupes: puedes usar Google Drive pegando el enlace directo de tu archivo/carpeta o descargando el paquete de respaldo sin necesidad de iniciar sesión OAuth.'
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'El navegador bloqueó la ventana emergente de Google. Usa el enlace directo a tu Google Drive o la descarga de respaldo local que no requieren ventanas emergentes.'
      );
    }
    console.warn('Google sign-in note:', error);
    throw new Error(
      'No fue posible autorizar OAuth directo de Google. Usa la opción de enlace directo de Google Drive o el respaldo descargable sin bloqueo.'
    );
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const googleSignOut = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};
