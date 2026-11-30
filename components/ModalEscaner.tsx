import FontAwesome from "@expo/vector-icons/FontAwesome";
import LottieView from "lottie-react-native";
import type { BarcodeScanningResult, BarcodeType } from "expo-camera";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { agregarAlHistorial } from "@/services/historial";
import { fetchProductoPorCodigo } from "@/services/openFoodFacts";
import type { ProductoAPIDetalle } from "@/transformers/openFoodFactsTransformer";
import { sanitizarCodigoBarras } from "@/utils/barcode";
import { mensajeErrorAmigable } from "@/utils/errores";

const TIPOS_BARCODE: BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
];

// Evita volver a procesar el mismo código al reactivar el escáner.
const DELAY_REESCANEO_MS = 1500;
// La animación necesita verse al menos una vez completa.
const ESPERA_MINIMA_CARGA_MS = 1200;

type Props = {
  visible: boolean;
  onCerrar: () => void;
  onVerProducto: (codigo: string) => void;
};

export default function ModalEscaner({
  visible,
  onCerrar,
  onVerProducto,
}: Props) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [escaneado, setEscaneado] = useState(false);
  const [producto, setProducto] = useState<ProductoAPIDetalle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [codigoManual, setCodigoManual] = useState("");
  // El ingreso manual no depende del permiso de la cámara.
  const [ingresoManual, setIngresoManual] = useState(false);

  const procesandoRef = useRef(false);
  const ultimoCodigoRef = useRef<string | null>(null);

  useEffect(() => {
    if (!visible) return;

    setEscaneado(false);
    setProducto(null);
    setError(null);
    setCargando(false);
    setCodigoManual("");
    setIngresoManual(false);
    procesandoRef.current = false;
    ultimoCodigoRef.current = null;
  }, [visible]);

  async function buscarCodigo(codigo: string) {
    if (procesandoRef.current) return;

    procesandoRef.current = true;
    setEscaneado(true);
    setCargando(true);
    setError(null);
    setProducto(null);
    setCodigoManual("");
    const inicioCarga = Date.now();

    try {
      const res = await fetchProductoPorCodigo(codigo);

      if (res.encontrado && res.producto) {
        setProducto(res.producto);
        agregarAlHistorial({
          id: res.producto.codigoBarras,
          nombre: res.producto.nombre,
          marca: res.producto.marcas,
          nutriScore: res.producto.nutriScore,
          imagenUrl: res.producto.imagenUrl || undefined,
        });
      } else {
        setError("Producto no encontrado");
      }
    } catch (e) {
      setError(mensajeErrorAmigable(e));
    } finally {
      const restante = ESPERA_MINIMA_CARGA_MS - (Date.now() - inicioCarga);
      if (restante > 0) await new Promise((listo) => setTimeout(listo, restante));
      setCargando(false);
      procesandoRef.current = false;
    }
  }

  function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (escaneado || procesandoRef.current) return;

    const sanitizado = sanitizarCodigoBarras(result.data);
    if (!sanitizado.valido) {
      setError(sanitizado.error);
      return;
    }

    // La cámara puede emitir varias lecturas del mismo código.
    if (ultimoCodigoRef.current === sanitizado.codigo) return;
    ultimoCodigoRef.current = sanitizado.codigo;

    buscarCodigo(sanitizado.codigo);
  }

  function handleBuscarManual() {
    const resultado = sanitizarCodigoBarras(codigoManual);
    if (!resultado.valido) {
      setIngresoManual(true);
      setError(resultado.error);
      return;
    }

    setIngresoManual(true);
    buscarCodigo(resultado.codigo);
  }

  function handleVolverAEscanear() {
    setEscaneado(false);
    setProducto(null);
    setError(null);
    setCodigoManual("");
    setIngresoManual(false);
    procesandoRef.current = false;

    setTimeout(() => {
      ultimoCodigoRef.current = null;
    }, DELAY_REESCANEO_MS);
  }

  function renderCamara() {
    if (permiso === null) {
      return (
        <View style={styles.permiso}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.permisoTexto}>Preparando la cámara...</Text>
        </View>
      );
    }

    if (!permiso.granted) {
      const puedePedir = permiso.canAskAgain !== false;

      return (
        <View style={styles.permiso}>
          <FontAwesome name="camera" size={44} color="#666" />
          <Text style={styles.permisoTitulo}>Necesitamos la cámara</Text>
          <Text style={styles.permisoTexto}>
            Usamos la cámara solo para leer el código de barras del producto.
          </Text>

          {puedePedir ? (
            <Pressable style={styles.botonPermiso} onPress={pedirPermiso}>
              <Text style={styles.botonPermisoTexto}>Permitir acceso</Text>
            </Pressable>
          ) : (
            <>
              <Text style={styles.permisoTexto}>
                El acceso quedó bloqueado. Habilitalo desde los ajustes del
                dispositivo.
              </Text>
              <Pressable
                style={styles.botonPermiso}
                onPress={() => Linking.openSettings()}
              >
                <Text style={styles.botonPermisoTexto}>Ir a Ajustes</Text>
              </Pressable>
            </>
          )}
        </View>
      );
    }

    return (
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: TIPOS_BARCODE }}
        onBarcodeScanned={escaneado ? undefined : handleBarcodeScanned}
      />
    );
  }

  const mostrarGuia = permiso?.granted && !ingresoManual && !cargando && !producto && !error;
  const mostrarResultado = (permiso?.granted || ingresoManual) && (cargando || producto || error);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={styles.contenido}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
        <View style={styles.barraSuperior}>
          <Text style={styles.titulo}>Escanear código</Text>
          <Pressable
            onPress={onCerrar}
            hitSlop={10}
            style={styles.botonCerrar}
            accessibilityLabel="Cerrar escáner"
          >
            <FontAwesome name="times" size={22} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.camaraContenedor}>
          {renderCamara()}

          {mostrarGuia && (
            <View style={styles.guia} pointerEvents="none">
              <View style={styles.marco}>
                <View style={[styles.esquina, styles.esquinaTL]} />
                <View style={[styles.esquina, styles.esquinaTR]} />
                <View style={[styles.esquina, styles.esquinaBL]} />
                <View style={[styles.esquina, styles.esquinaBR]} />
                <View style={styles.barras}>
                  <View style={styles.barra} />
                  <View style={[styles.barra, { height: 18 }]} />
                  <View style={styles.barra} />
                  <View style={[styles.barra, { height: 24 }]} />
                  <View style={styles.barra} />
                  <View style={[styles.barra, { height: 14 }]} />
                  <View style={styles.barra} />
                </View>
              </View>
              <Text style={styles.guiaTexto}>Apuntá al código de barras</Text>
            </View>
          )}

          {mostrarResultado && (
            <View style={styles.overlay}>
              {cargando && (
                <View style={styles.panelResultado}>
                  <LottieView
                    source={require("../assets/animations/hamburguesa.json")}
                    autoPlay
                    loop
                    style={styles.animacionCargando}
                  />
                  <Text style={styles.resultadoTexto}>Buscando producto...</Text>
                </View>
              )}

              {!cargando && producto && (
                <View style={styles.panelResultado}>
                  <FontAwesome name="check-circle" size={34} color="#7ccf8a" />
                  <Text style={styles.resultadoNombre} numberOfLines={2}>
                    {producto.nombre}
                  </Text>
                  {producto.marcas ? (
                    <Text style={styles.resultadoMarca} numberOfLines={1}>
                      {producto.marcas}
                    </Text>
                  ) : null}

                  <View style={styles.filaBotones}>
                    <Pressable
                      style={styles.botonPrimario}
                      onPress={() => onVerProducto(producto.codigoBarras)}
                    >
                      <Text style={styles.botonPrimarioTexto}>Ver producto</Text>
                    </Pressable>
                    <Pressable
                      style={styles.botonSecundario}
                      onPress={handleVolverAEscanear}
                    >
                      <Text style={styles.botonSecundarioTexto}>
                        Volver a escanear
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {!cargando && !producto && error && (
                <View style={styles.panelResultado}>
                  <FontAwesome
                    name="exclamation-triangle"
                    size={34}
                    color="#e57373"
                  />
                  <Text style={styles.resultadoError}>{error}</Text>
                  <View style={styles.filaBotones}>
                    <Pressable
                      style={styles.botonSecundario}
                      onPress={handleVolverAEscanear}
                    >
                      <Text style={styles.botonSecundarioTexto}>
                        Volver a escanear
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={styles.panelInferior}>
          <Text style={styles.separador}>
            — o ingresá el código manualmente —
          </Text>

          <View style={styles.filaInput}>
            <TextInput
              style={styles.input}
              placeholder="Código de barras"
              placeholderTextColor="#888"
              keyboardType="number-pad"
              maxLength={13}
              keyboardAppearance="dark"
              value={codigoManual}
              onChangeText={setCodigoManual}
              onSubmitEditing={handleBuscarManual}
              returnKeyType="go"
            />
            <Pressable
              style={[
                styles.botonBuscar,
                (!codigoManual.trim() || cargando) && styles.botonDeshabilitado,
              ]}
              onPress={handleBuscarManual}
              disabled={!codigoManual.trim() || cargando}
            >
              {cargando ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <FontAwesome name="search" size={18} color="#fff" />
              )}
            </Pressable>
          </View>
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  contenido: {
    flex: 1,
  },
  animacionCargando: {
    width: 140,
    height: 140,
  },
  safe: {
    flex: 1,
    backgroundColor: "#111",
  },
  barraSuperior: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  titulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  botonCerrar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#2a2a2a",
    justifyContent: "center",
    alignItems: "center",
  },
  camaraContenedor: {
    flex: 1,
    position: "relative",
    backgroundColor: "#000",
  },

  // --- permisos ---
  permiso: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    padding: 32,
  },
  permisoTitulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  permisoTexto: {
    fontSize: 15,
    color: "#999",
    textAlign: "center",
    lineHeight: 22,
  },
  botonPermiso: {
    backgroundColor: "#2a7f9e",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  botonPermisoTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: "#fff",
  },

  // --- guia de escaneo ---
  guia: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  marco: {
    width: 240,
    height: 160,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  esquina: {
    position: "absolute",
    width: 28,
    height: 28,
    borderColor: "rgba(255,255,255,0.8)",
  },
  esquinaTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 6,
  },
  esquinaTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 6,
  },
  esquinaBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 6,
  },
  esquinaBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 6,
  },
  barras: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  barra: {
    width: 4,
    height: 22,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 1,
  },
  guiaTexto: {
    fontSize: 15,
    color: "rgba(255,255,255,0.7)",
    fontWeight: "500",
  },

  // --- resultado del escaneo ---
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  panelResultado: {
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(20,20,20,0.95)",
    padding: 22,
    borderRadius: 16,
    marginHorizontal: 24,
    minWidth: 260,
  },
  resultadoTexto: {
    fontSize: 15,
    color: "#fff",
  },
  resultadoNombre: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  resultadoMarca: {
    fontSize: 14,
    color: "#ccc",
    textAlign: "center",
  },
  resultadoError: {
    fontSize: 16,
    fontWeight: "600",
    color: "#e57373",
    textAlign: "center",
  },
  filaBotones: {
    flexDirection: "row",
    gap: 12,
    marginTop: 10,
  },
  botonPrimario: {
    backgroundColor: "#2a7f9e",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  botonPrimarioTexto: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
  botonSecundario: {
    borderWidth: 1,
    borderColor: "#2a7f9e",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  botonSecundarioTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2a7f9e",
  },

  // --- ingreso manual ---
  panelInferior: {
    backgroundColor: "#1a1a1a",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: "#333",
  },
  separador: {
    fontSize: 13,
    color: "#888",
    textAlign: "center",
  },
  filaInput: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  input: {
    flex: 1,
    backgroundColor: "#2a2a2a",
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#444",
  },
  botonBuscar: {
    backgroundColor: "#2a7f9e",
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  botonDeshabilitado: {
    opacity: 0.4,
  },
});
