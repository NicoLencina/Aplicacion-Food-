# Consulta de productos en Open Food Facts

La aplicación consulta productos por código de barras y listas por categoría, marca o etiqueta. El acceso está concentrado en `services/openFoodFacts.ts`.

## Recorrido de los datos

1. La pantalla o su función de consulta solicita un producto o una página.
2. El servicio arma la URL y pide solo los campos que necesita la aplicación.
3. `transformers/openFoodFactsTransformer.ts` convierte la respuesta en los tipos de la aplicación.
4. El listado muestra tarjetas y la ficha presenta el detalle.

Los datos de `data/` definen las opciones de navegación y sus etiquetas de Open Food Facts. No contienen productos de ejemplo.

## Consultas

- `fetchProductoPorCodigo(codigo)`: consulta el detalle y devuelve si se encontró el producto.
- `buscarProductos(params)`: consulta por `categories_tags`, `brands_tags` o `labels_tags`, con página y cantidad de resultados.
- `useProductos`: consulta y acumula páginas para categorías, marcas y etiquetas, con veinte productos por página.
- `useBusquedaProductos`: espera una pausa de escritura, resuelve el texto contra las opciones locales y consulta páginas de diez productos.

La búsqueda de texto no busca cualquier nombre de producto: selecciona una marca, categoría o etiqueta del catálogo de opciones de la aplicación.

## Datos faltantes e idioma

Para nombres e ingredientes se prioriza el texto en español, luego en inglés y finalmente el campo genérico.

Los nutrientes ausentes se representan con `null`, no con cero. Los ingredientes ausentes llegan como texto vacío para que la ficha muestre su aviso. Las clasificaciones sin datos usan `?`.

La limpieza de ingredientes quita guiones bajos, ajusta espacios y cambia mayúsculas y minúsculas. No traduce el contenido.

## Filtros de categorías

La pantalla de categorías consulta productos asociados a Argentina. Después aplica reglas adicionales a bebidas y snacks: excluye ciertas etiquetas y ordena primero los productos con etiquetas afines. Las otras categorías no tienen esas reglas adicionales.

Estos filtros actúan sobre los resultados recibidos; no modifican los datos del servicio.

## Errores y límites actuales

El servicio tiene un tiempo máximo de ocho segundos por intento y hasta cuatro intentos; no reintenta las respuestas HTTP 404. Los mensajes para el usuario se resuelven en `utils/errores.ts`.

El fin de la paginación se calcula con la página pedida y el total de la API, antes de los filtros de la aplicación. Si una página viene vacía desde la API, el listado deja de pedir más. Si la aplicación descartó todos los productos de una página pero quedan páginas, se puede tocar **Cargar más productos**. Si falla una página siguiente, la lista conserva lo cargado y **Reintentar** vuelve a pedir esa misma página.
