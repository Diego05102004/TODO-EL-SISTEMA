import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';

/**
 * Convierte la imagen seleccionada a JPEG en caché.
 * La galería puede entregar HEIC/HEIF (fotos de iPhone o Android recientes)
 * y el backend solo acepta jpg/jpeg/png/gif/webp — sin esta conversión el
 * servidor responde "formato no soportado".
 *
 * @returns {Promise<{uri: string, name: string, type: string}>}
 */
export const prepareImageForUpload = async (sourceUri, baseName = 'imagen') => {
  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ resize: { width: 1600 } }],
    { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
  );

  const safeBase = (baseName || 'imagen').replace(/[^a-zA-Z0-9_-]/g, '_') || 'imagen';
  return {
    uri: manipulated.uri,
    name: `${Date.now()}_${safeBase}.jpg`,
    type: 'image/jpeg',
  };
};

/**
 * Sube un archivo como multipart/form-data usando el módulo nativo.
 * Es la alternativa robusta a fetch+FormData: el polyfill de fetch de Expo
 * (expo/fetch) no soporta partes {uri,name,type} y lanza
 * "Unsupported FormDataPart implementation" en Expo Go.
 *
 * @param {string} url
 * @param {string} fileFieldName  nombre del campo archivo en el multipart
 * @param {{uri:string,name:string,type:string}} file
 * @param {Record<string,string>} fields  campos de texto adicionales
 * @param {string} token
 * @returns {Promise<object>} body JSON parseado
 */
export const uploadMultipart = async (url, fileFieldName, file, fields = {}, token = null) => {
  const parameters = {};
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      parameters[key] = String(value);
    }
  });

  const headers = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const result = await FileSystem.uploadAsync(url, file.uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: fileFieldName,
    mimeType: file.type || 'image/jpeg',
    parameters,
    headers,
  });

  let body = null;
  try {
    body = JSON.parse(result.body);
  } catch (parseError) {
    throw new Error(`El servidor devolvió una respuesta no válida (HTTP ${result.status}).`);
  }

  if (result.status < 200 || result.status >= 300) {
    const message = body?.message || body?.error || `Error del servidor (HTTP ${result.status})`;
    const err = new Error(message);
    err.status = result.status;
    err.body = body;
    throw err;
  }

  return body;
};
