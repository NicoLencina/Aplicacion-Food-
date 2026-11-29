// Lista de favoritos de la cuenta abierta, compartida por la lista y el corazón.
import { useCallback, useEffect, useState } from "react";

import type { ProductoFavorito } from "@/services/favoritos";
import { alternarFavorito, watch } from "@/services/favoritos";
import { mensajeErrorAmigable } from "@/utils/errores";

export function useFavoritos(uid: string | null) {
  const [items, setItems] = useState<ProductoFavorito[]>([]);
  // Arranca cargando: el primer aviso del servidor es el que trae la lista.
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Sin cuenta abierta no hay nada que leer ni que guardar.
    if (!uid) {
      setItems([]);
      setCargando(false);
      setError(null);
      return;
    }

    setCargando(true);
    setError(null);

    const cortar = watch(
      uid,
      (lista) => {
        setItems(lista);
        setCargando(false);
      },
      (e) => {
        setError(mensajeErrorAmigable(e));
        setCargando(false);
      }
    );

    return cortar;
  }, [uid]);

  const esFavorito = useCallback(
    (codigoBarras: string) => items.some((favorito) => favorito.id === codigoBarras),
    [items]
  );

  const alternar = useCallback(
    async (producto: ProductoFavorito) => {
      if (!uid) return false;

      try {
        return await alternarFavorito(uid, producto);
      } catch (e) {
        setError(mensajeErrorAmigable(e));
        return false;
      }
    },
    [uid]
  );

  return { items, cargando, error, esFavorito, alternar };
}
