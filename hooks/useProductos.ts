import { useCallback, useEffect, useRef, useState } from "react";

import { buscarProductos } from "@/services/openFoodFacts";
import type { ProductoAPIResumen } from "@/transformers/openFoodFactsTransformer";
import { mensajeErrorAmigable } from "@/utils/errores";
import { unirSinDuplicados } from "@/utils/filtros";
import type { ProductoParaTarjeta } from "@/components/TarjetaProducto";
import { aProductoTarjeta } from "@/components/TarjetaProducto";

export type TipoFiltro = "categoria" | "marca" | "etiqueta";

type FiltroBusqueda = {
  tipo: TipoFiltro;
  tag: string;
  pais?: string;
  // Se aplica después de recibir cada página.
  filtrar?: (productos: ProductoAPIResumen[]) => ProductoAPIResumen[];
};

const PRODUCTOS_POR_PAGINA = 20;

export function useProductos(filtro: FiltroBusqueda) {
  const [items, setItems] = useState<ProductoParaTarjeta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorMas, setErrorMas] = useState<string | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const siguientePagina = useRef<number | null>(null);
  const cargaActivaRef = useRef(0);

  const { tipo, tag, pais, filtrar } = filtro;

  // Cambiar la función de filtrado no debe disparar otra consulta.
  const filtrarRef = useRef(filtrar);
  filtrarRef.current = filtrar;

  const armarParams = useCallback(
    (pag: number) => {
      const base: Record<string, string | number> = {
        pagina: pag,
        cantidadPorPagina: PRODUCTOS_POR_PAGINA,
      };

      if (tipo === "marca") base.marca = tag;
      else if (tipo === "categoria") base.categoria = tag;
      else base.etiqueta = tag;

      if (pais) base.pais = pais;

      return base;
    },
    [tipo, tag, pais]
  );

  useEffect(() => {
    if (!tag) return;

    const cargaId = cargaActivaRef.current + 1;
    cargaActivaRef.current = cargaId;
    siguientePagina.current = null;
    setCargando(true);
    setCargandoMas(false);
    setError(null);
    setErrorMas(null);
    setItems([]);
    setHayMas(false);

    buscarProductos(armarParams(1))
      .then((res) => {
        if (cargaActivaRef.current !== cargaId) return;

        let productos = res.productos;
        if (filtrarRef.current) productos = filtrarRef.current(productos);

        setItems(unirSinDuplicados([], productos.map(aProductoTarjeta)));
        siguientePagina.current = res.hayMas ? 2 : null;
        setHayMas(res.hayMas);
      })
      .catch((e: unknown) => {
        if (cargaActivaRef.current !== cargaId) return;
        setError(mensajeErrorAmigable(e));
      })
      .finally(() => {
        if (cargaActivaRef.current === cargaId) setCargando(false);
      });

    return () => {
      if (cargaActivaRef.current === cargaId) {
        cargaActivaRef.current = cargaId + 1;
        siguientePagina.current = null;
      }
    };
  }, [tipo, tag, pais, armarParams]);

  const cargarMas = useCallback(async () => {
    const pagina = siguientePagina.current;
    if (pagina === null) return;

    const cargaId = cargaActivaRef.current;
    // Reservar la página antes de que otro evento de la lista pueda pedirla.
    siguientePagina.current = null;
    setCargandoMas(true);
    setErrorMas(null);

    try {
      const res = await buscarProductos(armarParams(pagina));
      if (cargaActivaRef.current !== cargaId) return;

      let productos = res.productos;
      if (filtrarRef.current) productos = filtrarRef.current(productos);

      setItems((prev) => unirSinDuplicados(prev, productos.map(aProductoTarjeta)));
      siguientePagina.current = res.hayMas ? pagina + 1 : null;
      setHayMas(res.hayMas);
    } catch (e: unknown) {
      if (cargaActivaRef.current !== cargaId) return;
      siguientePagina.current = pagina;
      setErrorMas(mensajeErrorAmigable(e));
    } finally {
      if (cargaActivaRef.current === cargaId) setCargandoMas(false);
    }
  }, [armarParams]);

  return { items, cargando, cargandoMas, error, errorMas, cargarMas, hayMas };
}
