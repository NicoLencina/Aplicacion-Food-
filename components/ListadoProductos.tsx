import HamburguesaCargando from "@/components/HamburguesaCargando";
import ListadoVacio from "@/components/ListadoVacio";
import TarjetaProducto from "@/components/TarjetaProducto";
import type { ProductoParaTarjeta } from "@/components/TarjetaProducto";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  items: ProductoParaTarjeta[];
  cargando: boolean;
  cargandoMas: boolean;
  error: string | null;
  errorMas: string | null;
  cargarMas: () => void;
  hayMas: boolean;
};

export default function ListadoProductos({
  items,
  cargando,
  cargandoMas,
  error,
  errorMas,
  cargarMas,
  hayMas,
}: Props) {
  if (cargando) {
    return (
      <View style={styles.centrado}>
        <HamburguesaCargando />
        <Text style={styles.textoCentrado}>cargando productos...</Text>
      </View>
    );
  }

  if (error && items.length === 0) {
    return (
      <View style={styles.centrado}>
        <Text style={styles.textoError}>{error}</Text>
      </View>
    );
  }

  if (items.length === 0 && !hayMas) {
    return <ListadoVacio />;
  }

  const cargarAlLlegarAlFinal = hayMas && items.length > 0 && !cargandoMas && !errorMas;

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <TarjetaProducto producto={item} />}
      contentContainerStyle={styles.lista}
      onEndReached={cargarAlLlegarAlFinal ? cargarMas : undefined}
      onEndReachedThreshold={0.3}
      ListFooterComponent={
        cargandoMas ? (
          <View style={styles.cargandoMas}>
            <ActivityIndicator size="small" color="#2a7f9e" />
            <Text style={styles.textoCargandoMas}>cargando más productos...</Text>
          </View>
        ) : hayMas ? (
          <View style={styles.piePagina}>
            {errorMas && <Text style={styles.textoError}>{errorMas}</Text>}
            <Pressable accessibilityRole="button" onPress={cargarMas} style={styles.botonPagina}>
              <Text style={styles.textoBoton}>{errorMas ? "Reintentar" : "Cargar más productos"}</Text>
            </Pressable>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  lista: {
    paddingBottom: 20,
  },
  centrado: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  textoCentrado: {
    marginTop: 12,
    fontSize: 16,
    color: "#666",
  },
  textoError: {
    fontSize: 16,
    color: "#cc0000",
    textAlign: "center",
  },
  cargandoMas: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
  piePagina: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  botonPagina: {
    backgroundColor: "#2a7f9e",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  textoBoton: {
    color: "#fff",
  },
  textoCargandoMas: {
    fontSize: 14,
    color: "#888",
  },
});
