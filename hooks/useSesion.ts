// Cuenta abierta en la aplicación y aviso mientras se averigua.
import { useEffect, useState } from "react";

import type { UsuarioActual } from "@/services/auth";
import { observarSesion } from "@/services/auth";

export function useSesion() {
  const [usuario, setUsuario] = useState<UsuarioActual | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(
    () =>
      observarSesion((actual) => {
        setUsuario(actual);
        setCargando(false);
      }),
    []
  );

  return { usuario, cargando };
}
