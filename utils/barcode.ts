interface CodigoSanitizadoValido {
  valido: true;
  codigo: string;
}

interface CodigoSanitizadoInvalido {
  valido: false;
  codigo: string;
  error: string;
}

export type CodigoSanitizado =
  | CodigoSanitizadoValido
  | CodigoSanitizadoInvalido;

// Adapta el valor leído o ingresado antes de consultar la API.
export function sanitizarCodigoBarras(raw: string): CodigoSanitizado {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valido: false, codigo: raw, error: "Código vacío" };
  }

  const clean = trimmed.replace(/[\x00-\x1f\x7f-\x9f]/g, "");
  if (!clean) {
    return { valido: false, codigo: raw, error: "Código inválido" };
  }

  const digitos = clean.replace(/\D/g, "");

  if (digitos.length === 13) {
    return { valido: true, codigo: digitos };
  }

  if (digitos.length === 8) {
    return { valido: true, codigo: digitos };
  }

  // upc-a: open food facts lo puede resolver como ean-13 con prefijo 0
  if (digitos.length === 12) {
    return { valido: true, codigo: `0${digitos}` };
  }

  // Un UPC-E de seis cifras no alcanza: falta el sistema de numeración y el
  // verificador, y adivinarlos lleva a consultar un código que no existe.
  if (digitos.length === 6) {
    return {
      valido: false,
      codigo: raw,
      error: "Ese código está incompleto. Escribí el número completo del envase.",
    };
  }

  // code128 existe en algunos productos, pero no debe permitir caracteres raros
  if (/^[\x20-\x7e]{4,80}$/.test(clean)) {
    return { valido: true, codigo: clean };
  }

  return {
    valido: false,
    codigo: raw,
    error: "Formato de código no soportado",
  };
}
