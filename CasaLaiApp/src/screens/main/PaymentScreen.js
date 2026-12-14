import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { API_BASE_URL, PAGOS_IMAGE_STORAGE_PATH, buildPaymentImageUrl } from '../../config/apiConfig';
import { getTasaDolar } from '../../utils/tasa';
import { prepareImageForUpload, uploadMultipart } from '../../utils/imageUpload';
import { getStoredToken } from '../../utils/jwt';
import { InvocarMetodo } from '../../utils/comunicadorApi';
import { BANCOS_VENEZUELA, limpiarCampoPago, validarFormularioPago, parsearNumeroFormateado } from '../../validation/pagoValidation';
import { formatPhoneNumber } from '../../validation/profileValidation';

const PAYMENT_METHOD_ORDER = ['Pago Movil', 'Transferencia', 'Zelle'];

const formatCurrency = (value) => {
  const numericValue = Number(value || 0);
  // Los montos del pedido están expresados en dólares (divisas).
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(numericValue);
};

const formatBolivares = (valueUsd, tasa) => {
  const numericValue = Number(valueUsd || 0) * Number(tasa || 0);
  if (!numericValue) return null;
  return new Intl.NumberFormat('es-VE', {
    style: 'currency',
    currency: 'VES',
    minimumFractionDigits: 2,
  }).format(numericValue);
};

const normalizeAccounts = (payload) => {
  if (!payload) return [];

  let rawList = [];
  if (Array.isArray(payload)) rawList = payload;
  else if (Array.isArray(payload?.data)) rawList = payload.data;
  else if (Array.isArray(payload?.data?.cuentas)) rawList = payload.data.cuentas;
  else if (Array.isArray(payload?.cuentas)) rawList = payload.cuentas;
  else if (Array.isArray(payload?.data?.data?.cuentas)) rawList = payload.data.data.cuentas;

  return rawList
    .map((item) => {
      const metodos = typeof item.metodos === 'string'
        ? item.metodos.split(',').map((method) => method.trim()).filter(Boolean)
        : Array.isArray(item.metodos)
          ? item.metodos.filter(Boolean)
          : [];

      return {
        id_cuenta: item.id_cuenta ?? item.id ?? `${item.nombre_banco ?? 'cuenta'}-${item.numero_cuenta ?? Math.random()}`,
        nombre_banco: item.nombre_banco ?? 'Cuenta bancaria',
        numero_cuenta: item.numero_cuenta ?? '',
        rif_cuenta: item.rif_cuenta ?? '',
        telefono_cuenta: item.telefono_cuenta ?? '',
        correo_cuenta: item.correo_cuenta ?? '',
        metodos,
        estado: String(item.estado ?? 'habilitado').toLowerCase(),
      };
    })
    .filter((item) => item.estado === 'habilitado');
};

const buildMethodMap = (accounts) => {
  const grouped = {};
  PAYMENT_METHOD_ORDER.forEach((method) => {
    grouped[method] = [];
  });

  accounts.forEach((account) => {
    const methods = Array.isArray(account.metodos) && account.metodos.length
      ? account.metodos
      : ['Transferencia'];

    methods.forEach((method) => {
      if (PAYMENT_METHOD_ORDER.includes(method)) {
        grouped[method].push(account);
      }
    });
  });

  return grouped;
};

// Datos de la cuenta destino que se le muestran al cliente según el método.
const getAccountDisplayRows = (method, cuenta) => {
  if (!cuenta) return [];
  switch (method) {
    case 'Pago Movil':
      return [
        cuenta.nombre_banco ? { label: 'Banco', value: cuenta.nombre_banco } : null,
        cuenta.telefono_cuenta ? { label: 'Teléfono', value: cuenta.telefono_cuenta } : null,
        cuenta.rif_cuenta ? { label: 'RIF / Cédula', value: cuenta.rif_cuenta } : null,
      ].filter(Boolean);
    case 'Transferencia':
      return [
        cuenta.nombre_banco ? { label: 'Banco', value: cuenta.nombre_banco } : null,
        cuenta.numero_cuenta ? { label: 'Cuenta', value: cuenta.numero_cuenta } : null,
        cuenta.rif_cuenta ? { label: 'RIF / Cédula', value: cuenta.rif_cuenta } : null,
      ].filter(Boolean);
    case 'Zelle':
      return [
        cuenta.correo_cuenta ? { label: 'Correo electrónico', value: cuenta.correo_cuenta } : null,
        cuenta.telefono_cuenta ? { label: 'Teléfono', value: cuenta.telefono_cuenta } : null,
      ].filter(Boolean);
    default:
      return [];
  }
};

// El monto se pide en bolívares para Pago Movil/Transferencia y en dólares para Zelle.
const getExpectedAmount = (method, totalUsd, tasa) => {
  const usd = Number(totalUsd || 0);
  if (method === 'Zelle') return usd;
  const rate = Number(tasa || 0);
  return rate > 0 ? usd * rate : usd;
};

const getAmountCurrencyLabel = (method) => (method === 'Zelle' ? 'USD' : 'Bs');

const getPaymentFormFields = (method, cuenta, totalUsd, tasa) => {
  const expected = getExpectedAmount(method, totalUsd, tasa).toFixed(2);
  const currency = getAmountCurrencyLabel(method);

  switch (method) {
    case 'Pago Movil':
      return [
        { key: 'banco_origen', label: 'Banco emisor', placeholder: 'Seleccione un banco', keyboardType: 'default', maxLength: 50 },
        { key: 'referencia', label: 'Referencia', placeholder: 'Ej. 123456', keyboardType: 'number-pad', maxLength: 20 },
        { key: 'telefono', label: 'Teléfono', placeholder: 'Formato: 0400-000-0000', keyboardType: 'phone-pad', maxLength: 15 },
        { key: 'cedula', label: 'Cédula', placeholder: '1.234.567 o 12.345.678', keyboardType: 'numeric', maxLength: 10 },
        { key: 'monto', label: `Monto a pagar (${currency})`, placeholder: expected, keyboardType: 'decimal-pad' },
      ];
    case 'Transferencia':
      return [
        { key: 'banco_origen', label: 'Banco emisor', placeholder: 'Ej. Banesco', keyboardType: 'default', maxLength: 50 },
        { key: 'cedula', label: 'Cédula', placeholder: '1.234.567 o 12.345.678', keyboardType: 'numeric', maxLength: 10 },
        { key: 'referencia', label: 'Referencia', placeholder: 'Ej. 123456', keyboardType: 'number-pad', maxLength: 30 },
        { key: 'monto', label: `Monto a pagar (${currency})`, placeholder: expected, keyboardType: 'decimal-pad' },
      ];
    case 'Zelle':
      return [
        { key: 'remitente', label: 'Nombre del titular de Zelle', placeholder: 'Ej. Ana García', keyboardType: 'default', maxLength: 80 },
        { key: 'referencia', label: 'Referencia', placeholder: 'Ej. ZL-123456 o ABC123', keyboardType: 'default', maxLength: 30, alphanumeric: true },
        { key: 'monto', label: `Monto a pagar (${currency})`, placeholder: expected, keyboardType: 'decimal-pad' },
      ];
    default:
      return [];
  }
};


const PaymentScreen = () => {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const pedido = route.params?.pedido || null;

  const [tasaDolar, setTasaDolar] = useState(null);

  const [cuentas, setCuentas] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [selectedCuenta, setSelectedCuenta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentSuccessVisible, setPaymentSuccessVisible] = useState(false);
  const [paymentSuccessMessage, setPaymentSuccessMessage] = useState('');
  const [paymentForm, setPaymentForm] = useState({
    referencia: '',
    monto: '',
    telefono: '',
    banco_origen: '',
    cedula: '',
    remitente: '',
    comprobante: '',
    comprobanteName: '',
  });
  const [validationErrors, setValidationErrors] = useState([]);
  const [bankSelectorVisible, setBankSelectorVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const methodGroups = useMemo(() => buildMethodMap(cuentas), [cuentas]);
  const availableMethods = PAYMENT_METHOD_ORDER.filter((method) => (methodGroups[method]?.length || 0) > 0);
  const paymentFormFields = useMemo(
    () => getPaymentFormFields(selectedMethod, selectedCuenta, pedido?.total || pedido?.monto || 0, tasaDolar),
    [selectedMethod, selectedCuenta, pedido, tasaDolar]
  );

  useEffect(() => {
    getTasaDolar().then((tasa) => {
      if (tasa) setTasaDolar(tasa);
    });
  }, []);

  useEffect(() => {
    const obtenerCuentas = async () => {
      try {
        setLoading(true);
        const response = await InvocarMetodo('cuentas.php', 'default', {});
        const data = normalizeAccounts(response);
        setCuentas(data);

        if (data.length > 0) {
          const methodsForAccounts = buildMethodMap(data);
          const firstMethod = PAYMENT_METHOD_ORDER.find(
            (method) => methodsForAccounts[method].length > 0
          ) || 'Transferencia';
          setSelectedMethod(firstMethod);
          setSelectedCuenta(data.find((cuenta) => cuenta.metodos.includes(firstMethod)) || data[0]);
        }
      } catch (error) {
        Alert.alert('Error', error?.message || 'No se pudieron cargar las cuentas bancarias.');
      } finally {
        setLoading(false);
      }
    };

    obtenerCuentas();
  }, []);

  useEffect(() => {
    if (!selectedMethod && availableMethods.length > 0) {
      setSelectedMethod(availableMethods[0]);
    }
  }, [availableMethods, selectedMethod]);

  useEffect(() => {
    if (!selectedMethod) return;

    const candidates = methodGroups[selectedMethod] || [];
    if (!selectedCuenta || !candidates.some((cuenta) => cuenta.id_cuenta === selectedCuenta.id_cuenta)) {
      setSelectedCuenta(candidates[0] || null);
    }
  }, [selectedMethod, methodGroups, selectedCuenta]);

  const resetPaymentForm = () => {
    // El monto esperado depende del método: Bs para Pago Movil/Transferencia,
    // USD para Zelle.
    const defaultAmount = getExpectedAmount(
      selectedMethod,
      pedido?.total || pedido?.monto || 0,
      tasaDolar
    ).toFixed(2);

    setPaymentForm({
      referencia: '',
      monto: defaultAmount,
      telefono: '',
      banco_origen: '',
      cedula: '',
      remitente: '',
      comprobante: '',
      comprobanteName: '',
    });
    setValidationErrors([]);
  };

  const navigateToPedidos = () => {
    try {
      navigation.navigate('Main', { screen: 'Pedidos' });
    } catch (error) {
      try {
        navigation.navigate('Pedidos');
      } catch (navError) {
        navigation.goBack();
      }
    }
  };

  const handleConfirmPayment = () => {
    if (!selectedMethod || !selectedCuenta) {
      Alert.alert('Atención', 'Seleccione un método de pago y una cuenta bancaria.');
      return;
    }

    resetPaymentForm();
    setShowPaymentForm(true);
  };

  const handlePickComprobante = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permiso requerido', 'Necesitas permitir acceso a la galería para adjuntar el comprobante.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]) {
        return;
      }

      const asset = result.assets[0];
      setPaymentForm((previous) => ({
        ...previous,
        comprobante: asset.uri,
        comprobanteName: asset.fileName || 'comprobante.jpg',
      }));
    } catch (error) {
      Alert.alert('Error', error?.message || 'No se pudo adjuntar el comprobante.');
    }
  };

  const handleSubmitPaymentForm = async () => {
    if (!selectedMethod || !selectedCuenta) {
      Alert.alert('Error', 'Debe seleccionar un método de pago y cuenta.');
      return;
    }

    // Ejecución de la validación exportada desde src/validation/pagoValidation.js
    const erroresValidacion = validarFormularioPago(paymentForm, selectedMethod, pedido, tasaDolar);
    setValidationErrors(erroresValidacion);
    if (erroresValidacion.length > 0) {
      return;
    }

    const facturaId = pedido?.id_factura ?? pedido?.id ?? pedido?.numero ?? null;
    const cuentaId = selectedCuenta?.id_cuenta ?? null;

    if (!facturaId || !cuentaId) {
      Alert.alert('Datos incompletos', 'No se pudo identificar la factura o cuenta.');
      return;
    }

    setIsSubmitting(true);

    const montoNum = parsearNumeroFormateado(paymentForm.monto);
    const refClean = paymentForm.referencia.trim();

    // El backend registra el monto siempre en bolívares: para Zelle el
    // usuario ingresa en USD y aquí se convierte con la tasa BCV.
    const tasaEnvio = Number(tasaDolar || 0);
    if (selectedMethod === 'Zelle' && tasaEnvio <= 0) {
      Alert.alert('Tasa no disponible', 'No se pudo obtener la tasa de cambio para convertir el pago a bolívares. Verifica tu conexión e intenta nuevamente.');
      setIsSubmitting(false);
      return;
    }
    const montoBs = selectedMethod === 'Zelle' ? montoNum * tasaEnvio : montoNum;

    let detalleObservaciones = '';
    if (selectedMethod === 'Pago Movil') {
      detalleObservaciones = `Banco Pagador: ${paymentForm.banco_origen.trim()} | Tel. Pagador: ${paymentForm.telefono.trim()} | Cédula: ${paymentForm.cedula.trim()}`;
    } else if (selectedMethod === 'Transferencia') {
      detalleObservaciones = `Banco Origen: ${paymentForm.banco_origen.trim()} | Cédula: ${paymentForm.cedula.trim()}`;
    } else if (selectedMethod === 'Zelle') {
      detalleObservaciones = `Titular Zelle: ${paymentForm.remitente.trim()} | Monto USD: ${montoNum.toFixed(2)}`;
    }

    try {
      // Convertimos a JPEG siempre (la galería puede entregar HEIC y el
      // backend solo acepta jpg/jpeg/png/gif/webp).
      const prepared = await prepareImageForUpload(paymentForm.comprobante, 'comprobante');

      const token = await getStoredToken();
      if (!token) {
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      // uploadAsync multipart nativo: el polyfill de fetch de Expo no
      // soporta partes {uri,name,type} de FormData ("Unsupported FormDataPart").
      const result = await uploadMultipart(
        `${API_BASE_URL}/pagos.php`,
        'comprobante',
        prepared,
        {
          funcion: 'pago_ingresar',
          factura: String(facturaId),
          cuenta: String(cuentaId),
          tipo: String(selectedMethod),
          monto: String(Math.round(montoBs * 100) / 100),
          referencia: refClean,
          fecha: new Date().toISOString().slice(0, 10),
          observaciones: detalleObservaciones,
        },
        token
      );

      const nestedData = result && typeof result === 'object' && result.data ? result.data : result;
      const successStatus =
        result?.status === 'success' ||
        nestedData?.status === 'success' ||
        result?.success === true ||
        nestedData?.success === true ||
        !!(nestedData?.pago_id || nestedData?.factura_id);

      if (!successStatus) {
        throw new Error(result?.message || nestedData?.message || 'Error al procesar el pago.');
      }

      setShowPaymentForm(false);
      const msgExito = result?.message || nestedData?.message || 'El pago fue registrado de forma exitosa, solo debe esperar a que sea verificado por el administrador.';
      setPaymentSuccessMessage(msgExito === 'Operación exitosa' ? 'El pago fue registrado de forma exitosa, solo debe esperar a que sea verificado por el administrador.' : msgExito);
      setPaymentSuccessVisible(true);
    } catch (error) {
      console.error('[Payment] Error registrando pago:', error);
      Alert.alert('No se pudo registrar el pago', error?.message || 'Verifique los datos e intente nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Cargando métodos de pago...</Text>
      </View>
    );
  }

  const totalPedidoUsd = Number(pedido?.total || pedido?.monto || 0);
  const totalPedidoBs = formatBolivares(totalPedidoUsd, tasaDolar);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.navigate('Pedidos')}>
          <Ionicons name="arrow-back" size={24} color={colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pagos</Text>
        <View style={styles.backButtonSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.orderCard}>
          <Text style={styles.sectionTitle}>Pedido seleccionado</Text>
          <View style={styles.orderRow}>
            <Text style={styles.orderLabel}>Factura</Text>
            <Text style={styles.orderValue}>{pedido?.numero || pedido?.numero_factura || 'Sin número'}</Text>
          </View>
          <View style={styles.orderRow}>
            <Text style={styles.orderLabel}>Estado</Text>
            <Text style={styles.orderValue}>{pedido?.estado || 'Borrador'}</Text>
          </View>
          <View style={styles.orderRow}>
            <Text style={styles.orderLabel}>Total (USD)</Text>
            <Text style={styles.orderValue}>{formatCurrency(totalPedidoUsd)}</Text>
          </View>
          {totalPedidoBs ? (
            <View style={styles.orderRow}>
              <Text style={styles.orderLabel}>Equivalente en Bs.</Text>
              <Text style={styles.orderValueBs}>{totalPedidoBs}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Elige un método de pago</Text>
        <View style={styles.methodList}>
          {availableMethods.length === 0 ? (
            <Text style={styles.emptyMethods}>No hay cuentas habilitadas para pagar en este momento.</Text>
          ) : (
            availableMethods.map((method) => (
              <TouchableOpacity
                key={method}
                style={[styles.methodButton, selectedMethod === method && styles.methodButtonSelected]}
                onPress={() => setSelectedMethod(method)}
              >
                <Text style={[styles.methodButtonText, selectedMethod === method && styles.methodButtonTextSelected]}>{method}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        {selectedMethod && methodGroups[selectedMethod]?.length > 0 && (
          <View style={styles.accountList}>
            <Text style={styles.sectionTitle}>Cuentas disponibles</Text>
            {methodGroups[selectedMethod].map((cuenta) => {
              const displayRows = getAccountDisplayRows(selectedMethod, cuenta);
              return (
                <TouchableOpacity
                  key={cuenta.id_cuenta}
                  style={[styles.accountCard, selectedCuenta?.id_cuenta === cuenta.id_cuenta && styles.accountCardSelected]}
                  onPress={() => setSelectedCuenta(cuenta)}
                >
                  <View style={styles.accountHeader}>
                    <Ionicons name="card-outline" size={18} color={colors.primary} />
                    <Text style={styles.accountName}>{cuenta.nombre_banco || 'Cuenta'}</Text>
                  </View>

                  {displayRows.map((row) => (
                    <Text key={row.label} style={styles.accountInfo}>
                      {row.label}: {row.value}
                    </Text>
                  ))}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {selectedCuenta && (
          <View style={styles.paymentSummaryCard}>
            <Text style={styles.sectionTitle}>Resumen para pagar</Text>
            <Text style={styles.summaryText}>Método: {selectedMethod}</Text>
            {getAccountDisplayRows(selectedMethod, selectedCuenta).map((row) => (
              <Text key={row.label} style={styles.summaryText}>
                {row.label}: {row.value}
              </Text>
            ))}
            {(() => {
              const expected = getExpectedAmount(selectedMethod, totalPedidoUsd, tasaDolar);
              const currency = getAmountCurrencyLabel(selectedMethod);
              return (
                <>
                  <Text style={styles.summaryText}>
                    Monto a pagar: {currency === 'USD' ? formatCurrency(expected) : `${expected.toFixed(2)} Bs`}
                  </Text>
                  {currency === 'Bs' && totalPedidoBs ? (
                    <Text style={styles.summaryBs}>≈ {totalPedidoBs} (total del pedido en divisas)</Text>
                  ) : null}
                  {currency === 'USD' && tasaDolar ? (
                    <Text style={styles.summaryBs}>≈ {formatBolivares(expected, tasaDolar)} (equivalente en bolívares)</Text>
                  ) : null}
                </>
              );
            })()}

            <TouchableOpacity style={styles.confirmButton} onPress={handleConfirmPayment}>
              <Text style={styles.confirmButtonText}>Confirmar Pago</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <Modal visible={showPaymentForm} transparent animationType="slide" onRequestClose={() => setShowPaymentForm(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.paymentFormContainer, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Registrar {selectedMethod}</Text>
              <TouchableOpacity onPress={() => setShowPaymentForm(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.formContent} showsVerticalScrollIndicator={false}>
              {paymentFormFields.map((field) => (
                <View key={field.key} style={styles.formField}>
                  <Text style={styles.formLabel}>{field.label}</Text>
                  {field.key === 'banco_origen' ? (
                    <TouchableOpacity
                      style={[styles.formInput, styles.selectInput, validationErrors.length > 0 && styles.formInputError]}
                      onPress={() => setBankSelectorVisible(true)}
                    >
                      <Text style={paymentForm.banco_origen ? styles.selectValue : styles.selectPlaceholder}>
                        {paymentForm.banco_origen || 'Seleccione un banco'}
                      </Text>
                      <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
                    </TouchableOpacity>
                  ) : (
                    <TextInput
                      style={[styles.formInput, validationErrors.length > 0 && styles.formInputError]}
                      value={paymentForm[field.key]}
                      onChangeText={(value) => {
                        // Zelle permite referencia alfanumérica (números y letras).
                        let filteredValue = field.alphanumeric
                          ? String(value ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, field.maxLength || 30)
                          : limpiarCampoPago(field.key, value);

                      if (field.key === 'telefono') {
                        filteredValue = formatPhoneNumber(value);
                      }

                      if (field.key === 'monto') {
                        const montoMaximo = getExpectedAmount(
                          selectedMethod,
                          pedido?.total || pedido?.monto || 0,
                          tasaDolar
                        );
                        const montoIngresado = parsearNumeroFormateado(filteredValue);

                        if (montoIngresado > montoMaximo) {
                          filteredValue = (Math.floor(montoMaximo * 100) / 100).toFixed(2);
                        }
                      }

                      setPaymentForm((previous) => ({ ...previous, [field.key]: filteredValue }));
                      setValidationErrors([]);
                      }}
                      placeholder={field.placeholder}
                      placeholderTextColor={colors.placeholder}
                      keyboardType={field.keyboardType || 'default'}
                      maxLength={field.maxLength || 200}
                    />
                  )}
                </View>
              ))}

              {validationErrors.length > 0 ? (
                <View style={styles.validationBox}>
                  <Text style={styles.validationTitle}>Revisa los datos ingresados:</Text>
                  {validationErrors.map((error, index) => (
                    <Text key={`${error}-${index}`} style={styles.validationText}>{error}</Text>
                  ))}
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.uploadButton, validationErrors.length > 0 && styles.uploadButtonError]}
                onPress={() => {
                  setValidationErrors([]);
                  handlePickComprobante();
                }}
              >
                <Ionicons name="image-outline" size={18} color={colors.primary} />
                <Text style={styles.uploadButtonText}>
                  {paymentForm.comprobanteName ? paymentForm.comprobanteName : 'Adjuntar comprobante'}
                </Text>
              </TouchableOpacity>

              {paymentForm.comprobante ? (
                <Image source={{ uri: paymentForm.comprobante }} style={styles.comprobantePreview} resizeMode="cover" />
              ) : null}

              <TouchableOpacity style={styles.submitButton} onPress={handleSubmitPaymentForm} disabled={isSubmitting}>
                <Text style={styles.submitButtonText}>{isSubmitting ? 'Enviando...' : 'Enviar Pago'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={bankSelectorVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBankSelectorVisible(false)}
      >
        <View style={styles.bankSelectorOverlay}>
          <View style={styles.bankSelectorCard}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Seleccione el banco de origen</Text>
              <TouchableOpacity onPress={() => setBankSelectorVisible(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.bankList}>
              {BANCOS_VENEZUELA.map((banco) => (
                <TouchableOpacity
                  key={banco}
                  style={styles.bankOption}
                  onPress={() => {
                    setPaymentForm((previous) => ({ ...previous, banco_origen: banco }));
                    setValidationErrors([]);
                    setBankSelectorVisible(false);
                  }}
                >
                  <Text style={styles.bankOptionText}>{banco}</Text>
                  {paymentForm.banco_origen === banco ? (
                    <Ionicons name="checkmark" size={20} color={colors.primary} />
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent={true}
        visible={paymentSuccessVisible}
        onRequestClose={() => {
          setPaymentSuccessVisible(false);
          navigateToPedidos();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.successModalCard}>
            <Ionicons name="checkmark-circle" size={52} color={colors.success || '#22c55e'} />
            <Text style={styles.successTitle}>Pago registrado</Text>
            <Text style={styles.successText}>{paymentSuccessMessage}</Text>

            <TouchableOpacity
              style={styles.successPrimaryButton}
              onPress={() => {
                setPaymentSuccessVisible(false);
                navigateToPedidos();
              }}
            >
              <Text style={styles.successPrimaryText}>Ver pedidos</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingBottom: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  backButtonSpacer: {
    width: 36,
  },
  headerTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.white,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingText: {
    marginTop: 12,
    color: colors.textSecondary,
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 12,
  },
  orderCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  orderLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  orderValue: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
  },
  orderValueBs: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
  },
  methodList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  methodButton: {
    backgroundColor: colors.lightGray,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: 8,
  },
  methodButtonSelected: {
    backgroundColor: colors.primary,
  },
  methodButtonText: {
    color: colors.text,
    fontWeight: '700',
    fontSize: 13,
  },
  methodButtonTextSelected: {
    color: colors.white,
  },
  emptyMethods: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  accountList: {
    marginBottom: 18,
  },
  accountCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  accountCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary + '14',
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  accountName: {
    marginLeft: 8,
    fontWeight: '700',
    color: colors.text,
    fontSize: 15,
  },
  accountInfo: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 4,
  },
  paymentSummaryCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  summaryText: {
    color: colors.text,
    fontSize: 14,
    marginBottom: 6,
  },
  summaryBs: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  confirmButton: {
    marginTop: 16,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
  successModalCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 22,
    marginHorizontal: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  successTitle: {
    marginTop: 12,
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  successText: {
    marginTop: 10,
    color: colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  successPrimaryButton: {
    marginTop: 18,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    width: '100%',
    alignItems: 'center',
  },
  successPrimaryText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  paymentFormContainer: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 20,
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  formContent: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 8,
  },
  formField: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  formInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.lightGray,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 14,
  },
  formInputError: {
    borderColor: colors.danger,
  },
  selectInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectValue: {
    color: colors.text,
    fontSize: 14,
    flex: 1,
  },
  selectPlaceholder: {
    color: colors.placeholder,
    fontSize: 14,
    flex: 1,
  },
  validationBox: {
    borderWidth: 1,
    borderColor: colors.danger + '66',
    borderRadius: 10,
    backgroundColor: colors.danger + '14',
    padding: 12,
    marginBottom: 14,
  },
  validationTitle: {
    color: colors.danger,
    fontWeight: '700',
    marginBottom: 4,
  },
  validationText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 20,
  },
  bankSelectorOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  bankSelectorCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  bankList: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  bankOption: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 10,
  },
  bankOptionText: {
    color: colors.text,
    fontSize: 14,
    flex: 1,
    paddingRight: 12,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 14,
    backgroundColor: colors.primary + '14',
  },
  uploadButtonError: {
    borderColor: colors.danger,
  },
  uploadButtonText: {
    marginLeft: 8,
    color: colors.primary,
    fontWeight: '600',
    flexShrink: 1,
  },
  comprobantePreview: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: colors.lightGray,
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitButtonText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
});

export default PaymentScreen;