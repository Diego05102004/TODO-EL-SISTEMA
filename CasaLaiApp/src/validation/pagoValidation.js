import { validatePhone } from './profileValidation';
import { filterKeyPress, validateField } from './authValidation';

export const BANCOS_VENEZUELA = [
  'Banco de Venezuela',
  'Banco Mercantil',
  'Banesco Banco Universal',
  'Banco Provincial',
  'Banco Nacional de Crédito (BNC)',
  'Banco del Tesoro',
  'Banco Bicentenario',
  'BANFANB',
  'Banco Agrícola de Venezuela',
  'Banco del Pueblo Soberano',
  'Banco de Desarrollo Económico y Social (BANDES)',
  'Banco de Comercio Exterior (BANCOEX)',
  'Banco Exterior',
  'Banco Fondo Común (BFC)',
  'Banco Caroní',
  'Banco Activo',
  'Banco Plaza',
  '100% Banco',
  'Bancamiga',
  'Bancaribe',
  'Banplus',
  'Mi Banco',
  'N58 Banco Digital',
  'DelSur Banco Universal',
  'Sofitasa',
  'BANGENTE',
  'Banco Internacional de Desarrollo (BID)',
  'Banco Venezolano de Crédito',
  'Citibank Venezuela',
];

/**
 * Convierte cadenas formateadas o numéricas a float.
 */
export const parsearNumeroFormateado = (texto) => {
  if (texto === null || texto === undefined) return 0;
  let s = String(texto).trim();
  if (s === '') return 0;
  s = s.replace(/[^0-9.,\-]/g, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  const decIdx = Math.max(lastDot, lastComma);

  if (decIdx >= 0) {
    const integerPart = s.slice(0, decIdx).replace(/[^0-9\-]/g, '');
    const fracPart = s.slice(decIdx + 1).replace(/[^0-9]/g, '');
    const composed = integerPart + '.' + fracPart;
    const n = parseFloat(composed);
    return isNaN(n) ? 0 : n;
  } else {
    const n = parseFloat(s.replace(/[^0-9\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
};

export const limpiarCampoPago = (campo, texto) => {
  const valor = String(texto ?? '');

  if (campo === 'monto') {
    return valor.replace(/[^0-9.,]/g, '');
  }

  if (campo === 'referencia' || campo === 'telefono') {
    return valor.replace(/[^0-9]/g, '').slice(0, campo === 'telefono' ? 11 : 30);
  }

  if (campo === 'cedula') {
    return filterKeyPress.cedula(valor);
  }

  if (campo === 'cuenta_origen') {
    return valor.replace(/[^0-9\-]/g, '').slice(0, 30);
  }

  if (campo === 'correo') {
    return valor.replace(/[^A-Za-z0-9@._\-+]/g, '').slice(0, 100);
  }

  if (campo === 'remitente') {
    return valor.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]/g, '').replace(/\s{2,}/g, ' ');
  }

  return valor;
};

/**
 * Valida los campos del formulario de pago según el método seleccionado y el pedido.
 * @param {Object} paymentForm - Datos del formulario
 * @param {string} selectedMethod - Método de pago ('Pago Movil', 'Transferencia', 'Zelle')
 * @param {Object} pedido - Objeto del pedido con el monto/total en USD
 * @param {number} [tasaDolar] - Tasa BCV para convertir el total a Bs
 * @returns {Array<string>} Lista de errores encontrados
 */
export const validarFormularioPago = (paymentForm, selectedMethod, pedido, tasaDolar = null) => {
  const errores = [];
  const totalUsd = parsearNumeroFormateado(pedido?.total || pedido?.monto || 0);
  // El monto se paga en Bs para Pago Movil/Transferencia y en USD para Zelle.
  const tasa = Number(tasaDolar || 0);
  const totalPedido = selectedMethod === 'Zelle'
    ? totalUsd
    : (tasa > 0 ? totalUsd * tasa : totalUsd);
  const moneda = selectedMethod === 'Zelle' ? 'USD' : 'Bs';
  const montoIngresado = parsearNumeroFormateado(paymentForm?.monto);
  const montoTexto = String(paymentForm?.monto ?? '').trim();

  // 1. Validar Monto
  if (!paymentForm?.monto || montoTexto === '' || !/^\d+(?:[.,]\d{1,2})?$/.test(montoTexto) || montoIngresado <= 0) {
    errores.push('• Debe ingresar un monto válido.');
  } else if (montoIngresado > totalPedido + 0.01) {
    errores.push(`• El monto no puede superar el total a pagar (${totalPedido.toFixed(2)} ${moneda}).`);
  } else if (Math.abs(montoIngresado - totalPedido) > 0.01) {
    errores.push(`• El monto (${montoIngresado.toFixed(2)} ${moneda}) debe coincidir con el total a pagar (${totalPedido.toFixed(2)} ${moneda}).`);
  }

  // 2. Validar Referencia (Zelle admite números y letras)
  const ref = (paymentForm?.referencia || '').trim();
  const esZelle = selectedMethod === 'Zelle';
  if (!ref) {
    errores.push('• Debe ingresar el número de referencia u operación.');
  } else if (ref.length < 4) {
    errores.push('• La referencia debe tener al menos 4 caracteres.');
  } else if (esZelle ? !/^[A-Za-z0-9]+$/.test(ref) : !/^\d+$/.test(ref)) {
    errores.push(esZelle
      ? '• La referencia de Zelle solo puede contener números y letras.'
      : '• La referencia debe contener solo números.');
  }

  // 3. Validaciones específicas por método de pago
  if (selectedMethod === 'Pago Movil') {
    const tel = (paymentForm?.telefono || '').trim();
    if (!tel) {
      errores.push('• Debe ingresar el número de teléfono.');
    } else {
      const errorTelefono = validatePhone(tel);
      if (errorTelefono) {
        errores.push(`• ${errorTelefono.replace(/^\*/, '').replace(/\*$/, '')}`);
      }
    }

    const cedula = (paymentForm?.cedula || '').trim();
    const errorCedula = validateField('cedula', cedula);
    if (errorCedula) {
      errores.push(cedula
        ? `• Cédula inválida. ${errorCedula.replace(/^\*/, '').replace(/\*$/, '')}`
        : '• Debe ingresar la cédula.');
    }

    const banco = (paymentForm?.banco_origen || '').trim();
    if (!banco) {
      errores.push('• Debe indicar el banco emisor.');
    } else if (!BANCOS_VENEZUELA.includes(banco)) {
      errores.push('• Seleccione un banco válido de la lista.');
    }
  } else if (selectedMethod === 'Transferencia') {
    const banco = (paymentForm?.banco_origen || '').trim();
    if (!banco) {
      errores.push('• Debe indicar el banco emisor.');
    } else if (!BANCOS_VENEZUELA.includes(banco)) {
      errores.push('• Seleccione un banco válido de la lista.');
    }

    const cedula = (paymentForm?.cedula || '').trim();
    const errorCedula = validateField('cedula', cedula);
    if (errorCedula) {
      errores.push(cedula
        ? `• Cédula inválida. ${errorCedula.replace(/^\*/, '').replace(/\*$/, '')}`
        : '• Debe ingresar la cédula.');
    }
  } else if (selectedMethod === 'Zelle') {
    const remitente = (paymentForm?.remitente || '').trim();
    if (!remitente) {
      errores.push('• Debe ingresar el nombre del titular de Zelle.');
    } else if (remitente.length < 3 || !/^[A-Za-zÁÉÍÓÚáéíóúÑñÜü\s]+$/.test(remitente)) {
      errores.push('• Ingrese un nombre de titular válido.');
    }
  }

  // 4. Comprobante obligatorio
  if (!paymentForm?.comprobante) {
    errores.push('• Debe adjuntar la imagen del comprobante de pago.');
  }

  return errores;
};