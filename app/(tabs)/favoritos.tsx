import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { rutaDeAcceso } from "@/app/acceso";
import ListadoProductos from "@/components/ListadoProductos";
import { useFavoritos } from "@/hooks/useFavoritos";
import { useSesion } from "@/hooks/useSesion";
import { cerrarSesion } from "@/services/auth";

export default function PantallaFavoritos() {
  const navegacion = useRouter();
  const { usuario, cargando: cargandoSesion } = useSesion();
  const { items, cargando, error } = useFavoritos(usuario ? usuario.uid : null);

  function salir() {
    cerrarSesion().catch(() => {
      // Si falla, la sesión sigue abierta y la pantalla no cambia.
    });
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.barraSeccion}>
          <Text style={styles.barraSeccionText}>Favoritos</Text>
          {usuario && <Text style={styles.conteoFavs}>{items.length} items</Text>}
        </View>

        {cargandoSesion ? (
          <View style={styles.centrado}>
            <ActivityIndicator size="large" color="#2a7f9e" />
            <Text style={styles.cargandoTexto}>cargando tu cuenta...</Text>
          </View>
        ) : usuario ? (
          <ListadoProductos
            items={items}
            cargando={cargando}
            cargandoMas={false}
            error={error}
            errorMas={null}
            cargarMas={() => {}}
            hayMas={false}
          />
        ) : (
          <View style={styles.bloqueAcceso}>
            <FontAwesome name="heart-o" size={40} color="#2a7f9e" />
            <Text style={styles.accesoTitulo}>Necesitás una cuenta</Text>
            <Text style={styles.accesoTexto}>
              Los favoritos se guardan en tu cuenta. Entrá o creá una cuenta para verlos y
              conservarlos en tus dispositivos.
            </Text>

            <Pressable
              style={styles.botonPrincipal}
              onPress={() => navegacion.push(rutaDeAcceso("ingresar"))}
              accessibilityRole="button"
              accessibilityLabel="Ingresar"
            >
              <Text style={styles.botonPrincipalTexto}>Ingresar</Text>
            </Pressable>

            <Pressable
              style={styles.botonSecundario}
              onPress={() => navegacion.push(rutaDeAcceso("registro"))}
              accessibilityRole="button"
              accessibilityLabel="Crear cuenta"
            >
              <Text style={styles.botonSecundarioTexto}>Crear cuenta</Text>
            </Pressable>
          </View>
        )}

        {usuario && !cargandoSesion && (
          <View style={styles.pieCuenta}>
            <Text style={styles.correoCuenta} numberOfLines={1}>
              {usuario.correo}
            </Text>
            <Pressable
              onPress={salir}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              hitSlop={8}
            >
              <Text style={styles.textoSalir}>Cerrar sesión</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#1a1a1a",
  },
  container: {
    flex: 1,
    paddingBottom: 10,
    backgroundColor: "#f4f4f4",
  },
  barraSeccion: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2a7f9e",
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
  },
  barraSeccionText: {
    fontSize: 24,
    fontWeight: "700",
    color: "#fff",
    flex: 1,
  },
  conteoFavs: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    marginRight: 12,
    fontWeight: "600",
  },
  centrado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  cargandoTexto: {
    fontSize: 15,
    color: "#666",
  },
  bloqueAcceso: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    alignItems: "center",
    gap: 12,
  },
  accesoTitulo: {
    fontSize: 20,
    fontWeight: "800",
    color: "#222",
    textAlign: "center",
  },
  accesoTexto: {
    fontSize: 15,
    lineHeight: 21,
    color: "#555",
    textAlign: "center",
  },
  botonPrincipal: {
    alignSelf: "stretch",
    backgroundColor: "#2a7f9e",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  botonPrincipalTexto: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
  botonSecundario: {
    alignSelf: "stretch",
    borderWidth: 1,
    borderColor: "#2a7f9e",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  botonSecundarioTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: "#2a7f9e",
  },
  pieCuenta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  correoCuenta: {
    flex: 1,
    fontSize: 13,
    color: "#666",
  },
  textoSalir: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2a7f9e",
  },
});
