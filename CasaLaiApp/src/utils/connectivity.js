/**
 * Estado de conectividad de la app.
 *
 * Combina dos fuentes:
 *  - NetInfo: estado del enlace de red del dispositivo (wifi/datos) en tiempo
 *    real, sin esperar a que falle una petición.
 *  - Resultados de la API (api.js llama a setConnectivity): confirma que el
 *    servidor es alcanzable; un fallo de red sostenido también marca offline.
 *
 * "Offline" = el dispositivo no tiene enlace O la API lleva fallando por red.
 * Los componentes se suscriben con useConnectivity().
 */

import NetInfo from '@react-native-community/netinfo';

let deviceOnline = true;
let apiReachable = true;
let isOnline = true;
const listeners = new Set();

const recompute = () => {
  const next = Boolean(deviceOnline && apiReachable);
  if (next === isOnline) {
    return;
  }
  isOnline = next;
  listeners.forEach((listener) => {
    try {
      listener(next);
    } catch (error) {
      console.warn('[Connectivity] Error en listener:', error?.message);
    }
  });
};

/**
 * Reporta el estado de alcanzabilidad de la API (lo llama api.js).
 * @param {boolean} reachable - true si hubo respuesta HTTP o si el error no es de red
 */
export const setConnectivity = (reachable) => {
  apiReachable = Boolean(reachable);
  recompute();
};

export const getConnectivity = () => isOnline;

export const subscribeConnectivity = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Mensaje estandarizado para acciones que requieren conexión.
 * @param {string} action - descripción de la acción, p. ej. 'agregar al carrito'
 */
export const offlineActionMessage = (action) =>
  `No puedes ${action} porque no estás conectado a la red. Verifica tu wifi o los datos móviles.`;

// Suscripción en tiempo real al estado del enlace (wifi/datos móviles).
// isConnected === null significa "desconocido": se trata como conectado y la
// alcanzabilidad real la confirman las llamadas a la API.
const applyNetInfoState = (state) => {
  const nextDeviceOnline = state?.isConnected !== false;
  if (nextDeviceOnline && !deviceOnline) {
    // El enlace acaba de volver: dar a la API otra oportunidad antes de
    // seguir mostrándola como inalcanzable (evita quedarse "offline" para
    // siempre si el último fallo fue durante la caída del wifi).
    apiReachable = true;
  }
  deviceOnline = nextDeviceOnline;
  recompute();
};

NetInfo.fetch()
  .then(applyNetInfoState)
  .catch(() => {});

NetInfo.addEventListener(applyNetInfoState);
