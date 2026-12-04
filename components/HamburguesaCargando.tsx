// Hamburguesa que se arma sola mientras se espera una respuesta.
// Está hecha con capas de View para que funcione en cualquier Expo Go.
import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

const CAIDA_MS = 240;
const RETRASO_MS = 130;
const PAUSA_MS = 550;
const ALTURA_CAIDA = 70;

const SEMILLAS = [
  { left: 22, top: 7 },
  { left: 38, top: 4 },
  { left: 54, top: 8 },
  { left: 70, top: 5 },
  { left: 84, top: 9 },
];

const TEXTURA = [
  { left: 20, top: 4 },
  { left: 38, top: 7 },
  { left: 56, top: 3 },
  { left: 74, top: 6 },
];

function Semillas() {
  return (
    <>
      {SEMILLAS.map((posicion, indice) => (
        <View key={indice} style={[styles.semilla, posicion]} />
      ))}
    </>
  );
}

function Textura() {
  return (
    <>
      {TEXTURA.map((posicion, indice) => (
        <View key={indice} style={[styles.punto, posicion]} />
      ))}
    </>
  );
}

// De abajo hacia arriba: cada capa se apoya sobre la anterior.
const CAPAS = [
  { clave: "pan-abajo", alto: 16, abajo: 0, estilo: "panAbajo", Detalle: null },
  { clave: "carne", alto: 13, abajo: 13, estilo: "carne", Detalle: Textura },
  { clave: "queso", alto: 11, abajo: 22, estilo: "queso", Detalle: null },
  { clave: "lechuga", alto: 10, abajo: 31, estilo: "lechuga", Detalle: null },
  { clave: "tomate", alto: 8, abajo: 39, estilo: "tomate", Detalle: null },
  { clave: "pan-arriba", alto: 26, abajo: 45, estilo: "panArriba", Detalle: Semillas },
] as const;

export default function HamburguesaCargando() {
  const [avances] = useState(() => CAPAS.map(() => new Animated.Value(0)));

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
          key={capa.clave}
          style={[
            styles.capa,
            styles[capa.estilo],
            {
              height: capa.alto,
              bottom: capa.abajo,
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
        >
          {capa.Detalle ? <capa.Detalle /> : null}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: 124,
    height: 72,
  },
  capa: {
    position: "absolute",
    alignSelf: "center",
    overflow: "hidden",
  },
  panAbajo: {
    width: 100,
    backgroundColor: "#c8813f",
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  carne: {
    width: 96,
    backgroundColor: "#8a5a3b",
    borderRadius: 7,
  },
  queso: {
    width: 104,
    backgroundColor: "#f2c14e",
    borderRadius: 3,
  },
  lechuga: {
    width: 110,
    backgroundColor: "#7ccf8a",
    borderRadius: 6,
  },
  tomate: {
    width: 94,
    backgroundColor: "#e0574a",
    borderRadius: 4,
  },
  panArriba: {
    width: 100,
    backgroundColor: "#e0a15e",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  semilla: {
    position: "absolute",
    width: 5,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#fdf3d8",
  },
  punto: {
    position: "absolute",
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#6d4326",
  },
});
