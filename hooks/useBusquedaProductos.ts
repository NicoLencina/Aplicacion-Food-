import { useCallback, useEffect, useRef, useState } from "react";

import { aProductoTarjeta } from "@/components/TarjetaProducto";
import type { ProductoParaTarjeta } from "@/components/TarjetaProducto";
import { buscarProductos } from "@/services/openFoodFacts";
import { mensajeErrorAmigable } from "@/utils/errores";
import {
  armarParametrosBusqueda,
  buscarMatchLocal,
  unirSinDuplicados,
} from "@/utils/filtros";
import type { MatchFiltro } from "@/utils/filtros";

const POR_PAGINA = 10;
const ESPERA_DEBOUNCE_MS = 400;

// El texto se resuelve contra las opciones locales antes de consultar la API.
export function useBusquedaProductos(texto: string, porPagina = POR_PAGINA) {
  const [items, setItems] = useState<ProductoParaTarjeta[]>([]);
  const [match, setMatch] = useState<MatchFiltro | null>(null);
  const [cargando, setCargando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMas, setErrorMas] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const siguientePagina = useRef<number | null>(null);

  // Solo se aceptan respuestas de la búsqueda vigente.
  const cargaRef = useRef(0);

  useEffect(() => {
    const buscado = texto.trim();
    const cargaId = cargaRef.current + 1;
    cargaRef.current = cargaId;

    siguientePagina.current = null;
    setItems([]);
    setError(null);
    setErrorMas(null);
    setHayMas(false);
    setCargandoMas(false);

    if (!buscado) {
      setMatch(null);
      setCargando(false);
      return;
    }

    const encontrado = buscarMatchLocal(buscado);
    setMatch(encontrado);

    if (!encontrado) {
      setCargando(false);
      return;
    }

    setCargando(true);

    // La pausa evita consultar por cada tecla.
    const temporizador = setTimeout(() => {
      buscarProductos(armarParametrosBusqueda(encontrado, 1, porPagina))
        .then((res) => {
          if (cargaRef.current !== cargaId) return;
          setItems(unirSinDuplicados([], res.productos.map(aProductoTarjeta)));
          siguientePagina.current = res.hayMas ? 2 : null;
          setHayMas(res.hayMas);
        })
        .catch((e: unknown) => {
          if (cargaRef.current !== cargaId) return;
          setError(mensajeErrorAmigable(e));
        })
        .finally(() => {
          if (cargaRef.current === cargaId) setCargando(false);
        });
    }, ESPERA_DEBOUNCE_MS);

    return () => {
      clearTimeout(temporizador);
      if (cargaRef.current === cargaId) {
        cargaRef.current = cargaId + 1;
        siguientePagina.current = null;
      }
    };
  }, [texto, porPagina]);

  const cargarMas = useCallback(async () => {
    const pagina = siguientePagina.current;
    if (!match || cargando || pagina === null) return;

    const cargaId = cargaRef.current;
    // Reservar la página antes de que otro evento de la lista pueda pedirla.
    siguientePagina.current = null;
    setCargandoMas(true);
    setErrorMas(null);

    try {
      const res = await buscarProductos(armarParametrosBusqueda(match, pagina, porPagina));
      if (cargaRef.current !== cargaId) return;
      setItems((previos) =>
        unirSinDuplicados(previos, res.productos.map(aProductoTarjeta))
      );
      siguientePagina.current = res.hayMas ? pagina + 1 : null;
      setHayMas(res.hayMas);
    } catch (e: unknown) {
      if (cargaRef.current !== cargaId) return;
      siguientePagina.current = pagina;
      setErrorMas(mensajeErrorAmigable(e));
    } finally {
      if (cargaRef.current === cargaId) setCargandoMas(false);
    }
  }, [cargando, match, porPagina]);

  return {
    items,
    match,
    cargando,
    cargandoMas,
    error,
    errorMas,
    cargarMas,
    hayMas,
  };
}
