import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: "#1a1a1a" }}>
      <Stack screenOptions={{ headerBackButtonDisplayMode: "minimal" }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        <Stack.Screen name="categorias/[nombre]" />
        <Stack.Screen name="marcas/[nombre]" />
        <Stack.Screen name="etiquetas/[nombre]" />

        <Stack.Screen name="fichas/[id]" />
        <Stack.Screen name="acceso" />
      </Stack>
      </View>
    </>
  );
}
