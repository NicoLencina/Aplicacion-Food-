import FontAwesome from "@expo/vector-icons/FontAwesome";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import ListadoProductos from "@/components/ListadoProductos";
import ModalEscaner from "@/components/ModalEscaner";
import { armarRuta, RUTAS } from "@/constants/rutas";
import { useBusquedaProductos } from "@/hooks/useBusquedaProductos";
import type { TipoFiltro } from "@/utils/filtros";
import { rutaDelFiltro } from "@/utils/filtros";

const NOMBRE_TIPO: Record<TipoFiltro, string> = {
  marca: "Marca",
  categoria: "Categoría",
  etiqueta: "Etiqueta",
};

export default function PantallaBusqueda() {
  const [texto, setTexto] = useState("");
  const [escanerVisible, setEscanerVisible] = useState(false);
  const codigoPendienteRef = useRef<string | null>(null);

  const { items, match, cargando, cargandoMas, error, errorMas, cargarMas, hayMas } =
    useBusquedaProductos(texto);

  // La ficha debe abrirse sin el modal del escáner encima.
  useEffect(() => {
    if (escanerVisible || !codigoPendienteRef.current) return;

    const codigo = codigoPendienteRef.current;
    codigoPendienteRef.current = null;
    router.push(armarRuta(RUTAS.FICHA, { id: codigo }));
  }, [escanerVisible]);

  function handleVerProducto(codigo: string) {
    codigoPendienteRef.current = codigo;
    setEscanerVisible(false);
  }

  const hayTexto = texto.trim().length > 0;
  const sinCoincidencia = hayTexto && !match && !cargando;

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.container}>
        <View style={styles.encabezado}>
          <Text style={styles.titulo}>Buscar productos</Text>

          <View style={styles.filaInput}>
            <FontAwesome name="search" size={18} color="#888" />
            <TextInput
              style={styles.input}
              placeholder="marca, categoría o etiqueta"
              placeholderTextColor="#999"
              value={texto}
              onChangeText={setTexto}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              keyboardAppearance="dark"
            />

            {hayTexto && (
              <Pressable
                onPress={() => setTexto("")}
                hitSlop={8}
                accessibilityLabel="Limpiar búsqueda"
              >
                <FontAwesome name="times-circle" size={18} color="#888" />
              </Pressable>
            )}

            <Pressable
              style={styles.botonCamara}
              onPress={() => setEscanerVisible(true)}
              accessibilityLabel="Escanear código de barras"
            >
              <FontAwesome name="camera" size={20} color="#fff" />
            </Pressable>
          </View>

          {match && (
            <View style={styles.filaChip}>
              <View style={styles.chip}>
                <Text style={styles.chipTexto}>
                  {NOMBRE_TIPO[match.tipo]}: {match.nombre}
                </Text>
              </View>
              <Pressable onPress={() => router.push(rutaDelFiltro(match))}>
                <Text style={styles.verTodos}>Ver todos</Text>
              </Pressable>
            </View>
          )}
        </View>

        {!hayTexto && (
          <View style={styles.estadoVacio}>
            <FontAwesome name="search" size={40} color="#ccc" />
            <Text style={styles.estadoTitulo}>
              Buscá por marca, categoría o etiqueta
            </Text>
            <Text style={styles.estadoTexto}>
              Por ejemplo: Coca-Cola, bebidas, vegano
            </Text>
            <Text style={styles.estadoAyuda}>
              También podés escanear el código de barras con el botón de la
              cámara
            </Text>
          </View>
        )}

        {sinCoincidencia && (
          <View style={styles.estadoVacio}>
            <FontAwesome name="question-circle" size={40} color="#ccc" />
            <Text style={styles.estadoTitulo}>Sin resultados</Text>
            <Text style={styles.estadoTexto}>
              No encontramos una marca, categoría o etiqueta para “
              {texto.trim()}”
            </Text>
          </View>
        )}

        {hayTexto && (match || cargando) && (
          <View style={styles.lista}>
            <ListadoProductos
              items={items}
              cargando={cargando}
              cargandoMas={cargandoMas}
              error={error}
              errorMas={errorMas}
              cargarMas={cargarMas}
              hayMas={hayMas}
            />
          </View>
        )}
      </View>

      {escanerVisible && (
        <ModalEscaner
          visible
          onCerrar={() => setEscanerVisible(false)}
          onVerProducto={handleVerProducto}
        />
      )}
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
    backgroundColor: "#f4f4f4",
  },
  encabezado: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: "#f4f4f4",
  },
  titulo: {
    fontSize: 28,
    fontWeight: "800",
    color: "#222",
  },
  filaInput: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#222",
    paddingVertical: 10,
  },
  botonCamara: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#2a7f9e",
    justifyContent: "center",
    alignItems: "center",
  },
  filaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  chip: {
    backgroundColor: "#2a7f9e",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },
  verTodos: {
    fontSize: 14,
    fontWeight: "700",
    color: "#2a7f9e",
  },
  lista: {
    flex: 1,
    paddingHorizontal: 16,
  },
  estadoVacio: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 32,
    paddingBottom: 60,
  },
  estadoTitulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#444",
    textAlign: "center",
  },
  estadoTexto: {
    fontSize: 15,
    color: "#777",
    textAlign: "center",
  },
  estadoAyuda: {
    fontSize: 13,
    color: "#999",
    textAlign: "center",
    marginTop: 8,
  },
});
