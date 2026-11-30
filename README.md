# Food

Aplicación de Taller de Nuevas Tecnologías, cursada 2026. Permite consultar productos alimenticios de Open Food Facts desde el teléfono.

## Funciones actuales

- Explorar categorías, marcas y etiquetas.
- Buscar productos a partir de esas opciones.
- Consultar un código de barras con la cámara o ingresarlo manualmente.
- Abrir la ficha con imagen, ingredientes e información nutricional.
- Registrarse, ingresar y cerrar sesión con correo y contraseña.
- Guardar favoritos en la cuenta, compartidos entre dispositivos.
- Ver en el dispositivo el historial de productos consultados.

Los nombres de categorías, marcas y etiquetas se definen en la aplicación. Los productos y sus fichas se consultan en la API; no hay un catálogo local de productos.

**La versión está en preparación para el final.** El acceso usa Firebase Authentication con correo y contraseña, y la sesión sigue abierta al reiniciar la aplicación. Los favoritos se guardan por cuenta en Cloud Firestore, en `users/{uid}/favoritos`, con las reglas de `firestore.rules`: la lista y el corazón de la ficha se actualizan solos cuando cambian, sin recargar. Sin sesión, Inicio, la búsqueda y la ficha siguen funcionando; la pestaña de Favoritos pide una cuenta.

## Puesta en marcha

Los pasos completos están en [PUESTA EN MARCHA.md](PUESTA EN MARCHA.md): instalar Node.js y Expo Go, crear el proyecto propio de Firebase, completar las seis variables `EXPO_PUBLIC_FIREBASE_*` de `env.example`, publicar las reglas de Firestore y ejecutar la aplicación.

Sin esa configuración la aplicación abre, pero el acceso y los favoritos no funcionan. Los productos se consultan en la API pública de Open Food Facts, que no necesita clave, y hace falta conexión a internet para cargarlos. Cada persona usa su propio proyecto de Firebase, sin cuentas ni claves de otra persona.

## Organización

```text
app/            pantallas y rutas de Expo Router
components/     tarjetas, listados y escáner
hooks/          consultas, sesión y estado de las listas
services/       acceso a la API, la sesión y los favoritos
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

`npm test` usa `node --test` para probar el escáner, la búsqueda, los filtros, la paginación, los reintentos contra la API, el acceso y los favoritos. Las pruebas simulan Firebase: no necesitan red ni un proyecto real. Se ejecutaron con Node.js 24.18.0 y no reemplazan la comprobación en el teléfono.

## Comprobación en dos dispositivos

La [comprobación rápida de la guía](PUESTA%20EN%20MARCHA.md#7-comprobación-rápida) muestra cómo probar el acceso, la lista y el corazón de la ficha con la misma cuenta en dos dispositivos.
