const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const archivo = path.join(__dirname, "../utils/filtros.ts");
const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
  fileName: archivo,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

// El catálogo importa imágenes nativas, ajenas a la unión de listas.
const dependencias = {
  "@/constants/rutas": {},
  "@/data/categorias": { categorias: [] },
  "@/data/etiquetas": { etiquetas: [] },
  "@/data/marcas": { marcas: [] },
};
const modulo = { exports: {} };
runInNewContext(outputText, {
  exports: modulo.exports,
  require: (nombre) => {
    assert.ok(Object.hasOwn(dependencias, nombre), `Importación inesperada: ${nombre}`);
    return dependencias[nombre];
  },
});
const { unirSinDuplicados } = modulo.exports;

test("no repite productos dentro de una página ni entre páginas", () => {
  const primero = { id: "1", nombre: "Primero" };
  const segundo = { id: "2", nombre: "Segundo" };
  const primeraPagina = unirSinDuplicados([], [primero, primero]);
  assert.equal(primeraPagina.length, 1);
  assert.strictEqual(primeraPagina[0], primero);

  const resultado = unirSinDuplicados(primeraPagina, [
    { id: "1", nombre: "Repetido" },
    segundo,
    { id: "2", nombre: "Otro repetido" },
  ]);
  assert.equal(resultado.length, 2);
  assert.strictEqual(resultado[0], primero);
  assert.strictEqual(resultado[1], segundo);
});

test("conserva el orden y no modifica las páginas recibidas", () => {
  const primero = { id: "1" };
  const segundo = { id: "2" };
  const tercero = { id: "3" };
  const actuales = Object.freeze([primero]);
  const nuevos = Object.freeze([segundo, tercero]);
  const resultado = unirSinDuplicados(actuales, nuevos);

  assert.equal(resultado.length, 3);
  assert.strictEqual(resultado[0], primero);
  assert.strictEqual(resultado[1], segundo);
  assert.strictEqual(resultado[2], tercero);
  assert.equal(actuales.length, 1);
  assert.equal(nuevos.length, 2);
});
