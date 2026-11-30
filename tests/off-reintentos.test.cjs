const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

function cargarServicio(estados, opciones = {}) {
  const intentos = [];
  const pausas = [];
  const limites = [];
  let llamadas = 0;

  const compilar = (ruta) => {
    const archivo = path.join(__dirname, "..", ruta);
    const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
      fileName: archivo,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    return outputText;
  };

  const transformer = { exports: {} };
  runInNewContext(compilar("transformers/openFoodFactsTransformer.ts"), {
    exports: transformer.exports,
    require: () => ({}),
  });

  const servicio = { exports: {} };
  runInNewContext(
    compilar("services/openFoodFacts.ts"),
    {
      exports: servicio.exports,
      Error,
      AbortController,
      fetch: async (url) => {
        intentos.push(url);
        const estado = estados[Math.min(llamadas, estados.length - 1)];
        llamadas += 1;
        if (opciones.sinRespuesta) throw new TypeError("Network request failed");
        return {
          status: estado,
          ok: estado === 200,
          json: async () => ({
            page: 1,
            count: 20,
            products: [{ code: "123", product_name_es: "Producto" }],
          }),
        };
      },
      setTimeout: (fn, ms) => {
        if (ms === 8000) limites.push(ms);
        else {
          pausas.push(ms);
          Promise.resolve().then(fn);
        }
        return 0;
      },
      clearTimeout: () => {},
      require(nombre) {
        assert.equal(nombre, "@/transformers/openFoodFactsTransformer");
        return transformer.exports;
      },
    },
  );

  return { servicio: servicio.exports, intentos, pausas, limites };
}

test("hace cinco intentos en total, con una pausa de un segundo entre cada uno", async () => {
  const { servicio, intentos, pausas, limites } = cargarServicio([500, 503, 502, 504, 200]);
  const resultado = await servicio.buscarProductos({ marca: "coca-cola", cantidadPorPagina: 20 });

  assert.equal(intentos.length, 5);
  assert.deepEqual(pausas, [1000, 1000, 1000, 1000]);
  assert.deepEqual(limites, [8000, 8000, 8000, 8000, 8000]);
  assert.equal(resultado.productos[0].codigoBarras, "123");
});

test("si los cinco intentos fallan, devuelve el último error", async () => {
  const { servicio, intentos, pausas } = cargarServicio([503]);
  await assert.rejects(
    () => servicio.buscarProductos({ marca: "coca-cola" }),
    /estado 503/
  );
  assert.equal(intentos.length, 5);
  assert.deepEqual(pausas, [1000, 1000, 1000, 1000]);
});

test("un 404 no se reintenta", async () => {
  const { servicio, intentos, pausas } = cargarServicio([404]);
  await assert.rejects(() => servicio.fetchProductoPorCodigo("123"), /estado 404/);
  assert.equal(intentos.length, 1);
  assert.deepEqual(pausas, []);
});

test("un fallo de red sí se reintenta", async () => {
  const { servicio, intentos } = cargarServicio([0], { sinRespuesta: true });
  await assert.rejects(() => servicio.fetchProductoPorCodigo("123"), /Network request failed/);
  assert.equal(intentos.length, 5);
});

test("una respuesta buena en el primer intento no espera nada", async () => {
  const { servicio, intentos, pausas } = cargarServicio([200]);
  await servicio.fetchProductoPorCodigo("123");
  assert.equal(intentos.length, 1);
  assert.deepEqual(pausas, []);
});
