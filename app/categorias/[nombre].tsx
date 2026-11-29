import ListadoProductos from "@/components/ListadoProductos";
import { categorias } from "@/data/categorias";
import { useProductos } from "@/hooks/useProductos";
import type { ProductoAPIResumen } from "@/transformers/openFoodFactsTransformer";
import { Stack, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type CategoriaParams = {
  nombre: string;
};

const PAIS_ARGENTINA = "en:argentina";

// "excluir" descarta productos; "incluir" solo cambia su prioridad.
// Exigir las etiquetas de "incluir" quitaría productos sin ese detalle.

type ReglasFiltro = {
  incluir: string[];
  excluir: string[];
};

const REGLAS_FILTRO: Record<string, ReglasFiltro> = {
  beverages: {
    incluir: [
      "en:sodas",
      "en:carbonated-drinks",
      "en:waters",
      "en:fruit-juices",
      "en:juices-and-nectars",
      "en:soft-drinks",
    ],
    excluir: [
      "en:yerba-mate",
      "en:teas",
      "en:coffees",
      "en:plant-based-foods",
    ],
  },
  snacks: {
    incluir: [
      "en:salty-snacks",
      "en:chips-and-fries",
      "en:crackers",
      "en:snack-foods",
    ],
    excluir: [
      "en:pasta",
      "en:noodles",
      "en:meals",
      "en:prepared-meals",
    ],
  },
};

function ordenarPriorizandoTags(
  productos: ProductoAPIResumen[],
  reglas: ReglasFiltro | undefined
): ProductoAPIResumen[] {
  if (!reglas) return productos;

  const sinExcluidos = reglas.excluir.length
    ? productos.filter(
        (p) => !p.categoriesTags.some((t) => reglas.excluir.includes(t))
      )
    : productos;

  if (reglas.incluir.length === 0) return sinExcluidos;

  return [...sinExcluidos].sort((a, b) => {
    const scoreA = a.categoriesTags.filter((t) =>
      reglas.incluir.includes(t)
    ).length;
    const scoreB = b.categoriesTags.filter((t) =>
      reglas.incluir.includes(t)
    ).length;
    return scoreB - scoreA;
  });
}

export default function PantallaCategoria() {
  const { nombre } = useLocalSearchParams<CategoriaParams>();
  const categoria = categorias.find((c) => c.id === nombre);
  const nombreVisible = categoria?.nombre ?? nombre;
  const tagOFF = categoria?.tagOFF;
  const insets = useSafeAreaInsets();

  const { items, cargando, cargandoMas, error, errorMas, cargarMas, hayMas } = useProductos({
    tipo: "categoria",
    tag: tagOFF ?? "",
    pais: PAIS_ARGENTINA,
    filtrar: (productos) => ordenarPriorizandoTags(productos, REGLAS_FILTRO[nombre ?? ""]),
  });

  return (
    <View style={[styles.outer, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.container}>
          <Stack.Screen
        options={{
          title: nombreVisible.charAt(0).toUpperCase() + nombreVisible.slice(1),
          headerStyle: { backgroundColor: "#1a1a1a" },
          headerTintColor: "#fff",
        }}
      />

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
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: "#1a1a1a",
  },
  container: {
    flex: 1,
    paddingTop: 20,
    paddingHorizontal: 16,
    backgroundColor: "#f4f4f4",
  },
});
