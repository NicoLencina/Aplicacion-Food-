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
