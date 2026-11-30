// Hamburguesa que se arma sola mientras se espera una respuesta.
// Cada capa es una ilustración plana que cae y se apila de abajo hacia arriba.
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

const CAIDA_MS = 240;
const RETRASO_MS = 130;
const PAUSA_MS = 550;
const ALTURA_CAIDA = 70;

// El ancho máximo es 112 y la pila final mide 108 de alto: entra en 120 × 110.
function PanDeAbajo() {
  return (
    <Svg width="104" height="26" viewBox="0 0 104 26">
      <Path
        d="M6 0 H98 Q104 0 104 7 V12 Q104 26 88 26 H16 Q0 26 0 12 V7 Q0 0 6 0 Z"
        fill="#e8b878"
      />
      <Path d="M10 5 H94" stroke="#d9a462" strokeWidth="3" strokeLinecap="round" />
    </Svg>
  );
}

function Carne() {
  return (
    <Svg width="100" height="14" viewBox="0 0 100 14">
      <Path
        d="M8 0 H92 Q100 0 100 7 Q100 14 92 14 H8 Q0 14 0 7 Q0 0 8 0 Z"
        fill="#8a5a3b"
      />
      <Circle cx="18" cy="6" r="1.6" fill="#6d452d" />
      <Circle cx="32" cy="9" r="1.4" fill="#6d452d" />
      <Circle cx="46" cy="5" r="1.6" fill="#6d452d" />
      <Circle cx="60" cy="9" r="1.4" fill="#6d452d" />
      <Circle cx="74" cy="5" r="1.6" fill="#6d452d" />
      <Circle cx="87" cy="8" r="1.4" fill="#6d452d" />
    </Svg>
  );
}

function Queso() {
  return (
    <Svg width="104" height="20" viewBox="0 0 104 20">
      <Path
        d="M2 0 H102 Q104 0 104 2 V7 Q104 10 101 10 H101 Q98 17 94 17 Q90 17 90 10 H72 Q70 20 65 20 Q60 20 60 10 H38 Q36 18 31 18 Q26 18 26 10 H3 Q0 10 0 7 V2 Q0 0 2 0 Z"
        fill="#f2c14e"
      />
      <Path d="M6 4 H98" stroke="#e0aa34" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function Lechuga() {
  return (
    <Svg width="112" height="14" viewBox="0 0 112 14">
      <Path
        d="M2 7 Q10 0 19 6 Q28 12 37 6 Q46 0 55 6 Q64 12 73 6 Q82 0 91 6 Q100 12 108 7 Q112 6 112 9 V10 Q112 14 108 14 H4 Q0 14 0 10 V9 Q0 6 2 7 Z"
        fill="#7ccf8a"
      />
      <Path d="M8 10 H104" stroke="#5cb46c" strokeWidth="1.5" strokeLinecap="round" />
    </Svg>
  );
}

function Tomate() {
  return (
    <Svg width="88" height="14" viewBox="0 0 88 14">
      <Rect x="1" y="1" width="86" height="12" rx="6" fill="#e0574a" stroke="#b83f36" strokeWidth="2" />
      <Path d="M18 5 H70" stroke="#c94a40" strokeWidth="2" strokeLinecap="round" />
      <Path d="M24 10 H64" stroke="#c94a40" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

function PanDeArriba() {
  return (
    <Svg width="108" height="30" viewBox="0 0 108 30">
      <Path d="M2 29 C2 12 22 1 54 1 C86 1 106 12 106 29 Z" fill="#e3a95f" />
      <Path d="M6 26 H102" stroke="#c98c46" strokeWidth="3" strokeLinecap="round" />
      <Ellipse cx="38" cy="12" rx="4" ry="2.2" fill="#fdf3dc" transform="rotate(-18 38 12)" />
      <Ellipse cx="56" cy="8" rx="4" ry="2.2" fill="#fdf3dc" transform="rotate(8 56 8)" />
      <Ellipse cx="72" cy="13" rx="4" ry="2.2" fill="#fdf3dc" transform="rotate(-12 72 13)" />
      <Ellipse cx="46" cy="20" rx="4" ry="2.2" fill="#fdf3dc" transform="rotate(14 46 20)" />
      <Ellipse cx="64" cy="18" rx="4" ry="2.2" fill="#fdf3dc" transform="rotate(-6 64 18)" />
    </Svg>
  );
}

// Se dibujan en el orden en que caen: primero la base y al final la tapa.
const CAPAS = [
  { clave: "pan-abajo", alto: 26, abajo: 0, Dibujo: PanDeAbajo },
  { clave: "carne", alto: 14, abajo: 24, Dibujo: Carne },
  { clave: "queso", alto: 20, abajo: 36, Dibujo: Queso },
  { clave: "lechuga", alto: 14, abajo: 54, Dibujo: Lechuga },
  { clave: "tomate", alto: 14, abajo: 66, Dibujo: Tomate },
  { clave: "pan-arriba", alto: 30, abajo: 78, Dibujo: PanDeArriba },
] as const;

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
          key={capa.clave}
          style={[
            styles.capa,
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
          <capa.Dibujo />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: 120,
    height: 110,
    alignItems: "center",
  },
  capa: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
