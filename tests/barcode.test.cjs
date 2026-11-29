const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const archivo = path.join(__dirname, "../utils/barcode.ts");
const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
  fileName: archivo,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const modulo = { exports: {} };
runInNewContext(outputText, { exports: modulo.exports, require: () => ({}) });
const { sanitizarCodigoBarras } = modulo.exports;

test("un EAN-13 pasa tal cual", () => {
  const resultado = sanitizarCodigoBarras("7790895000011");
  assert.equal(resultado.valido, true);
  assert.equal(resultado.codigo, "7790895000011");
});

test("un EAN-8 pasa tal cual", () => {
  const resultado = sanitizarCodigoBarras("12345670");
  assert.equal(resultado.valido, true);
  assert.equal(resultado.codigo, "12345670");
});

test("un UPC-A de doce dígitos se consulta con el cero adelante", () => {
  const resultado = sanitizarCodigoBarras("036000291452");
  assert.equal(resultado.valido, true);
  assert.equal(resultado.codigo, "0036000291452");
});

test("los espacios y los guiones no rompen el código", () => {
  const resultado = sanitizarCodigoBarras(" 7790-895-000011 ");
  assert.equal(resultado.valido, true);
  assert.equal(resultado.codigo, "7790895000011");
});

test("un código de seis dígitos no se inventa: avisa que falta completarlo", () => {
  const resultado = sanitizarCodigoBarras("012345");
  assert.equal(resultado.valido, false);
  assert.match(resultado.error, /completo|corto|seis/i);
});

test("dos códigos UPC-E distintos nunca terminan en el mismo número", () => {
  const uno = sanitizarCodigoBarras("012345");
  const otro = sanitizarCodigoBarras("012346");
  assert.notEqual(uno.codigo, otro.codigo);
});

test("un código vacío o sólo con espacios se rechaza", () => {
  assert.equal(sanitizarCodigoBarras("   ").valido, false);
  assert.equal(sanitizarCodigoBarras("").valido, false);
});

test("un formato no soportado se rechaza con un mensaje claro", () => {
  const resultado = sanitizarCodigoBarras("\u0001\u0002");
  assert.equal(resultado.valido, false);
  assert.ok(resultado.error.length > 0);
});
