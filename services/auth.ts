// Registro, ingreso y cierre de sesión con correo y contraseña.
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import type { User } from "firebase/auth";

import { auth, firebaseConfigurado } from "@/services/firebase";

export type UsuarioActual = {
  uid: string;
  correo: string;
  nombre: string;
};

const SIN_CONFIGURAR =
  "Falta la configuración de Firebase. Revisá las variables de entorno del proyecto.";

const CLAVE_MINIMA = 6;

export class ErrorDeAcceso extends Error {}

function traducirError(e: unknown): string {
  const codigo =
    e !== null && typeof e === "object" && "code" in e
      ? String((e as { code: unknown }).code)
      : "";

  switch (codigo) {
    case "auth/email-already-in-use":
      return "Ese correo ya tiene una cuenta. Probá ingresar.";
    case "auth/invalid-email":
      return "El correo no tiene un formato válido.";
    case "auth/weak-password":
      return `La contraseña necesita al menos ${CLAVE_MINIMA} caracteres.`;
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "El correo o la contraseña no coinciden.";
    case "auth/too-many-requests":
      return "Hubo demasiados intentos seguidos. Esperá un momento y volvé a probar.";
    case "auth/network-request-failed":
      return "No hay conexión. Revisá internet y volvé a intentar.";
    default:
      return "No se pudo completar el acceso. Volvé a intentar.";
  }
}

function revisarCorreo(correo: string, clave: string): string {
  const limpio = correo.trim().toLowerCase();
  if (!limpio.includes("@")) throw new ErrorDeAcceso("El correo no tiene un formato válido.");
  if (clave.length < CLAVE_MINIMA) {
    throw new ErrorDeAcceso(`La contraseña necesita al menos ${CLAVE_MINIMA} caracteres.`);
  }
  return limpio;
}

export function aUsuarioActual(usuario: User | null): UsuarioActual | null {
  if (!usuario) return null;

  return {
    uid: usuario.uid,
    correo: usuario.email ?? "",
    nombre: usuario.displayName ?? (usuario.email ?? "").split("@")[0],
  };
}

export async function registrar(
  correo: string,
  clave: string,
  nombre: string
): Promise<void> {
  if (!firebaseConfigurado) throw new ErrorDeAcceso(SIN_CONFIGURAR);
  const limpio = revisarCorreo(correo, clave);

  try {
    const credencial = await createUserWithEmailAndPassword(auth, limpio, clave);
    const elegido = nombre.trim();
    if (elegido) await updateProfile(credencial.user, { displayName: elegido });
  } catch (e) {
    throw new ErrorDeAcceso(traducirError(e));
  }
}

export async function ingresar(correo: string, clave: string): Promise<void> {
  if (!firebaseConfigurado) throw new ErrorDeAcceso(SIN_CONFIGURAR);
  const limpio = revisarCorreo(correo, clave);

  try {
    await signInWithEmailAndPassword(auth, limpio, clave);
  } catch (e) {
    throw new ErrorDeAcceso(traducirError(e));
  }
}

export async function cerrarSesion(): Promise<void> {
  if (!firebaseConfigurado) return;
  await signOut(auth);
}

// Avisa cada vez que cambia la cuenta abierta.
export function observarSesion(alCambiar: (usuario: UsuarioActual | null) => void) {
  if (!firebaseConfigurado) {
    alCambiar(null);
    return () => {};
  }

  return onAuthStateChanged(auth, (usuario) => alCambiar(aUsuarioActual(usuario)));
}
