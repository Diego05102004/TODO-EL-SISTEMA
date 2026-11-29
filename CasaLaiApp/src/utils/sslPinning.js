/**
 * SSL Pinning para la API de Casa Lai.
 *
 * Usa react-native-ssl-pinning cuando está instalado y hay pins configurados;
 * en caso contrario delega en el fetch estándar (TLS del sistema, que en RN
 * ya exige TLS 1.2+ en la mayoría de dispositivos modernos).
 *
 * Configuración:
 *   EXPO_PUBLIC_SSL_PINS="sha256/AAAA...,sha256/BBBB..."
 *
 * Los pins son hashes SHA-256 del SPKI (SubjectPublicKeyInfo) del certificado,
 * en Base64. Incluir SIEMPRE al menos dos pins: el del certificado actual y
 * uno de respaldo (CA intermedia o certificado de renovación) para que la app
 * no quede inutilizada al renovar el certificado.
 *
 * Para generar los pins:
 *   openssl s_client -connect casalai.alwaysdata.net:443 -servername casalai.alwaysdata.net \
 *     </dev/null 2>/dev/null | openssl x509 -pubkey -noout | \
 *     openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64
 */

const SSL_PINS = (process.env.EXPO_PUBLIC_SSL_PINS || '')
  .split(',')
  .map((pin) => pin.trim())
  .filter(Boolean);

let pinnedFetchImpl = null;
try {
  // react-native-ssl-pinning es un módulo nativo; si no está instalado
  // (p. ej. web o Expo Go), require lanza y usamos fetch estándar.
  // eslint-disable-next-line global-require
  const sslPinning = require('react-native-ssl-pinning');
  if (sslPinning && typeof sslPinning.fetch === 'function') {
    pinnedFetchImpl = sslPinning.fetch.bind(sslPinning);
  }
} catch (error) {
  pinnedFetchImpl = null;
}

/**
 * fetch con SSL pinning cuando está disponible.
 * Solo aplica a URLs HTTPS; HTTP (dev local) usa fetch normal.
 *
 * @param {string} url
 * @param {Object} options - opciones estándar de fetch (method, headers, body, signal...)
 * @returns {Promise<Response>}
 */
export const pinnedFetch = (url, options = {}) => {
  const isHttps = typeof url === 'string' && /^https:/i.test(url);

  if (pinnedFetchImpl && isHttps && SSL_PINS.length > 0) {
    return pinnedFetchImpl(url, {
      ...options,
      sslPinning: {
        certs: SSL_PINS,
      },
    });
  }

  return fetch(url, options);
};

/** Indica si el pinning está activo en esta ejecución. */
export const isSslPinningEnabled = () =>
  pinnedFetchImpl !== null && SSL_PINS.length > 0;

export default pinnedFetch;
