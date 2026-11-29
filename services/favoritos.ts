// Favoritos de cada cuenta, guardados en Firestore.
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
} from "firebase/firestore";
import type { DocumentSnapshot } from "firebase/firestore";

import { db } from "@/services/firebase";

export type ProductoFavorito = {
  id: string;
  nombre: string;
  marca: string;
  nutriScore: string;
  imagenUrl?: string;
};

const COLECCION = "favoritos";
const USUARIOS = "users";

// Cada cuenta tiene su propia lista: users/{uid}/favoritos/{codigoBarras}
function listaDe(uid: string) {
  return collection(db, USUARIOS, uid, COLECCION);
}

function favoritoDe(uid: string, codigoBarras: string) {
  return doc(db, USUARIOS, uid, COLECCION, codigoBarras);
}

// Un documento incompleto se descarta en vez de romper la lista.
function aFavorito(documento: DocumentSnapshot): ProductoFavorito | null {
  const datos = documento.data();
  if (!datos || typeof datos.nombre !== "string") return null;

  return {
    id: documento.id,
    nombre: datos.nombre,
    marca: typeof datos.marca === "string" ? datos.marca : "",
    nutriScore: typeof datos.nutriScore === "string" ? datos.nutriScore : "?",
    imagenUrl: typeof datos.imagenUrl === "string" && datos.imagenUrl ? datos.imagenUrl : undefined,
  };
}

// Avisa con la lista completa cada vez que cambia en el servidor.
// Devuelve la función para cortar la escucha.
export function watch(
  uid: string,
  alCambiar: (lista: ProductoFavorito[]) => void,
  alFallar?: (error: unknown) => void
): () => void {
  return onSnapshot(
    listaDe(uid),
    (instantanea) => {
      const lista: ProductoFavorito[] = [];
      for (const documento of instantanea.docs) {
        const favorito = aFavorito(documento);
        if (favorito) lista.push(favorito);
      }
      alCambiar(lista);
    },
    (error) => alFallar?.(error)
  );
}

export async function agregarFavorito(
  uid: string,
  producto: ProductoFavorito
): Promise<void> {
  if (!uid) return;

  await setDoc(favoritoDe(uid, producto.id), {
    nombre: producto.nombre,
    marca: producto.marca,
    nutriScore: producto.nutriScore,
    ...(producto.imagenUrl ? { imagenUrl: producto.imagenUrl } : {}),
  });
}

export async function eliminarFavorito(uid: string, codigoBarras: string): Promise<void> {
  if (!uid) return;
  await deleteDoc(favoritoDe(uid, codigoBarras));
}

export async function esFavorito(
  uid: string,
  codigoBarras: string
): Promise<{ existe: boolean }> {
  if (!uid) return { existe: false };
  const documento = await getDoc(favoritoDe(uid, codigoBarras));
  return { existe: documento.exists() };
}

// Devuelve el estado resultante para actualizar el corazón.
export async function alternarFavorito(
  uid: string,
  producto: ProductoFavorito
): Promise<boolean> {
  const actual = await esFavorito(uid, producto.id);

  if (actual.existe) {
    await eliminarFavorito(uid, producto.id);
    return false;
  }

  await agregarFavorito(uid, producto);
  return true;
}
