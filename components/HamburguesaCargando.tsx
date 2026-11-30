// Hamburguesa que se arma sola mientras se espera una respuesta.
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

const CAPAS = [
  { ancho: 96, alto: 13, radio: 7, color: "#c8813f", forma: "rect" },
  { ancho: 92, alto: 12, radio: 6, color: "#8a5a3b", forma: "rect" },
  { ancho: 94, alto: 8, radio: 3, color: "#f2c14e", forma: "rect" },
  { ancho: 98, alto: 8, radio: 5, color: "#7ccf8a", forma: "rect" },
  { ancho: 90, alto: 7, radio: 4, color: "#e0574a", forma: "rect" },
  { ancho: 96, alto: 22, radio: 16, color: "#e0a15e", forma: "pan" },
] as const;

const CAIDA_MS = 240;
const RETRASO_MS = 130;
const PAUSA_MS = 550;
const ALTURA_CAIDA = 70;

export default function HamburguesaCargando() {
  const avances = useRef(CAPAS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const bajadas = avances.map((avance, indice) =>
      Animated.sequence([
        Animated.delay(indice * RETRASO_MS),
        Animated.timing(avance, {
          toValue: 1,
          duration: CAIDA_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ])
    );

    const reinicio = Animated.parallel(
      avances.map((avance) =>
        Animated.timing(avance, { toValue: 0, duration: 0, useNativeDriver: true })
      )
    );

    const ciclo = Animated.loop(
      Animated.sequence([Animated.parallel(bajadas), Animated.delay(PAUSA_MS), reinicio])
    );

    ciclo.start();
    return () => ciclo.stop();
  }, [avances]);

  return (
    <View style={styles.contenedor}>
      {CAPAS.map((capa, indice) => (
        <Animated.View
          key={indice}
          style={[
            styles.capa,
            {
              width: capa.ancho,
              height: capa.alto,
              backgroundColor: capa.color,
              borderTopLeftRadius: capa.forma === "pan" ? capa.radio : capa.radio,
              borderTopRightRadius: capa.forma === "pan" ? capa.radio : capa.radio,
              borderBottomLeftRadius: capa.radio,
              borderBottomRightRadius: capa.radio,
              opacity: avances[indice].interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: [0, 1, 1],
              }),
              transform: [
                {
                  translateY: avances[indice].interpolate({
                    inputRange: [0, 1],
                    outputRange: [-ALTURA_CAIDA, 0],
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: 120,
    height: 110,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 2,
  },
  capa: {
    alignSelf: "center",
  },
});
