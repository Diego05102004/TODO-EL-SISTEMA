import { API_BASE_URL } from '../config/apiConfig';

let cachedTasa = null;
let cachedAt = 0;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos

/**
 * Consulta la tasa BCV/dólar expuesta por api/tasa.php (lee dolar_cache).
 * Cachea el resultado 10 minutos para no golpear el servidor en cada render.
 * Devuelve null si no hay tasa disponible (la UI debe ocultar la conversión).
 */
export const getTasaDolar = async () => {
  if (cachedTasa && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedTasa;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/tasa.php`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return cachedTasa;

    const payload = await response.json();
    const tasa = Number(payload?.data?.tasa);
    if (Number.isFinite(tasa) && tasa > 0) {
      cachedTasa = tasa;
      cachedAt = Date.now();
    }
  } catch (error) {
    console.warn('[tasa] No se pudo obtener la tasa del dólar:', error?.message);
  }

  return cachedTasa;
};
