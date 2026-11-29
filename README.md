# Food

Aplicación de Taller de Nuevas Tecnologías, cursada 2026. Permite consultar productos alimenticios de Open Food Facts desde el teléfono.

## Funciones actuales

- Explorar categorías, marcas y etiquetas.
- Buscar productos a partir de esas opciones.
- Consultar un código de barras con la cámara o ingresarlo manualmente.
- Abrir la ficha con imagen, ingredientes e información nutricional.
- Guardar favoritos e historial en el dispositivo.

Los nombres de categorías, marcas y etiquetas se definen en la aplicación. Los productos y sus fichas se consultan en la API; no hay un catálogo local de productos.

**La versión está en preparación para el final.** Los favoritos todavía son locales: no requieren una cuenta ni se sincronizan entre dispositivos.

## Puesta en marcha

Se necesitan Node.js, npm y Expo Go en el teléfono, o un emulador compatible con Expo SDK 54.

```bash
git clone https://github.com/NicoLencina/Aplicacion-Food-.git
cd Aplicacion-Food-
npm install
npm start
```

Abrir el proyecto desde Expo Go con el código QR que muestra Expo. La cámara debe probarse en un dispositivo con cámara disponible.

La versión actual consulta la API pública de Open Food Facts y no necesita una clave de acceso. Hace falta conexión a internet para cargar productos. Todavía no hay servicios de autenticación o sincronización que configurar.

## Organización

```text
app/            pantallas y rutas de Expo Router
components/     tarjetas, listados y escáner
hooks/          consultas y estado de las listas
services/       acceso a la API y almacenamiento local
transformers/   conversión de las respuestas de la API
data/           categorías, marcas y etiquetas
constants/      rutas y colores de las clasificaciones
utils/          filtros, códigos de barras y mensajes de error
assets/         imágenes y recursos de la aplicación
```

Las pantallas usan los servicios para obtener datos y los componentes para mostrarlos. La transformación de las respuestas de Open Food Facts está separada del diseño de la ficha.

## Comprobaciones

```bash
npx tsc --noEmit
npm run lint
npm test
```

Estas comprobaciones revisan tipos, problemas de código y la unión de páginas de productos sin duplicados. Las pruebas usan Node.js y el compilador TypeScript del proyecto, sin dependencias adicionales. Se ejecutaron con Node.js 24.18.0. No reemplazan las pruebas en el teléfono.

## Pendientes del final

- Registro e inicio de sesión con un proveedor de autenticación.
- Favoritos por usuario, persistentes y sincronizados en tiempo real.
- Actualización automática de la lista y del corazón de la ficha desde otro dispositivo.
- Pruebas completas de búsqueda, escaneo, navegación y manejo de errores.
- Documento impreso con la descripción, las tecnologías elegidas y la configuración desde cero.

La configuración de los servicios elegidos debe permitir que otra persona cree su propio entorno, sin usar cuentas ni contraseñas del autor.
