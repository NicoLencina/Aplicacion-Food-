// Pruebas del acceso y de los favoritos de cada cuenta.
// Firebase se simula: no hay red, ni proyecto real, ni teléfono.

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { setImmediate: esperarRespuesta } = require("node:timers/promises");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const TRANSPILADO = new Map();

function cargar(ruta, dependencias = {}, globales = {}) {
  const archivo = path.join(__dirname, "..", ruta);
  if (!TRANSPILADO.has(archivo)) {
    const { outputText } = ts.transpileModule(readFileSync(archivo, "utf8"), {
      fileName: archivo,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
      },
    });
    TRANSPILADO.set(archivo, outputText);
  }
  const modulo = { exports: {} };
  runInNewContext(TRANSPILADO.get(archivo), {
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
  if (arbol === null || arbol === undefined || arbol === false) return [];
  return arbol?.props ? [arbol, ...elementos(arbol.props.children)] : [];
}

// Junta todo el texto visible, esté donde esté dentro del árbol.
function textoDe(arbol) {
  const propio = arbol?.props?.children;
  const suelto = typeof propio === "string" || typeof propio === "number" ? [String(propio)] : [];
  return [...suelto, ...elementos(propio).flatMap(textoDe)];
}

function resumen(arbol) {
  const partes = elementos(arbol);
  return {
    arbol,
    textos: partes.flatMap(textoDe),
    botones: partes.filter((parte) => parte.type === "Boton"),
    campos: partes.filter((parte) => parte.type === "Campo"),
    listas: partes.filter((parte) => parte.type === "Lista"),
    indicadores: partes.filter((parte) => parte.type === "Indicador"),
    iconos: partes.filter((parte) => parte.type === "Icono"),
  };
}

const USUARIO = { uid: "uid1", correo: "nico@ejemplo.com", nombre: "Nico" };
const CODIGO = "7790895000011";
const OTRO_CODIGO = "7790895000022";

const producto = (codigoBarras) => ({
  id: codigoBarras,
  nombre: `Producto ${codigoBarras}`,
  marca: "Marca",
  nutriScore: "b",
});

function detalleProducto(codigoBarras) {
  return {
    codigoBarras,
    nombre: "Agua mineral",
    marcas: "Villa del Sur",
    imagenUrl: "",
    nutriScore: "a",
    ecoScore: "b",
    grupoNova: "1",
    ingredientes: "agua, sales minerales",
    nutrientes: {
      energia: 0, energiaKcal: 0, grasa: 0, grasaSaturada: null,
      grasaMonoinsaturada: null, grasaPoliinsaturada: null, grasaTrans: null,
      colesterol: null, carbohidratos: 0, azucares: null, fibra: null,
      proteina: 0, sal: 0, sodio: null, vitaminaA: null, vitaminaC: null,
      calcio: null, hierro: null,
    },
  };
}

// React mínimo: ranuras estables entre dibujos y efectos que se ejecutan una vez.
function crearReact() {
  const ranuras = [];
  const pendientes = [];
  let posicion = 0;

  const modulo = {
    useState(inicial) {
      const i = posicion++;
      if (!(i in ranuras)) ranuras[i] = inicial;
      return [ranuras[i], (valor) => {
        ranuras[i] = typeof valor === "function" ? valor(ranuras[i]) : valor;
      }];
    },
    useRef(inicial) {
      const i = posicion++;
      return (ranuras[i] ??= { current: inicial });
    },
    useCallback(funcion, deps) {
      const i = posicion++;
      const previo = ranuras[i];
      if (!previo || deps.some((dato, j) => dato !== previo.deps[j])) ranuras[i] = { deps, funcion };
      return ranuras[i].funcion;
    },
    useEffect(ejecutar, deps = []) {
      const i = posicion++;
      const previo = ranuras[i];
      if (previo && deps.every((dato, j) => dato === previo.deps[j])) return;
      pendientes.push(() => {
        previo?.limpiar?.();
        ranuras[i] = { deps, limpiar: ejecutar() };
      });
    },
  };

  // Dibuja, corre los efectos pendientes y vuelve a dibujar con el estado asentado.
  function asentar(funcion) {
    posicion = 0;
    funcion();
    pendientes.splice(0).forEach((ejecutar) => ejecutar());
    posicion = 0;
    return funcion();
  }

  return { modulo, asentar };
}

function prepararAuth() {
  const observadores = new Set();
  const cortes = [];
  const estado = { registros: [], ingresos: [], cerrado: false, alRegistrar: null, alIngresar: null };

  class ErrorDeAcceso extends Error {}

  function avisar(usuario) {
    for (const alCambiar of [...observadores]) alCambiar(usuario);
  }

  const modulo = {
    ErrorDeAcceso,
    observarSesion(alCambiar) {
      observadores.add(alCambiar);
      return () => {
        cortes.push(alCambiar);
        observadores.delete(alCambiar);
      };
    },
    async registrar(correo, clave, nombre) {
      estado.registros.push({ correo, clave, nombre });
      if (estado.alRegistrar) await estado.alRegistrar(correo, clave, nombre);
    },
    async ingresar(correo, clave) {
      estado.ingresos.push({ correo, clave });
      if (estado.alIngresar) await estado.alIngresar(correo, clave);
    },
    async cerrarSesion() {
      estado.cerrado = true;
      avisar(null);
    },
  };

  return { modulo, avisar, observadores, cortes, estado, ErrorDeAcceso };
}

// Firestore mínimo: documentos por ruta y suscripciones que reciben cada cambio.
function prepararFirestore() {
  const documentos = new Map();
  const escrituras = [];
  const suscripciones = [];

  const unir = (segmentos) => segmentos.join("/");
  const coleccionDe = (rutaDocumento) => rutaDocumento.split("/").slice(0, -1).join("/");

  function instantanea(rutaColeccion) {
    const docs = [];
    for (const [ruta, datos] of documentos) {
      const resto = ruta.startsWith(`${rutaColeccion}/`) ? ruta.slice(rutaColeccion.length + 1) : null;
      if (!resto || resto.includes("/")) continue;
      docs.push({ id: resto, data: () => ({ ...datos }) });
    }
    return { docs };
  }

  function avisar(rutaColeccion) {
    for (const suscripcion of suscripciones) {
      if (suscripcion.cortada || suscripcion.ruta !== rutaColeccion) continue;
      suscripcion.alCambiar(instantanea(rutaColeccion));
    }
  }

  return {
    modulo: {
      collection: (_db, ...segmentos) => ({ tipo: "coleccion", ruta: unir(segmentos) }),
      doc: (_db, ...segmentos) => ({ tipo: "documento", ruta: unir(segmentos) }),
      onSnapshot(referencia, alCambiar, alError) {
        const suscripcion = { ruta: referencia.ruta, alCambiar, alError, cortada: false };
        suscripciones.push(suscripcion);
        alCambiar(instantanea(referencia.ruta));
        return () => {
          suscripcion.cortada = true;
        };
      },
      async setDoc(referencia, datos) {
        escrituras.push({ tipo: "alta", ruta: referencia.ruta, datos: { ...datos } });
        documentos.set(referencia.ruta, { ...datos });
        avisar(coleccionDe(referencia.ruta));
      },
      async deleteDoc(referencia) {
        escrituras.push({ tipo: "baja", ruta: referencia.ruta });
        documentos.delete(referencia.ruta);
        avisar(coleccionDe(referencia.ruta));
      },
      async getDoc(referencia) {
        return {
          exists: () => documentos.has(referencia.ruta),
          id: referencia.ruta.split("/").pop(),
          data: () => ({ ...documentos.get(referencia.ruta) }),
        };
      },
    },
    escrituras,
    suscripciones,
    sembrar(ruta, datos) {
      documentos.set(ruta, { ...datos });
    },
  };
}

function prepararApp() {
  const react = crearReact();
  const auth = prepararAuth();
  const firestore = prepararFirestore();
  const rutas = [];
  const parametros = {};
  const consultasDeFicha = [];
  // Cada confirmación que la app le pide al sistema queda guardada para poder responderla.
  const alertas = [];

  const errores = cargar("utils/errores.ts");
  const servicio = cargar("services/favoritos.ts", {
    "firebase/firestore": firestore.modulo,
    "@/services/firebase": { db: {}, auth: {}, firebaseConfigurado: true },
  });

  const dependenciasDeCuenta = {
    react: react.modulo,
    "@/services/auth": auth.modulo,
    "@/services/favoritos": servicio,
    "@/utils/errores": errores,
  };
  const { useSesion } = cargar("hooks/useSesion.ts", dependenciasDeCuenta);
  const { useFavoritos } = cargar("hooks/useFavoritos.ts", dependenciasDeCuenta);

  const navegacion = {
    push: (ruta) => rutas.push(ruta),
    replace: (ruta) => rutas.push(ruta),
    back() {},
    canGoBack: () => false,
  };

  const expoRouter = {
    useRouter: () => navegacion,
    useLocalSearchParams: () => parametros,
    Stack: { Screen: "Pantalla" },
  };

  const reactNative = {
    ActivityIndicator: "Indicador", FlatList: "Lista", Pressable: "Boton",
    Text: "Texto", View: "Vista", Image: "Imagen", ScrollView: "Scroll",
    TextInput: "Campo", Platform: { OS: "android" },
    StyleSheet: { create: (estilos) => estilos },
    Alert: {
      alert: (titulo, mensaje, botones) => alertas.push({ titulo, mensaje, botones }),
    },
  };

  const jsx = require("react/jsx-runtime");
  const moduloRutas = cargar("constants/rutas.ts", { "expo-router": {} });

  const listado = cargar("components/ListadoProductos.tsx", {
    "react/jsx-runtime": jsx,
    "@/components/ListadoVacio": "ListadoVacio",
    "@/components/TarjetaProducto": { __esModule: true, default: "TarjetaProducto" },
    "@/components/HamburguesaCargando": "HamburguesaCargando",
    "react-native": reactNative,
  }).default;

  const moduloAcceso = cargar("app/acceso.tsx", {
    "react/jsx-runtime": jsx,
    react: react.modulo,
    "react-native": reactNative,
    "react-native-safe-area-context": { SafeAreaView: "AreaSegura" },
    "expo-router": expoRouter,
    "@expo/vector-icons/FontAwesome": "Icono",
    "@/hooks/useSesion": { useSesion },
    "@/services/auth": auth.modulo,
    "@/constants/rutas": moduloRutas,
  });

  const pestana = cargar("app/(tabs)/favoritos.tsx", {
    "react/jsx-runtime": jsx,
    react: react.modulo,
    "react-native": reactNative,
    "react-native-safe-area-context": { SafeAreaView: "AreaSegura" },
    "expo-router": expoRouter,
    "@expo/vector-icons/FontAwesome": "Icono",
    "@/components/ListadoProductos": listado,
    "@/components/TarjetaProducto": { __esModule: true, default: "TarjetaProducto" },
    "@/hooks/useSesion": { useSesion },
    "@/hooks/useFavoritos": { useFavoritos },
    "@/services/auth": auth.modulo,
    "@/services/favoritos": servicio,
    "@/app/acceso": moduloAcceso,
  }).default;

  const ficha = cargar("app/fichas/[id].tsx", {
    "react/jsx-runtime": jsx,
    react: react.modulo,
    "react-native": reactNative,
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    },
    "expo-router": expoRouter,
    "@expo/vector-icons/FontAwesome": "Icono",
    "@/app/acceso": moduloAcceso,
    "@/hooks/useSesion": { useSesion },
    "@/hooks/useFavoritos": { useFavoritos },
    "@/services/favoritos": servicio,
    "@/services/openFoodFacts": {
      fetchProductoPorCodigo: (codigo) => new Promise((resolver) => {
        consultasDeFicha.push({
          codigo,
          responder: () => resolver({ encontrado: true, producto: detalleProducto(codigo) }),
        });
      }),
    },
    "@/utils/errores": errores,
    "@/transformers/openFoodFactsTransformer": cargar("transformers/openFoodFactsTransformer.ts"),
    "@/constants/scores": cargar("constants/scores.ts"),
  }).default;

  function dibujarCuenta() {
    return react.asentar(() => {
      const sesion = useSesion();
      return { sesion, favoritos: useFavoritos(sesion.usuario ? sesion.usuario.uid : null) };
    });
  }

  return {
    auth,
    firestore,
    rutas,
    parametros,
    alertas,
    servicio,
    sembrar: (ruta, datos) => firestore.sembrar(ruta, datos),
    ids: (lista) => Array.from(lista, (favorito) => favorito.id),
    dibujarCuenta,
    dibujarPestana: () => resumen(react.asentar(() => pestana())),
    dibujarListado: (props) => resumen(react.asentar(() => listado(props))),
    dibujarFicha: () => resumen(react.asentar(() => ficha())),
    dibujarAcceso: () => resumen(react.asentar(() => moduloAcceso.default())),
    responderProducto() {
      consultasDeFicha.splice(0).forEach((consulta) => consulta.responder());
    },
    iconoDelCorazon(arbol) {
      const corazon = elementos(arbol).find(
        (parte) => parte.type === "Icono" && /^heart/.test(String(parte.props.name))
      );
      return corazon ? corazon.props.name : null;
    },
    botonDelCorazon(arbol) {
      return elementos(arbol).find(
        (parte) =>
          parte.type === "Boton" &&
          elementos(parte).some(
            (hijo) => hijo.type === "Icono" && /^heart/.test(String(hijo.props.name))
          )
      );
    },
  };
}

test("sin sesión no se lee ni se escribe nada de los favoritos", async () => {
  const app = prepararApp();
  app.dibujarCuenta();
  app.auth.avisar(null);
  const cuenta = app.dibujarCuenta();

  assert.equal(app.firestore.suscripciones.length, 0);
  assert.equal(app.firestore.escrituras.length, 0);
  assert.deepEqual(app.ids(cuenta.favoritos.items), []);
  assert.equal(cuenta.favoritos.esFavorito(CODIGO), false);

  const guardado = await cuenta.favoritos.alternar(producto(CODIGO));
  assert.equal(guardado, false);
  assert.equal(app.firestore.escrituras.length, 0);
  assert.equal(app.firestore.suscripciones.length, 0);
});

test("con sesión, la lista son los documentos de la cuenta y sigue una alta y una baja", async () => {
  const app = prepararApp();
  app.sembrar(`users/uid1/favoritos/${CODIGO}`, { nombre: "Agua mineral", marca: "Villa", nutriScore: "a" });

  app.dibujarCuenta();
  app.auth.avisar(USUARIO);
  let cuenta = app.dibujarCuenta();

  assert.equal(app.firestore.suscripciones.length, 1);
  assert.equal(app.firestore.suscripciones[0].ruta, "users/uid1/favoritos");
  assert.deepEqual(app.ids(cuenta.favoritos.items), [CODIGO]);
  assert.equal(cuenta.favoritos.esFavorito(CODIGO), true);
  assert.equal(cuenta.favoritos.esFavorito(OTRO_CODIGO), false);

  await cuenta.favoritos.alternar(producto(OTRO_CODIGO));
  cuenta = app.dibujarCuenta();
  assert.deepEqual(app.ids(cuenta.favoritos.items), [CODIGO, OTRO_CODIGO]);
  assert.equal(app.firestore.escrituras[0].tipo, "alta");
  assert.equal(app.firestore.escrituras[0].ruta, `users/uid1/favoritos/${OTRO_CODIGO}`);
  assert.equal(cuenta.favoritos.esFavorito(OTRO_CODIGO), true);

  await cuenta.favoritos.alternar(producto(CODIGO));
  cuenta = app.dibujarCuenta();
  assert.deepEqual(app.ids(cuenta.favoritos.items), [OTRO_CODIGO]);
  assert.equal(app.firestore.escrituras[1].tipo, "baja");
  assert.equal(app.firestore.escrituras[1].ruta, `users/uid1/favoritos/${CODIGO}`);
  assert.equal(cuenta.favoritos.esFavorito(CODIGO), false);
});

test("al cerrar sesión se corta la suscripción y la lista queda vacía", async () => {
  const app = prepararApp();
  app.sembrar(`users/uid1/favoritos/${CODIGO}`, { nombre: "Agua mineral", marca: "Villa", nutriScore: "a" });

  app.dibujarCuenta();
  app.auth.avisar(USUARIO);
  let cuenta = app.dibujarCuenta();
  assert.deepEqual(app.ids(cuenta.favoritos.items), [CODIGO]);

  app.auth.avisar(null);
  cuenta = app.dibujarCuenta();

  assert.equal(app.firestore.suscripciones[0].cortada, true);
  assert.deepEqual(app.ids(cuenta.favoritos.items), []);
  assert.equal(cuenta.favoritos.esFavorito(CODIGO), false);

  const guardado = await cuenta.favoritos.alternar(producto(CODIGO));
  assert.equal(guardado, false);
  assert.equal(app.firestore.escrituras.length, 0);
});

test("el corazón de la ficha coincide con la lista y se actualiza solo", async () => {
  const app = prepararApp();
  app.sembrar(`users/uid1/favoritos/${CODIGO}`, { nombre: "Agua mineral", marca: "Villa", nutriScore: "a" });
  app.parametros.id = CODIGO;

  app.dibujarFicha();
  app.auth.avisar(USUARIO);
  app.dibujarFicha();
  app.responderProducto();
  await esperarRespuesta();

  const conFavorito = app.dibujarFicha();
  assert.equal(app.iconoDelCorazon(conFavorito.arbol), "heart");

  app.botonDelCorazon(conFavorito.arbol).props.onPress();
  await esperarRespuesta();

  const sinFavorito = app.dibujarFicha();
  assert.equal(app.iconoDelCorazon(sinFavorito.arbol), "heart-o");
  assert.equal(app.firestore.escrituras.at(-1).tipo, "baja");
  assert.equal(app.firestore.escrituras.at(-1).ruta, `users/uid1/favoritos/${CODIGO}`);
});

test("sin sesión, el corazón de la ficha lleva al acceso y no guarda nada", async () => {
  const app = prepararApp();
  app.parametros.id = CODIGO;

  app.dibujarFicha();
  app.auth.avisar(null);
  app.dibujarFicha();
  app.responderProducto();
  await esperarRespuesta();

  const vista = app.dibujarFicha();
  assert.equal(app.iconoDelCorazon(vista.arbol), "heart-o");

  app.botonDelCorazon(vista.arbol).props.onPress();

  assert.equal(app.rutas.length, 1);
  assert.equal(app.rutas[0].pathname, "/acceso");
  assert.equal(app.firestore.escrituras.length, 0);
  assert.equal(app.firestore.suscripciones.length, 0);
});

test("sin sesión, la pestaña de favoritos explica que hace falta una cuenta", async () => {
  const app = prepararApp();
  app.dibujarPestana();
  app.auth.avisar(null);
  const vista = app.dibujarPestana();

  assert.ok(vista.textos.some((texto) => texto.includes("cuenta")));
  assert.equal(vista.listas.length, 0);

  const ingresar = vista.botones.find((boton) => boton.props.accessibilityLabel === "Ingresar");
  const registrar = vista.botones.find((boton) => boton.props.accessibilityLabel === "Crear cuenta");
  assert.ok(ingresar);
  assert.ok(registrar);

  registrar.props.onPress();
  assert.equal(app.rutas[0].pathname, "/acceso");
  assert.equal(app.rutas[0].params.modo, "registro");

  assert.equal(app.firestore.suscripciones.length, 0);
  assert.equal(app.firestore.escrituras.length, 0);
});

test("con sesión, la pestaña muestra los favoritos con las tarjetas de la app", async () => {
  const app = prepararApp();
  app.sembrar(`users/uid1/favoritos/${CODIGO}`, { nombre: "Agua mineral", marca: "Villa", nutriScore: "a" });
  app.sembrar(`users/uid1/favoritos/${OTRO_CODIGO}`, { nombre: "Yerba mate", marca: "Playadito", nutriScore: "c" });

  app.dibujarPestana();
  app.auth.avisar(USUARIO);
  const vista = app.dibujarPestana();

  const componente = elementos(vista.arbol).find((parte) => typeof parte.type === "function");
  assert.ok(componente, "la pestaña usa el listado de productos de la app");

  const listado = app.dibujarListado(componente.props);
  assert.equal(listado.listas.length, 1);
  const lista = listado.listas[0];
  assert.deepEqual(Array.from(lista.props.data, (favorito) => favorito.id), [CODIGO, OTRO_CODIGO]);

  const tarjeta = lista.props.renderItem({ item: lista.props.data[0] });
  assert.equal(tarjeta.type, "TarjetaProducto");
  assert.equal(tarjeta.props.producto.id, CODIGO);

  const salir = vista.botones.find((boton) => boton.props.accessibilityLabel === "Cerrar sesión");
  assert.ok(salir);
  salir.props.onPress();
  await esperarRespuesta();

  assert.equal(app.auth.estado.cerrado, true);
  assert.ok(app.dibujarPestana().textos.some((texto) => texto.includes("cuenta")));
});

test("con sesión, la pestaña deja quitar un favorito pidiendo confirmación", async () => {
  const app = prepararApp();
  app.sembrar(`users/uid1/favoritos/${CODIGO}`, { nombre: "Agua mineral", marca: "Villa", nutriScore: "a" });
  app.sembrar(`users/uid1/favoritos/${OTRO_CODIGO}`, { nombre: "Yerba mate", marca: "Playadito", nutriScore: "c" });

  app.dibujarPestana();
  app.auth.avisar(USUARIO);
  const vista = app.dibujarPestana();

  const editar = vista.botones.find((boton) => boton.props.accessibilityLabel === "editar");
  assert.ok(editar, "la barra ofrece editar cuando hay favoritos");
  assert.equal(vista.textos.includes("listo"), false);
  assert.deepEqual(app.alertas, []);

  editar.props.onPress();
  const enEdicion = app.dibujarPestana();
  assert.ok(enEdicion.textos.includes("listo"));
  assert.equal(
    enEdicion.botones.some((boton) => boton.props.accessibilityLabel === "editar"),
    false
  );

  const lista = enEdicion.listas[0];
  assert.deepEqual(Array.from(lista.props.data, (favorito) => favorito.id), [CODIGO, OTRO_CODIGO]);

  const fila = lista.props.renderItem({ item: lista.props.data[0] });
  const quitar = elementos(fila).find(
    (parte) => parte.type === "Boton" && /^Quitar /.test(String(parte.props.accessibilityLabel))
  );
  assert.ok(quitar, "cada tarjeta ofrece quitarla");

  quitar.props.onPress();
  assert.equal(app.alertas.length, 1, "antes de borrar pide confirmación");
  assert.equal(app.firestore.escrituras.length, 0);

  const confirmacion = app.alertas[0];
  assert.ok(confirmacion.botones.some((boton) => boton.style === "cancel"));
  const confirmar = confirmacion.botones.find((boton) => boton.style === "destructive");
  assert.ok(confirmar, "la confirmación ofrece borrar");

  confirmar.onPress();
  await esperarRespuesta();

  assert.equal(app.firestore.escrituras.at(-1).tipo, "baja");
  assert.equal(app.firestore.escrituras.at(-1).ruta, `users/uid1/favoritos/${CODIGO}`);

  const despues = app.dibujarPestana();
  assert.deepEqual(
    Array.from(despues.listas[0].props.data, (favorito) => favorito.id),
    [OTRO_CODIGO]
  );
});

test("la pestaña no ofrece editar sin sesión ni sin favoritos", async () => {
  const sinSesion = prepararApp();
  sinSesion.dibujarPestana();
  sinSesion.auth.avisar(null);
  const vista = sinSesion.dibujarPestana();
  assert.equal(
    vista.botones.some((boton) => boton.props.accessibilityLabel === "editar"),
    false
  );

  const sinFavoritos = prepararApp();
  sinFavoritos.dibujarPestana();
  sinFavoritos.auth.avisar(USUARIO);
  const vacia = sinFavoritos.dibujarPestana();
  assert.equal(
    vacia.botones.some((boton) => boton.props.accessibilityLabel === "editar"),
    false
  );
  assert.deepEqual(sinFavoritos.alertas, []);
});

test("el acceso avisa mientras espera y muestra el error del servicio", async () => {
  const app = prepararApp();
  app.parametros.modo = "registro";

  app.dibujarAcceso();
  app.auth.avisar(null);
  const inicial = app.dibujarAcceso();

  const correo = inicial.campos.find((campo) => campo.props.placeholder === "Correo electrónico");
  const clave = inicial.campos.find((campo) => campo.props.placeholder === "Contraseña");
  const nombre = inicial.campos.find((campo) => campo.props.placeholder === "Tu nombre");
  correo.props.onChangeText("nico@ejemplo.com");
  clave.props.onChangeText("secreto1");
  nombre.props.onChangeText("Nico");

  let pendiente;
  app.auth.estado.alRegistrar = () => new Promise((_resolver, rechazar) => {
    pendiente = { rechazar };
  });

  app.dibujarAcceso().botones
    .find((boton) => boton.props.accessibilityLabel === "Crear cuenta")
    .props.onPress();

  const esperando = app.dibujarAcceso();
  assert.equal(esperando.indicadores.length, 1);
  assert.deepEqual(app.auth.estado.registros.at(-1), {
    correo: "nico@ejemplo.com", clave: "secreto1", nombre: "Nico",
  });

  pendiente.rechazar(new app.auth.ErrorDeAcceso("Ese correo ya tiene una cuenta. Probá ingresar."));
  await esperarRespuesta();

  const conError = app.dibujarAcceso();
  assert.ok(conError.textos.includes("Ese correo ya tiene una cuenta. Probá ingresar."));
  assert.equal(conError.indicadores.length, 0);
  assert.equal(app.rutas.length, 0);
});

test("con sesión, el acceso muestra la cuenta y permite cerrar sesión", async () => {
  const app = prepararApp();
  app.dibujarAcceso();
  app.auth.avisar(USUARIO);
  const vista = app.dibujarAcceso();

  assert.ok(vista.textos.includes("nico@ejemplo.com"));
  const salir = vista.botones.find((boton) => boton.props.accessibilityLabel === "Cerrar sesión");
  assert.ok(salir);

  salir.props.onPress();
  await esperarRespuesta();
  assert.equal(app.auth.estado.cerrado, true);
});
