// Registro, ingreso y cierre de sesión con correo y contraseña.
import FontAwesome from "@expo/vector-icons/FontAwesome";
import type { Href } from "expo-router";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { armarRuta, RUTAS } from "@/constants/rutas";
import { useSesion } from "@/hooks/useSesion";
import { cerrarSesion, ErrorDeAcceso, ingresar, registrar } from "@/services/auth";

type Modo = "ingresar" | "registro";

const ERROR_GENERICO = "No se pudo completar el acceso. Volvé a intentar.";

// La ruta de acceso no está en RUTAS porque la pestaña la abre desde su propio bloque.
export function rutaDeAcceso(modo: Modo): Href {
  return { pathname: "/acceso", params: { modo } } as Href;
}

export default function PantallaAcceso() {
  const { modo: modoPedido } = useLocalSearchParams<{ modo?: string }>();
  const { usuario, cargando } = useSesion();
  const navegacion = useRouter();

  const [modo, setModo] = useState<Modo>(modoPedido === "registro" ? "registro" : "ingresar");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    if (enviando) return;

    setEnviando(true);
    setError(null);

    try {
      if (modo === "registro") await registrar(correo, clave, nombre);
      else await ingresar(correo, clave);

      if (navegacion.canGoBack()) navegacion.back();
      else navegacion.replace(armarRuta(RUTAS.FAVORITOS));
    } catch (e) {
      setError(e instanceof ErrorDeAcceso ? e.message : ERROR_GENERICO);
    } finally {
      setEnviando(false);
    }
  }

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError(null);
  }

  function salir() {
    cerrarSesion().catch(() => {
      // Si falla, la sesión sigue abierta y la pantalla no cambia.
    });
  }

  if (cargando) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <Stack.Screen options={opcionesDePantalla} />
        <View style={styles.centrado}>
          <ActivityIndicator size="large" color="#2a7f9e" />
          <Text style={styles.cargandoTexto}>cargando tu cuenta...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (usuario) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <Stack.Screen options={opcionesDePantalla} />
        <ScrollView contentContainerStyle={styles.contenido}>
          <View style={styles.tarjeta}>
            <FontAwesome name="user-circle" size={44} color="#2a7f9e" />
            <Text style={styles.tituloTarjeta}>Sesión abierta</Text>
            {usuario.nombre ? <Text style={styles.nombreCuenta}>{usuario.nombre}</Text> : null}
            <Text style={styles.correoCuenta}>{usuario.correo}</Text>
            <Text style={styles.textoAyuda}>
              Tus favoritos quedan guardados en esta cuenta.
            </Text>

            <Pressable
              style={styles.botonSecundario}
              onPress={salir}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
            >
              <Text style={styles.botonSecundarioTexto}>Cerrar sesión</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <Stack.Screen options={opcionesDePantalla} />
      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={styles.tarjeta}>
          <FontAwesome name="heart" size={36} color="#2a7f9e" />
          <Text style={styles.tituloTarjeta}>
            {modo === "registro" ? "Creá tu cuenta" : "Entrá a tu cuenta"}
          </Text>
          <Text style={styles.textoAyuda}>
            Los favoritos se guardan en tu cuenta y se sincronizan en todos tus dispositivos.
          </Text>

          <Text style={styles.etiqueta}>Correo</Text>
          <TextInput
            style={styles.input}
            placeholder="Correo electrónico"
            placeholderTextColor="#999"
            value={correo}
            onChangeText={setCorreo}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            keyboardAppearance="dark"
          />

          <Text style={styles.etiqueta}>Contraseña</Text>
          <TextInput
            style={styles.input}
            placeholder="Contraseña"
            placeholderTextColor="#999"
            value={clave}
            onChangeText={setClave}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            keyboardAppearance="dark"
          />

          {modo === "registro" && (
            <>
              <Text style={styles.etiqueta}>Nombre</Text>
              <TextInput
                style={styles.input}
                placeholder="Tu nombre"
                placeholderTextColor="#999"
                value={nombre}
                onChangeText={setNombre}
                autoCapitalize="words"
                keyboardAppearance="dark"
              />
            </>
          )}

          {error !== null && <Text style={styles.error}>{error}</Text>}

          <Pressable
            style={[styles.botonPrincipal, enviando && styles.botonDeshabilitado]}
            onPress={enviar}
            disabled={enviando}
            accessibilityRole="button"
            accessibilityLabel={modo === "registro" ? "Crear cuenta" : "Ingresar"}
          >
            {enviando ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.botonPrincipalTexto}>
                {modo === "registro" ? "Crear cuenta" : "Ingresar"}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.botonCambio}
            onPress={() => cambiarModo(modo === "registro" ? "ingresar" : "registro")}
            accessibilityRole="button"
            accessibilityLabel={modo === "registro" ? "Ya tengo cuenta" : "Quiero registrarme"}
          >
            <Text style={styles.botonCambioTexto}>
              {modo === "registro" ? "Ya tengo cuenta" : "Quiero registrarme"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const opcionesDePantalla = {
  title: "Acceso",
  headerStyle: { backgroundColor: "#1a1a1a" },
  headerTintColor: "#fff",
} as const;

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#1a1a1a",
  },
  centrado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  cargandoTexto: {
    fontSize: 15,
    color: "#999",
  },
  contenido: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  tarjeta: {
    backgroundColor: "#f4f4f4",
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  tituloTarjeta: {
    fontSize: 22,
    fontWeight: "800",
    color: "#222",
  },
  nombreCuenta: {
    fontSize: 17,
    fontWeight: "700",
    color: "#222",
  },
  correoCuenta: {
    fontSize: 15,
    color: "#555",
  },
  textoAyuda: {
    fontSize: 14,
    lineHeight: 20,
    color: "#555",
  },
  etiqueta: {
    fontSize: 13,
    fontWeight: "700",
    color: "#444",
    marginTop: 4,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ddd",
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#222",
  },
  error: {
    fontSize: 14,
    fontWeight: "600",
    color: "#cc0000",
  },
  botonPrincipal: {
    backgroundColor: "#2a7f9e",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
    minHeight: 48,
    justifyContent: "center",
  },
  botonDeshabilitado: {
    opacity: 0.6,
  },
  botonPrincipalTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  botonSecundario: {
    borderWidth: 1,
    borderColor: "#2a7f9e",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 6,
  },
  botonSecundarioTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2a7f9e",
  },
  botonCambio: {
    alignItems: "center",
    paddingVertical: 8,
  },
  botonCambioTexto: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2a7f9e",
  },
});
