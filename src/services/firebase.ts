import { initializeApp, type FirebaseApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import firebaseAppletConfig from '../../firebase-applet-config.json';

function cleanEnv(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '');
}

const envApiKey = cleanEnv(import.meta.env.VITE_FIREBASE_API_KEY);

const isAiStudioPreviewHost =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('.run.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');

const HARDCODED_FALLBACK_CONFIG = {
  apiKey: 'AIzaSyC0dKmFEwhsIIiL9RuLV9zUb1F0tMhnRs',
  authDomain: 'ridge-command-center.firebaseapp.com',
  projectId: 'ridge-command-center',
  storageBucket: 'ridge-command-center.firebasestorage.app',
  messagingSenderId: '238205778796',
  appId: '1:238205778796:web:12a44c217669b1c4539149',
  measurementId: 'G-QE5N391H8F',
};

if (!envApiKey && !isAiStudioPreviewHost) {
  console.error('MISSING FIREBASE ENV VARS');
}

const firebaseConfig = envApiKey
  ? {
      apiKey: envApiKey,
      authDomain: cleanEnv(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
      projectId: cleanEnv(import.meta.env.VITE_FIREBASE_PROJECT_ID),
      storageBucket: cleanEnv(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
      messagingSenderId: cleanEnv(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
      appId: cleanEnv(import.meta.env.VITE_FIREBASE_APP_ID),
      measurementId: cleanEnv(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) || undefined,
    }
  : isAiStudioPreviewHost && firebaseAppletConfig?.apiKey
  ? {
      apiKey: firebaseAppletConfig.apiKey,
      authDomain: firebaseAppletConfig.authDomain,
      projectId: firebaseAppletConfig.projectId,
      storageBucket: firebaseAppletConfig.storageBucket,
      messagingSenderId: firebaseAppletConfig.messagingSenderId,
      appId: firebaseAppletConfig.appId,
      measurementId: firebaseAppletConfig.measurementId || undefined,
    }
  : HARDCODED_FALLBACK_CONFIG;

const firestoreDatabaseId = envApiKey
  ? cleanEnv(import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID)
  : isAiStudioPreviewHost
  ? firebaseAppletConfig.firestoreDatabaseId || ''
  : '';

console.log('Firebase Config Status: API Key present: ' + !!firebaseConfig.apiKey);

const app: FirebaseApp | null = firebaseConfig.apiKey
  ? initializeApp(firebaseConfig)
  : null;

export const db: Firestore = app
  ? firestoreDatabaseId
    ? getFirestore(app, firestoreDatabaseId)
    : getFirestore(app)
  : (null as unknown as Firestore);

export const auth: Auth = app
  ? getAuth(app)
  : (null as unknown as Auth);

export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
