const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setImmediate: esperarRespuesta } = require("node:timers/promises");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const codigo = new Map();
function cargar(ruta, dependencias = {}, globales = {}) {
  const archivo = path.join(__dirname, "..", ruta);
  if (!codigo.has(archivo)) {
    const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
      fileName: archivo,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
      },
    });
    codigo.set(archivo, outputText);
  }
  const modulo = { exports: {} };
  runInNewContext(codigo.get(archivo), {
    exports: modulo.exports, Error, TypeError, ...globales,
    require(nombre) {
      assert.ok(Object.hasOwn(dependencias, nombre), `Importación inesperada: ${nombre}`);
      return dependencias[nombre];
    },
  });
  return modulo.exports;
}

function elementos(arbol) {
  if (Array.isArray(arbol)) return arbol.flatMap(elementos);
  return arbol?.props ? [arbol, ...elementos(arbol.props.children), ...elementos(arbol.props.ListFooterComponent)] : [];
}

function preparar(contexto, modo) {
  contexto.mock.timers.enable({ apis: ["setTimeout"] });
  const ranuras = [];
  const efectos = [];
  const consultas = [];
  let posicion = 0;
  let nombre = "Bebidas";
  const filtrar = (productos) => productos.filter((p) => !p.categoriesTags.includes("en:excluido"));
  const datos = ["Bebidas", "Snacks"].map((nombre) => ({ id: nombre, nombre, tagOFF: nombre.toLowerCase() }));

  const filtros = cargar("utils/filtros.ts", {
    "@/constants/rutas": {}, "@/data/categorias": { categorias: datos },
    "@/data/etiquetas": { etiquetas: [] }, "@/data/marcas": { marcas: [] },
  });
  const servicio = cargar("services/openFoodFacts.ts", {
    "@/transformers/openFoodFactsTransformer": cargar("transformers/openFoodFactsTransformer.ts"),
  }, {
    AbortController, setTimeout, clearTimeout,
    fetch: (url) => new Promise((resolver) => {
      consultas.push({
        url: new URL(url),
        responder: (count, products) => resolver({
          ok: true,
          json: async () => ({ count, page: Number(new URL(url).searchParams.get("page")), products }),
        }),
        fallar: () => resolver({ ok: false, status: 404 }),
      });
    }),
  });
  const tarjeta = { __esModule: true, default: "TarjetaProducto", aProductoTarjeta: (p) => ({ id: p.codigoBarras, nombre: p.nombre }) };
  const dependencias = {
    "@/utils/filtros": filtros,
    "@/utils/errores": cargar("utils/errores.ts"),
    "@/services/openFoodFacts": servicio,
    "@/components/TarjetaProducto": tarjeta,
    "@/components/HamburguesaCargando": "HamburguesaCargando",
    react: {
      useState(inicial) {
        const indice = posicion++;
        if (!(indice in ranuras)) ranuras[indice] = inicial;
        return [ranuras[indice], (valor) => {
          ranuras[indice] = typeof valor === "function" ? valor(ranuras[indice]) : valor;
        }];
      },
      useRef(inicial) {
        const indice = posicion++;
        return ranuras[indice] ??= { current: inicial };
      },
      useCallback(funcion, deps) {
        const indice = posicion++;
        const anterior = ranuras[indice];
        if (deps.some((d, i) => d !== anterior?.deps[i]) || !anterior) ranuras[indice] = { deps, funcion };
        return ranuras[indice].funcion;
      },
      useEffect(ejecutar, deps) {
        const indice = posicion++;
        const anterior = ranuras[indice];
        if (!anterior || deps.some((d, i) => d !== anterior.deps[i])) {
          efectos.push(() => {
            anterior?.limpiar?.();
            ranuras[indice] = { deps, limpiar: ejecutar() };
          });
        }
      },
    },
  };
  const { useProductos } = cargar("hooks/useProductos.ts", dependencias);
  const { useBusquedaProductos } = cargar("hooks/useBusquedaProductos.ts", dependencias, { setTimeout, clearTimeout });
  const listado = cargar("components/ListadoProductos.tsx", {
    "react/jsx-runtime": require("react/jsx-runtime"),
    "@/components/ListadoVacio": "ListadoVacio",
    "@/components/TarjetaProducto": tarjeta,
    "@/components/HamburguesaCargando": "HamburguesaCargando",
    "react-native": {
      ActivityIndicator: "Indicador", FlatList: "Lista", Pressable: "Boton", Text: "Texto", View: "Vista",
      StyleSheet: { create: (estilos) => estilos },
    },
  }).default;

  function estado() {
    posicion = 0;
    const salida = modo === "búsqueda" ? useBusquedaProductos(nombre) : useProductos({
      tipo: "categoria", tag: nombre.toLowerCase(), pais: "argentina", filtrar,
    });
    efectos.splice(0).forEach((ejecutar) => ejecutar());
    return salida;
  }
  function vista() {
    const partes = elementos(listado(estado()));
    return {
      lista: partes.find((p) => p.type === "Lista"),
      boton: partes.find((p) => p.type === "Boton"),
      textos: partes.filter((p) => p.type === "Texto").map((p) => p.props.children),
      vacio: partes.some((p) => p.type === "ListadoVacio"),
    };
  }

  return { consultas, estado, vista, cambiar: (texto) => { nombre = texto; estado(); } };
}

const producto = (codigoBarras, excluido = false) => ({
  code: codigoBarras, product_name_es: `Producto ${codigoBarras}`,
  categories_tags: excluido ? ["en:excluido"] : [],
});
const paginaPedida = (consulta) => Number(consulta.url.searchParams.get("page"));
const ids = (estado) => Array.from(estado.items, (p) => p.id);

for (const [modo, cantidad] of [["categoría", 20], ["búsqueda", 10]]) {
  function iniciar(contexto) {
    const app = preparar(contexto, modo);
    app.estado();
    if (modo === "búsqueda") {
      contexto.mock.timers.tick(399);
      assert.equal(app.consultas.length, 0);
      contexto.mock.timers.tick(1);
    }
    assert.equal(app.consultas.length, 1);
    const params = app.consultas[0].url.searchParams;
    assert.equal(params.get("categories_tags"), "bebidas");
    assert.equal(params.get("page_size"), String(cantidad));
    return app;
  }

  test(`${modo}: deja de pedir al llegar al total de la API aunque se descarten productos`, async (contexto) => {
    const app = iniciar(contexto);
    const total = cantidad + 1;
    app.consultas[0].responder(total, [producto("1"), ...Array.from({ length: cantidad - 1 }, () => ({}))]);
    await esperarRespuesta();
    app.estado().cargarMas();
    assert.equal(paginaPedida(app.consultas[1]), 2);
    app.consultas[1].responder(total, [producto("2")]);
    await esperarRespuesta();
    const ultima = app.estado();
    assert.deepEqual(ids(ultima), ["1", "2"]);
    assert.equal(ultima.hayMas, false);
    ultima.cargarMas();
    assert.equal(app.consultas.length, 2);
  });

  test(`${modo}: permite avanzar si la primera página se descarta`, async (contexto) => {
    const app = iniciar(contexto);
    const descartado = modo === "categoría" ? producto("1", true) : {};
    app.consultas[0].responder(cantidad + 1, Array(cantidad).fill(descartado));
    await esperarRespuesta();
    assert.deepEqual(ids(app.estado()), []);
    const pendiente = app.vista();
    assert.equal(pendiente.vacio, false);
    assert.ok(pendiente.boton);
    pendiente.boton.props.onPress();
    assert.equal(paginaPedida(app.consultas[1]), 2);
    app.consultas[1].responder(cantidad + 1, [producto("2")]);
    await esperarRespuesta();
    assert.deepEqual(ids(app.estado()), ["2"]);
  });

  test(`${modo}: una página fallida conserva la lista y se reintenta en la misma página`, async (contexto) => {
    const app = iniciar(contexto);
    app.consultas[0].responder(cantidad + 1, [producto("1")]);
    await esperarRespuesta();
    app.vista().lista.props.onEndReached();
    app.consultas[1].fallar();
    await esperarRespuesta();
    const pendiente = app.vista();
    assert.deepEqual(ids(app.estado()), ["1"]);
    assert.equal(app.estado().cargandoMas, false);
    assert.ok(pendiente.textos.some((texto) => /Producto no encontrado/.test(texto)));
    assert.equal(pendiente.lista.props.onEndReached, undefined);
    assert.ok(pendiente.textos.includes("Reintentar"));
    pendiente.boton.props.onPress();
    assert.equal(paginaPedida(app.consultas[2]), 2);
    app.consultas[2].responder(cantidad + 1, [producto("2")]);
    await esperarRespuesta();
    assert.deepEqual(ids(app.estado()), ["1", "2"]);
    assert.equal(app.estado().errorMas, null);
  });

  test(`${modo}: no duplica la página y descarta la carga pendiente al cambiar de filtro`, async (contexto) => {
    const app = iniciar(contexto);
    app.consultas[0].responder(cantidad + 1, [producto("1")]);
    await esperarRespuesta();
    const cargarMas = app.estado().cargarMas;
    cargarMas();
    cargarMas();
    assert.equal(app.consultas.length, 2);
    app.cambiar("Snacks");
    if (modo === "búsqueda") contexto.mock.timers.tick(400);
    app.consultas[2].responder(cantidad + 1, [producto("3")]);
    await esperarRespuesta();
    app.consultas[1].fallar();
    await esperarRespuesta();
    assert.deepEqual(ids(app.estado()), ["3"]);
    assert.equal(app.estado().errorMas, null);
    assert.equal(app.estado().cargandoMas, false);
    app.estado().cargarMas();
    assert.equal(paginaPedida(app.consultas[3]), 2);
    assert.equal(app.consultas[3].url.searchParams.get("categories_tags"), "snacks");
    app.consultas[3].responder(cantidad + 1, []);
    await esperarRespuesta();
    assert.equal(app.estado().hayMas, false);
    assert.deepEqual(ids(app.estado()), ["3"]);
  });
}
