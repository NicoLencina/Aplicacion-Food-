// Configuración de Firebase con las variables públicas de Expo.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import * as moduloAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const configuracion = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
};

// Sin estos tres datos la aplicación no puede hablar con el servicio.
export const firebaseConfigurado = Boolean(
  configuracion.apiKey && configuracion.projectId && configuracion.appId
);

const app = getApps().length > 0 ? getApp() : initializeApp(configuracion);

// La sesión se guarda en el dispositivo para que siga abierta al reiniciar.
// Algunas versiones no exponen el tipo de esta función, así que se comprueba antes.
const persistenciaEnDispositivo = (
  moduloAuth as unknown as {
    getReactNativePersistence?: (almacenamiento: unknown) => unknown;
  }
).getReactNativePersistence?.(AsyncStorage);

export const auth = persistenciaEnDispositivo
  ? moduloAuth.initializeAuth(app, {
      persistence: persistenciaEnDispositivo as never,
    })
  : moduloAuth.getAuth(app);

export const db = getFirestore(app);
