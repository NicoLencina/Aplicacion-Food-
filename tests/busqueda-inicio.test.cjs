const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setImmediate: esperarTurno } = require("node:timers/promises");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const archivo = path.join(__dirname, "../app/(tabs)/index.tsx");
const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
  fileName: archivo,
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
});

function elementos(arbol) {
  if (Array.isArray(arbol)) return arbol.flatMap(elementos);
  return arbol?.props ? [arbol, ...elementos(arbol.props.children)] : [];
}

function prepararInicio(contexto) {
  contexto.mock.timers.enable({ apis: ["setTimeout"] });
  const valores = [];
  const consultas = [];
  let siguiente = 0;
  let textoEfecto;
  let efectoPendiente;
  let limpiarEfecto;

  const dependencias = {
    "react/jsx-runtime": require("react/jsx-runtime"),
    react: {
      useState(inicial) {
        const posicion = siguiente++;
        if (posicion === valores.length) valores.push(inicial);
        return [valores[posicion], (valor) => { valores[posicion] = valor; }];
      },
      useRef(inicial) {
        const posicion = siguiente++;
        if (posicion === valores.length) valores.push({ current: inicial });
        return valores[posicion];
      },
      useCallback: (funcion) => funcion,
      useEffect(ejecutar, [texto]) {
        if (texto !== textoEfecto) efectoPendiente = { ejecutar, texto };
      },
    },
    "react-native": {
      ...Object.fromEntries(
        ["ActivityIndicator", "Image", "Pressable", "ScrollView", "Text", "TextInput", "View"]
          .map((nombre) => [nombre, nombre]),
      ),
      StyleSheet: { create: (estilos) => estilos },
    },
    "expo-router": { useFocusEffect() {} },
    "react-native-safe-area-context": { SafeAreaView: "SafeAreaView" },
    "react-native-reanimated": {},
    "@expo/vector-icons/FontAwesome": "Icono",
    "@/constants/rutas": {},
    "@/constants/scores": {},
    "@/data/categorias": { categorias: [] },
    "@/data/etiquetas": { etiquetas: [] },
    "@/data/marcas": { marcas: [] },
    "@/services/historial": {},
    "@/services/openFoodFacts": {
      buscarProductos(filtro) {
        return new Promise((resolver, rechazar) => {
          consultas.push({
            filtro,
            responder: (id) => resolver({ productos: [{ id }] }),
            rechazar: (mensaje) => rechazar(new Error(mensaje)),
          });
        });
      },
    },
    "@/utils/filtros": {
      normalizarTexto: (texto) => texto.toLowerCase(),
      buscarMatchLocal: (nombre) => ({
        tipo: "marca", id: nombre.toLowerCase(), tag: nombre.toLowerCase(), nombre,
      }),
    },
    "@/utils/errores": { mensajeErrorAmigable: (error) => error.message },
    "@/components/TarjetaProducto": {
      __esModule: true,
      default: "TarjetaProducto",
      aProductoTarjeta: (producto) => producto,
    },
  };
  const modulo = { exports: {} };
  runInNewContext(outputText, {
    exports: modulo.exports,
    setTimeout,
    clearTimeout,
    require(nombre) {
      if (nombre.startsWith("@/assets/images/")) return nombre;
      assert.ok(Object.hasOwn(dependencias, nombre), `Importación inesperada: ${nombre}`);
      return dependencias[nombre];
    },
  });

  function dibujar() {
    siguiente = 0;
    const pantalla = elementos(modulo.exports.default());
    if (efectoPendiente) {
      const { ejecutar, texto } = efectoPendiente;
      efectoPendiente = undefined;
      limpiarEfecto?.();
      textoEfecto = texto;
      limpiarEfecto = ejecutar();
    }
    return pantalla;
  }

  function escribir(texto) {
    dibujar().find((elemento) => elemento.type === "TextInput").props.onChangeText(texto);
  }

  return {
    consultas,
    escribir,
    avanzar(milisegundos) {
      dibujar();
      contexto.mock.timers.tick(milisegundos);
    },
    vista() {
      const pantalla = dibujar();
      return {
        productos: pantalla.filter((e) => e.type === "TarjetaProducto").map((e) => e.props.producto.id),
        enlace: pantalla.find((e) => e.type?.name === "ResultadoLink")?.props.match.nombre ?? null,
        cargando: pantalla.some((e) => e.type === "ActivityIndicator"),
        textos: pantalla.filter((e) => e.type === "Text").map((e) => e.props.children),
      };
    },
  };
}

test("Inicio conserva el resultado nuevo cuando la primera consulta responde última", async (contexto) => {
  const inicio = prepararInicio(contexto);
  inicio.escribir("Coca");
  inicio.avanzar(399);
  assert.equal(inicio.consultas.length, 0);
  inicio.avanzar(1);
  assert.equal(inicio.consultas.length, 1);
  assert.equal(inicio.consultas[0].filtro.marca, "coca");
  assert.equal(inicio.consultas[0].filtro.cantidadPorPagina, 20);

  inicio.escribir("Danone");
  inicio.avanzar(400);
  assert.equal(inicio.consultas.length, 2);
  assert.equal(inicio.consultas[1].filtro.marca, "danone");
  inicio.consultas[1].responder("nuevo");
  await esperarTurno();
  assert.deepEqual(inicio.vista().productos, ["nuevo"]);

  inicio.consultas[0].responder("viejo");
  await esperarTurno();
  const vista = inicio.vista();
  assert.deepEqual(vista.productos, ["nuevo"]);
  assert.equal(vista.enlace, "Danone");
  assert.equal(vista.cargando, false);
});

test("un error anterior no se muestra ni apaga la carga de la búsqueda vigente", async (contexto) => {
  const inicio = prepararInicio(contexto);
  inicio.escribir("Coca");
  inicio.avanzar(400);
  inicio.escribir("Danone");
  inicio.avanzar(400);
  inicio.consultas[0].rechazar("Falló Coca");
  await esperarTurno();

  const pendiente = inicio.vista();
  assert.deepEqual(pendiente.productos, []);
  assert.equal(pendiente.textos.includes("Falló Coca"), false);
  assert.equal(pendiente.cargando, true);

  inicio.consultas[1].rechazar("Falló Danone");
  await esperarTurno();
  const vista = inicio.vista();
  assert.equal(vista.textos.includes("Falló Danone"), true);
  assert.equal(vista.cargando, false);
});

test("escribir una búsqueda nueva invalida la petición vieja antes del siguiente efecto", async (contexto) => {
  const inicio = prepararInicio(contexto);
  inicio.escribir("Coca");
  inicio.avanzar(400);

  inicio.escribir("Danone");
  inicio.consultas[0].responder("viejo");
  await esperarTurno();

  assert.deepEqual(inicio.vista().productos, []);
  assert.equal(inicio.consultas.length, 1);
});
