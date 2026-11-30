# Puesta en marcha

Esta guía deja la aplicación funcionando en un teléfono con **tu propio** proyecto de Firebase. No necesitás ninguna cuenta ni clave de otra persona.

## 1. Qué necesitás

- **Node.js 24.12.0 o superior** y npm. Se probó con Node.js 24.18.0.
- Un **teléfono** con **Expo Go** para **SDK 54**. En Android, el Expo Go de la tienda puede no ser SDK 54: bajá la versión que corresponde desde `https://expo.dev/go`. En iPhone, el Expo Go de la App Store solo mantiene el SDK más nuevo, así que si no abre el proyecto hay que usar el build de SDK 54.
- Una cuenta de Google para crear el proyecto de Firebase.
- El teléfono y la computadora en la **misma red Wi-Fi**.

## 2. Descargar e instalar

```bash
git clone https://github.com/NicoLencina/Aplicacion-Food-.git
cd Aplicacion-Food-
npm install
```

## 3. Crear el proyecto de Firebase

1. Entrá a la consola de Firebase y creá un proyecto nuevo.
2. Dentro del proyecto, agregá una **aplicación web** (el ícono `</>`). No hace falta una app de Android ni de iOS: la aplicación se conecta con el SDK web.
3. Copiá los datos de configuración que muestra la consola. Son seis: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` y `appId`.
4. En **Authentication**, activá el método de acceso **Correo electrónico/contraseña**. Sin este paso, el registro y el ingreso fallan.
5. En **Firestore Database**, creá la base. Empezá en modo producción: las reglas del paso 5 son las que dan los permisos.

## 4. Configurar el entorno

En la raíz del proyecto:

```bash
cp env.example .env
```

Completá cada variable con el valor que copiaste en el paso 3:

```
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

Estos datos son públicos: viajan dentro de la aplicación y no son un secreto. Lo que protege los favoritos son las reglas de Firestore. El archivo `.env` **no se versiona**; el que sí se versiona es `env.example`, para que se sepa qué completar.

## 5. Publicar las reglas de Firestore

El repositorio incluye `firestore.rules`. Esas reglas permiten que cada persona lea y escriba **solo** sus propios favoritos.

Para subirlas, desde la consola de Firestore abrí la pestaña de reglas, pegá el contenido del archivo y publicá. Mientras no las publiques, la base rechaza las operaciones y la aplicación no puede guardar nada.

## 6. Ejecutar

```bash
npx expo start
```

Escaneá el código con Expo Go (Android) o con la cámara (iPhone). Si el teléfono no encuentra la computadora, verificá que estén en la misma red y que el firewall no bloquee el puerto 8081.

## 7. Comprobación rápida

1. Abrí la pestaña **Favoritos**: tiene que pedirte una cuenta.
2. Registrate con un correo y una contraseña de al menos seis caracteres.
3. Marcá dos productos con el corazón y entrá a Favoritos: tienen que aparecer.
4. Cerrá la aplicación y volvé a abrirla: la sesión y los favoritos siguen ahí.
5. Abrí la aplicación en un segundo dispositivo e ingresá con la misma cuenta: vas a ver los favoritos que ya guardaste.
6. Dejá abierta la lista de Favoritos en el primer dispositivo. Agregá un producto desde el segundo y después quitalo. Comprobá que aparece y desaparece sin recargar la lista.
7. Dejá abierta la ficha de ese producto en el primer dispositivo y repetí la prueba desde el segundo. El corazón tiene que marcarse y desmarcarse sin salir de la ficha.
8. Cerrá sesión y entrá con una cuenta nueva: no tiene que ver los favoritos de la anterior.

## 8. Problemas frecuentes

- **«Falta la configuración de Firebase»**: el archivo `.env` no existe, está en otra carpeta o le falta alguna de las seis variables. Después de editarlo, reiniciá `npx expo start`.
- **«El correo o la contraseña no coinciden»**: verificá que hayas activado el método de acceso por correo y contraseña en Authentication.
- **Los favoritos no se guardan y no hay mensaje claro**: las reglas de Firestore no están publicadas.
- **«La versión de Expo Go no es compatible»**: instalá el Expo Go de SDK 54 desde `https://expo.dev/go` (Android) o usá el build de SDK 54 (iPhone).
- **El teléfono no conecta**: revisá que la computadora y el teléfono estén en la misma red Wi-Fi; el aviso de `npx expo start` muestra la dirección que hay que usar.
