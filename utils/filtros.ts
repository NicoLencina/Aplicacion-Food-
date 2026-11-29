import { armarRuta, RUTAS } from "@/constants/rutas";
import { categorias } from "@/data/categorias";
import { etiquetas } from "@/data/etiquetas";
import { marcas } from "@/data/marcas";
import type { BusquedaParams } from "@/services/openFoodFacts";

export type TipoFiltro = "categoria" | "marca" | "etiqueta";

export type MatchFiltro = {
  tipo: TipoFiltro;
  tag: string;
  id: string;
  nombre: string;
};

// La búsqueda no distingue acentos ni mayúsculas.
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type Candidato = {
  tipo: TipoFiltro;
  id: string;
  nombre: string;
  tag: string;
};

// a igual puntaje gana marca, despues categoria y por ultimo etiqueta
const CANDIDATOS: Candidato[] = [
  ...marcas.map((m) => ({
    tipo: "marca" as const,
    id: m.id,
    nombre: m.nombre,
    tag: m.tagOFF,
  })),
  ...categorias.map((c) => ({
    tipo: "categoria" as const,
    id: c.id,
    nombre: c.nombre,
    tag: c.tagOFF,
  })),
  ...etiquetas.map((e) => ({
    tipo: "etiqueta" as const,
    id: e.id,
    nombre: e.nombre,
    tag: e.tagOFF,
  })),
];

// 0 = coincide exacto, 1 = empieza igual, 2 = lo contiene, -1 = no coincide
function puntaje(nombre: string, buscado: string): number {
  const normalizado = normalizarTexto(nombre);
  if (normalizado === buscado) return 0;
  if (normalizado.startsWith(buscado)) return 1;
  if (normalizado.includes(buscado)) return 2;
  return -1;
}

export function buscarMatchLocal(texto: string): MatchFiltro | null {
  const buscado = normalizarTexto(texto);
  if (!buscado) return null;

  let mejor: Candidato | null = null;
  let mejorPuntaje = Number.POSITIVE_INFINITY;

  for (const candidato of CANDIDATOS) {
    const actual = puntaje(candidato.nombre, buscado);
    if (actual === -1) continue;
    if (actual < mejorPuntaje) {
      mejor = candidato;
      mejorPuntaje = actual;
    }
  }

  if (!mejor) return null;

  return {
    tipo: mejor.tipo,
    tag: mejor.tag,
    id: mejor.id,
    nombre: mejor.nombre,
  };
}

export function armarParametrosBusqueda(
  match: MatchFiltro,
  pagina: number,
  cantidadPorPagina: number
): BusquedaParams {
  const params: BusquedaParams = { pagina, cantidadPorPagina };

  if (match.tipo === "marca") params.marca = match.tag;
  else if (match.tipo === "categoria") params.categoria = match.tag;
  else params.etiqueta = match.tag;

  return params;
}

// Conserva la primera aparición de cada código al incorporar otra página.
export function unirSinDuplicados<T extends { id: string }>(
  actuales: T[],
  nuevos: T[]
): T[] {
  const ids = new Set(actuales.map((item) => item.id));
  const sinRepetidos = nuevos.filter((item) => {
    if (ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
  return [...actuales, ...sinRepetidos];
}

export function rutaDelFiltro(match: MatchFiltro) {
  const ruta =
    match.tipo === "marca"
      ? RUTAS.MARCA
      : match.tipo === "categoria"
        ? RUTAS.CATEGORIA
        : RUTAS.FILTRO;

  return armarRuta(ruta, { nombre: match.id });
}
