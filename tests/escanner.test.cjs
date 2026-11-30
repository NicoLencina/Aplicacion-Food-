const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setImmediate: esperarRespuesta } = require("node:timers/promises");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const archivo = path.join(__dirname, "../components/ModalEscaner.tsx");
const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
  fileName: archivo,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  },
});

function elementos(arbol) {
  if (Array.isArray(arbol)) return arbol.flatMap(elementos);
  if (arbol === null || arbol === undefined || arbol === false) return [];
  return arbol?.props ? [arbol, ...elementos(arbol.props.children)] : [];
}

function textoDe(arbol) {
  const propio = arbol?.props?.children;
  const suelto = typeof propio === "string" || typeof propio === "number" ? [String(propio)] : [];
  return [...suelto, ...elementos(propio).flatMap(textoDe)];
}

function preparar(permisoInicial) {
  const ranuras = [];
  const consultas = [];
  let posicion = 0;

  const ModalEscaner = (() => {
    const dependencias = {
      "react/jsx-runtime": require("react/jsx-runtime"),
      react: {
        useState(inicial) {
          const i = posicion++;
          if (!(i in ranuras)) ranuras[i] = inicial;
          return [ranuras[i], (valor) => { ranuras[i] = valor; }];
        },
        useRef(inicial) {
          const i = posicion++;
          return (ranuras[i] ??= { current: inicial });
        },
        useEffect(ejecutar, deps) {
          const i = posicion++;
          const previo = ranuras[i];
          if (!previo || deps.some((d, j) => d !== previo.deps[j])) {
            previo?.limpiar?.();
            ranuras[i] = { deps, limpiar: ejecutar() };
          }
        },
      },
      "react-native": {
        Modal: "Modal", TextInput: "TextInput", Pressable: "Boton", Text: "Texto",
        KeyboardAvoidingView: "ContenedorTeclado",
        Platform: { OS: "android" },
        View: "Vista", ActivityIndicator: "Indicador", Image: "Imagen",
        Linking: { openSettings() {} },
        StyleSheet: { create: (estilos) => estilos },
      },
      "react-native-safe-area-context": { SafeAreaView: "AreaSegura" },
      "expo-camera": {
        CameraView: "Camara",
        useCameraPermissions: () => [permisoInicial, () => {}],
      },
      "@expo/vector-icons/FontAwesome": "Icono",
      "@/services/openFoodFacts": {
        fetchProductoPorCodigo(codigo) {
          return new Promise((resolver) => {
            consultas.push({
              codigo,
              encontrado: () => resolver({ encontrado: true, producto: {
                codigoBarras: codigo, nombre: "Producto de prueba", marcas: "", nutriScore: "?",
              } }),
              ausente: () => resolver({ encontrado: false, producto: null }),
            });
          });
        },
      },
      "@/services/historial": { agregarAlHistorial() {} },
      "@/utils/barcode": {
        sanitizarCodigoBarras: (texto) => texto.trim()
          ? { valido: true, codigo: texto.trim() }
          : { valido: false, codigo: texto, error: "Código vacío" },
      },
      "@/utils/errores": { mensajeErrorAmigable: (e) => String(e) },
      "@/components/HamburguesaCargando": "HamburguesaCargando",
    };

    const modulo = { exports: {} };
    runInNewContext(outputText, {
      exports: modulo.exports, Error, TypeError, clearTimeout,
      setTimeout: (fn) => { Promise.resolve().then(fn); return 0; },
      require(nombre) {
        if (nombre.endsWith(".json")) return {};
        assert.ok(Object.hasOwn(dependencias, nombre), `Importación inesperada: ${nombre}`);
        return dependencias[nombre];
      },
    });
    return modulo.exports.default;
  })();

  function dibujar() {
    posicion = 0;
    const arbol = ModalEscaner({ visible: true, onCerrar() {}, onVerProducto() {} });
    const todos = elementos(arbol);
    return {
      textos: todos.flatMap(textoDe),
      input: todos.find((e) => e.type === "TextInput"),
      buscar: todos.filter((e) => e.type === "Boton").at(-1),
    };
  }

  return { consultas, dibujar };
}

test("con la cámara denegada, el ingreso manual muestra el producto encontrado", async () => {
  const escaner = preparar({ granted: false, canAskAgain: false });
  assert.equal(escaner.dibujar().textos.includes("Producto de prueba"), false);

  escaner.dibujar().input.props.onChangeText("7790895000011");
  escaner.dibujar().buscar.props.onPress();
  assert.equal(escaner.consultas.length, 1);
  assert.equal(escaner.consultas[0].codigo, "7790895000011");
  assert.equal(escaner.dibujar().textos.includes("Buscando producto..."), true);

  escaner.consultas[0].encontrado();
  await esperarRespuesta();
  const vista = escaner.dibujar();
  assert.equal(vista.textos.includes("Producto de prueba"), true);
  assert.equal(vista.textos.includes("Ver producto"), true);
});

test("con la cámara denegada, el ingreso manual muestra que no se encontró", async () => {
  const escaner = preparar({ granted: false, canAskAgain: true });
  escaner.dibujar().input.props.onChangeText("1234567890123");
  escaner.dibujar().buscar.props.onPress();
  escaner.consultas[0].ausente();
  await esperarRespuesta();
  const vista = escaner.dibujar();
  assert.equal(vista.textos.includes("Producto no encontrado"), true);
});

test("con la cámara concedida, el ingreso manual sigue funcionando igual", async () => {
  const escaner = preparar({ granted: true, canAskAgain: true });
  assert.equal(escaner.dibujar().textos.includes("Apuntá al código de barras"), true);
  escaner.dibujar().input.props.onChangeText("7790895000011");
  escaner.dibujar().buscar.props.onPress();
  escaner.consultas[0].encontrado();
  await esperarRespuesta();
  assert.equal(escaner.dibujar().textos.includes("Producto de prueba"), true);
});

// --- Carga: la hamburguesa ilustrada y su lugar en el listado ---

function cargarComponente(ruta, dependencias) {
  const archivo = path.join(__dirname, "..", ruta);
  const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
    fileName: archivo,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    },
  });
  const modulo = { exports: {} };
  runInNewContext(outputText, {
    exports: modulo.exports, Error, TypeError,
    require(nombre) {
      assert.ok(Object.hasOwn(dependencias, nombre), `Importación inesperada: ${nombre}`);
      return dependencias[nombre];
    },
  });
  return modulo.exports.default;
}

// Resuelve los componentes de cada capa para poder mirar lo que dibujan.
function expandir(arbol) {
  if (Array.isArray(arbol)) return arbol.flatMap(expandir);
  if (arbol === null || arbol === undefined || arbol === false) return [];
  if (typeof arbol.type === "function") return expandir(arbol.type(arbol.props));
  return arbol?.props ? [arbol, ...expandir(arbol.props.children)] : [arbol];
}

function estiloPlano(estilo) {
  return Object.assign({}, ...[estilo].flat().filter((e) => e && typeof e === "object"));
}

function prepararAnimated() {
  const ciclos = [];
  const Animated = {
    Value: class Valor {
      constructor(valor) { this.valor = valor; }
      interpolate({ outputRange }) { return { interpolado: outputRange }; }
    },
    delay: (ms) => ({ tipo: "espera", ms }),
    timing: (valor, configuracion) => ({ tipo: "caida", valor, configuracion }),
    sequence: (pasos) => ({ tipo: "secuencia", pasos }),
    parallel: (pasos) => ({ tipo: "paralelo", pasos }),
    loop: (animacion) => {
      const ciclo = { animacion, inicios: 0, paradas: 0, start() { this.inicios++; }, stop() { this.paradas++; } };
      ciclos.push(ciclo);
      return ciclo;
    },
  };
  return { Animated, ciclos };
}

function dibujarHamburguesa() {
  const { Animated, ciclos } = prepararAnimated();
  let limpieza = null;
  const HamburguesaCargando = cargarComponente("components/HamburguesaCargando.tsx", {
    "react/jsx-runtime": require("react/jsx-runtime"),
    react: {
      useEffect(ejecutar) { limpieza = ejecutar(); },
      useRef: (inicial) => ({ current: inicial }),
    },
    "react-native": {
      Animated: { ...Animated, View: "VistaAnimada" },
      Easing: { out: (curva) => curva, cubic: () => 0 },
      StyleSheet: { create: (estilos) => estilos },
      View: "Vista",
    },
    "react-native-svg": {
      __esModule: true, default: "Svg", Svg: "Svg",
      Path: "Path", Rect: "Rect", Circle: "Circle", Ellipse: "Ellipse",
    },
  });
  const arbol = HamburguesaCargando({});
  return { arbol, partes: expandir(arbol), ciclos, limpieza };
}

const PRIMITIVAS = new Set(["Path", "Rect", "Circle", "Ellipse"]);

test("la animación de carga dibuja una hamburguesa con sus seis capas", () => {
  const { arbol, partes } = dibujarHamburguesa();

  const contenedor = estiloPlano(arbol.props.style);
  assert.equal(contenedor.width, 120);
  assert.equal(contenedor.height, 110);

  const svgs = partes.filter((e) => e.type === "Svg");
  assert.equal(svgs.length, 6, "la hamburguesa tiene seis capas dibujadas");
  for (const svg of svgs) {
    const primitivas = elementos(svg).filter((e) => PRIMITIVAS.has(e.type));
    assert.ok(primitivas.length > 0, "cada capa está dibujada con formas");
    assert.ok(Number(svg.props.width) <= 120, "ninguna capa se sale del ancho");
  }

  const capas = partes.filter((e) => e.type === "VistaAnimada");
  const medidas = capas.map((capa) => estiloPlano(capa.props.style));
  assert.deepEqual(medidas.map((m) => m.bottom), [0, 24, 36, 54, 66, 78]);
  for (const medida of medidas) {
    assert.ok(medida.bottom + medida.height <= 110, "la pila entra en el alto disponible");
  }

  const primitivas = partes.filter((e) => PRIMITIVAS.has(e.type));
  assert.ok(partes.filter((e) => e.type === "Ellipse").length >= 4, "el pan lleva semillas");
  assert.ok(partes.filter((e) => e.type === "Circle").length >= 4, "la carne tiene textura");
  assert.ok(primitivas.some((e) => e.type === "Path" && e.props.stroke), "hay líneas internas");
  assert.ok(new Set(primitivas.map((e) => e.props.fill).filter(Boolean)).size >= 6, "cada capa tiene su color");
});

test("la hamburguesa sigue cayendo escalonada y reiniciando el ciclo", () => {
  const { ciclos, limpieza } = dibujarHamburguesa();

  assert.equal(ciclos.length, 1);
  assert.equal(ciclos[0].inicios, 1);
  const [bajadas, , reinicio] = ciclos[0].animacion.pasos;
  assert.equal(bajadas.pasos.length, 6);
  assert.equal(bajadas.pasos.map((caida) => caida.pasos[0].ms).join(), "0,130,260,390,520,650");
  assert.equal(bajadas.pasos.every((caida) => caida.pasos[1].configuracion.toValue === 1), true);
  assert.equal(reinicio.pasos.length, 6);
  assert.equal(reinicio.pasos.every((caida) => caida.configuracion.toValue === 0), true);

  assert.equal(typeof limpieza, "function");
  limpieza();
  assert.equal(ciclos[0].paradas, 1);
});

test("el listado de productos muestra la hamburguesa mientras carga", () => {
  const ListadoProductos = cargarComponente("components/ListadoProductos.tsx", {
    "react/jsx-runtime": require("react/jsx-runtime"),
    "@/components/HamburguesaCargando": "HamburguesaCargando",
    "@/components/ListadoVacio": "ListadoVacio",
    "@/components/TarjetaProducto": { __esModule: true, default: "TarjetaProducto" },
    "react-native": {
      ActivityIndicator: "Indicador", FlatList: "Lista", Pressable: "Boton",
      Text: "Texto", View: "Vista", StyleSheet: { create: (estilos) => estilos },
    },
  });
  const arbol = ListadoProductos({
    items: [], cargando: true, cargandoMas: false,
    error: null, errorMas: null, cargarMas() {}, hayMas: false,
  });
  const partes = elementos(arbol);
  assert.equal(partes.some((p) => p.type === "HamburguesaCargando"), true);
  assert.equal(partes.some((p) => p.type === "Indicador"), false);
  assert.equal(partes.flatMap(textoDe).includes("cargando productos..."), true);
});
