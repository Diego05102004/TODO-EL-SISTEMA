/**
 * SSL Pinning para la API de Casa Lai.
 *
 * Usa react-native-ssl-pinning cuando está instalado y hay pins configurados;
 * en caso contrario delega en el fetch estándar (TLS del sistema, que en RN
 * ya exige TLS 1.2+ en la mayoría de dispositivos modernos).
 *
 * Configuración:
 *   EXPO_PUBLIC_SSL_PINS="lAHmcK7RVjjXpun0tC05L3sISH63CHcuiG/kw4QXDTA=,s/tdAOmUzd8syaTuqfgGvFcn6DzA5Cmb+Vby1ST+U3Y="
 *
 * Los pins son hashes SHA-256 del SPKI (SubjectPublicKeyInfo) en Base64,
 * separados por comas. Se acepta el prefijo opcional "sha256/".
 * Incluir SIEMPRE al menos dos pins: el del certificado hoja y uno de respaldo
 * (intermedia CA o root) para que la app no quede inutilizada al renovar.
 *
 * Pins actuales de casalai.alwaysdata.net (2026-11-29):
 *   leaf *.alwaysdata.net : lAHmcK7RVjjXpun0tC05L3sISH63CHcuiG/kw4QXDTA=
 *   intermedia LE YE2     : s/tdAOmUzd8syaTuqfgGvFcn6DzA5Cmb+Vby1ST+U3Y=
 *
 * Para generar los pins:
 *   openssl s_client -connect casalai.alwaysdata.net:443 -servername casalai.alwaysdata.net \
 *     </dev/null 2>/dev/null | openssl x509 -pubkey -noout | \
 *     openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64
 */

import { Platform } from 'react-native';

const SSL_PINS = (process.env.EXPO_PUBLIC_SSL_PINS || '')
  .split(',')
  .map((pin) => pin.trim().replace(/^sha256\//i, ''))
  .filter(Boolean);

// El pinning solo existe en builds nativos (dev-client/production).
// En web y Expo Go el módulo nativo no está disponible.
const IS_NATIVE = Platform.OS === 'android' || Platform.OS === 'ios';

let pinnedFetchImpl = null;
if (IS_NATIVE) {
  try {
    // eslint-disable-next-line global-require
    const sslPinning = require('react-native-ssl-pinning');
    if (sslPinning && typeof sslPinning.fetch === 'function') {
      pinnedFetchImpl = sslPinning.fetch.bind(sslPinning);
    }
  } catch (error) {
    pinnedFetchImpl = null;
  }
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
      // pkPinning usa los pins SPKI (sha256/<base64>) directamente con el
      // CertificatePinner de OkHttp. Sin esta opción la librería interpreta
      // los strings como nombres de archivos .cer en assets/ y crashea.
      pkPinning: true,
      sslPinning: {
        certs: SSL_PINS.map((pin) => `sha256/${pin}`),
      },
    });
  }

  return fetch(url, options);
};

/** Indica si el pinning está activo en esta ejecución. */
export const isSslPinningEnabled = () =>
  pinnedFetchImpl !== null && SSL_PINS.length > 0;

export default pinnedFetch;
