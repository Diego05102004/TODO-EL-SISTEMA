import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Alert,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import COLORS from '../../constants/colors';
import { API_BASE_URL } from '../../config/apiConfig';
import { getStoredToken } from '../../utils/jwt';
import { InvocarMetodo } from '../../utils/comunicadorApi';
import { isOfflineError } from '../../utils/api';
import { useConnectivity } from '../../hooks/useConnectivity';
import ConfirmModal from '../../components/common/ConfirmModal';
import {
  setPedidos,
  setLoading,
  setError,
  clearPedidos,
  upsertPedidos,
  appendPedidos,
  selectPedidos,
  selectPedidosLoading,
  selectPedidosError,
  selectLastFetch,
} from '../../redux/slices/ordersSlice';

const formatCurrency = (value) => {
  const numericValue = Number(value || 0);

  return new Intl.NumberFormat('es-VE', {
    style: 'currency',
    currency: 'VES',
    minimumFractionDigits: 2,
  }).format(numericValue);
};

const formatDate = (value) => {
  if (!value) return 'Sin fecha';

  try {
    const date = new Date(value);
    return date.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch (error) {
    return String(value);
  }
};

const getStatusColor = (status) => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus.includes('pend')) return '#F5B700';
  if (normalizedStatus.includes('cancel')) return '#D9534F';
  if (normalizedStatus.includes('entreg')) return '#2E9E5D';
  if (normalizedStatus.includes('proces') || normalizedStatus.includes('aprob')) return '#3B82F6';

  return '#6B7280';
};

const stripHtml = (value = '') => {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
};

const extractPedidosDesdeHtml = (html = '') => {
  if (typeof html !== 'string' || !html.includes('Pedido #')) {
    return [];
  }

  const lista = [];
  const regex = /<button[^>]*>\s*Pedido\s*#(\d+)\s*-\s*Fecha:\s*([^<]+?)\s*<\/button>[\s\S]*?<p>\s*<strong>Cliente:<\/strong>\s*([^|]+?)\s*\|\s*<strong>Cédula:<\/strong>\s*([^<]+?)\s*\|\s*<strong>Teléfono:<\/strong>\s*([^<]+?)\s*\|\s*<strong>Dirección:<\/strong>\s*([^<]+?)\s*\|\s*<strong>Descuento:<\/strong>\s*([^<]+?)\s*\|\s*<strong>Estatus:<\/strong>\s*(?:<span[^>]*>(.*?)<\/span>|([^<]+?))\s*<\/p>[\s\S]*?<td\s*colspan="4"\s*>\s*<strong>Total\s+con\s+Impuestos:<\/strong>\s*<\/td>\s*<td>\s*([\d.,]+)\s*BS\s*<\/td>/gi;

  let match;
  while ((match = regex.exec(html)) !== null) {
    const [, idFactura, fecha, cliente, cedula, telefono, direccion, descuento, estatusSpan, estatusPlain, total] = match;

    const clienteStripped = stripHtml(cliente).trim() || 'Cliente';
    const cedulaStripped = stripHtml(cedula).trim() || '';
    const telefonoStripped = stripHtml(telefono).trim() || '';
    const direccionStripped = stripHtml(direccion).trim() || '';

    const pedido = {
      id_factura: Number(idFactura),
      numero_factura: `#${idFactura}`,
      fecha: fecha.trim(),
      total: Number(String(total).replace('.', '').replace(',', '.').trim() || 0),
      estado: stripHtml(estatusSpan || estatusPlain || 'Borrador').trim() || 'Borrador',
      metodo: 'Sin método',
      cliente: clienteStripped,
      cedula: cedulaStripped,
      telefono: telefonoStripped,
      direccion: direccionStripped,
      descuento: stripHtml(descuento).trim() || '0%',
    };

    lista.push(pedido);
  }

  return lista;
};

const normalizePedido = (item = {}) => {
  if (!item || typeof item !== 'object') {
    return null;
  }

  const estado = item.estado ?? item.status ?? item.estatus ?? 'Borrador';

  let clienteNombre = 'Cliente';
  let clienteDetalle = {};
  const clienteOriginal = item.cliente;

  if (item.cliente_detalle && typeof item.cliente_detalle === 'object') {
    const nombre = item.cliente_detalle.nombre || '';
    const cedula = item.cliente_detalle.cedula || '';
    const telefono = item.cliente_detalle.telefono || '';
    const direccion = item.cliente_detalle.direccion || '';

    clienteDetalle = { nombre, cedula, telefono, direccion };
    clienteNombre = clienteDetalle.nombre || 'Cliente';
  } else if (item.cliente && typeof item.cliente === 'object') {
    clienteNombre = item.cliente.nombre ?? 'Cliente';
  } else if (typeof item.cliente === 'string') {
    clienteNombre = item.cliente;
  } else if (item.nombre_cliente) {
    clienteNombre = item.nombre_cliente;
  } else if (item.nombre) {
    clienteNombre = item.nombre;
  }

  return {
    id: item.id_factura ?? item.id ?? item.numero_factura ?? `${Date.now()}-${Math.random()}`,
    numero: item.numero_factura ?? item.numero ?? item.codigo ?? `FAC-${item.id_factura ?? ''}`,
    fecha: item.fecha ?? item.fecha_emision ?? item.created_at ?? new Date().toISOString(),
    total: Number(item.total ?? item.monto_total ?? item.monto ?? 0),
    estado: String(estado),
    metodo: item.metodo_pago ?? item.forma_pago ?? item.metodo ?? 'Sin método',
    cliente: clienteNombre,
    clienteDetalle,
    clienteOriginal,
    items: Array.isArray(item.items) ? item.items : (Array.isArray(item.detalles) ? item.detalles : []),
    acciones: item.acciones ?? {
      pagar: String(estado).toLowerCase().includes('borrador'),
      esperar_pago: String(estado).toLowerCase().includes('proceso'),
      descargar_factura: isFacturaDescargable(estado),
    },
    mensaje: item.mensaje ?? 'Pedido registrado.',
  };
};

const isFacturaDescargable = (estado = '') => {
  const normalized = String(estado || '').trim().toLowerCase();

  // "Pago procesado" (pagos en línea confirmados) y cualquier estado "Pagada"
  // (Pagada, Pagada en oficina) ya tienen factura emitida y descargable.
  return normalized.includes('pago procesado')
    || normalized.includes('pago-procesado')
    || normalized.includes('pagada');
};

const PEDIDOS_PER_PAGE = 20;

const extractPaginationFromResponse = (payload) => (
  payload?.data?.pagination
  ?? payload?.pagination
  ?? payload?.data?.data?.pagination
  ?? null
);

const extractFacturasFromResponse = (payload) => {
  if (!payload) return [];

  if (Array.isArray(payload)) return payload;

  const possibleCandidates = [
    payload?.data?.data?.facturas,
    payload?.data?.facturas,
    payload?.facturas,
    payload?.data?.data?.pedidos,
    payload?.data?.pedidos,
    payload?.pedidos,
  ];

  for (const candidate of possibleCandidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  const nestedData = payload?.data && typeof payload.data === 'object' ? payload.data : null;
  if (nestedData && nestedData.data && Array.isArray(nestedData.data.facturas)) {
    return nestedData.data.facturas;
  }

  if (typeof payload?.mensaje === 'string' && payload.mensaje.includes('Pedido #')) {
    return extractPedidosDesdeHtml(payload.mensaje);
  }

  return [];
};

const PedidoCard = React.memo(({ pedido, onPress, onDownload, onAnular }) => {
  const estado = String(pedido.estado || '').toLowerCase();
  const canDownload = isFacturaDescargable(pedido.estado);
  const isBorrador = estado.includes('borrador');

  let actionLabel = 'Descargar';
  let actionStyle = styles.secondaryAction;

  if (isBorrador) {
    actionLabel = 'Pagar';
    actionStyle = styles.primaryAction;
  } else if (estado.includes('proceso')) {
    actionLabel = canDownload ? 'Descargar' : 'En revisión';
    actionStyle = canDownload ? styles.successAction : styles.warningAction;
  }

  // Usar datos desencriptados de cliente_detalle si están disponibles
  const clienteNombre = pedido.clienteDetalle?.nombre || pedido.cliente || 'Cliente';
  const clienteCedula = pedido.clienteDetalle?.cedula || '';
  const clienteTelefono = pedido.clienteDetalle?.telefono || '';

  return (
    <View style={styles.card}>
      <TouchableOpacity onPress={() => onPress?.(pedido)} activeOpacity={0.85}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.label}>Factura</Text>
            <Text style={styles.numero}>{pedido.numero}</Text>
          </View>

          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(pedido.estado) }]}>
            <Text style={styles.statusText}>{pedido.estado}</Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Cliente:</Text>
          <Text style={styles.metaValue}>{clienteNombre}</Text>
        </View>

        {clienteCedula && (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Cédula:</Text>
            <Text style={styles.metaValue}>{clienteCedula}</Text>
          </View>
        )}

        {clienteTelefono && (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Teléfono:</Text>
            <Text style={styles.metaValue}>{clienteTelefono}</Text>
          </View>
        )}

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Fecha:</Text>
          <Text style={styles.metaValue}>{formatDate(pedido.fecha)}</Text>
        </View>



        <View style={styles.footerRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>{formatCurrency(pedido.total)}</Text>
        </View>
      </TouchableOpacity>

      {isBorrador && (
        <View style={styles.buttonRow}>
          <TouchableOpacity style={[styles.actionButton, styles.dangerAction]} onPress={() => onAnular?.(pedido)}>
            <Text style={styles.actionText}>Anular</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, actionStyle]} onPress={() => onPress?.(pedido)}>
            <Text style={styles.actionText}>{actionLabel}</Text>
          </TouchableOpacity>
        </View>
      )}

      {estado.includes('proceso') && !canDownload && (
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>El pago está siendo validado por un administrador.</Text>
        </View>
      )}

      {canDownload && (
        <TouchableOpacity style={[styles.actionButton, actionStyle]} onPress={() => onDownload?.(pedido)}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

const PedidosScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [refreshing, setRefreshing] = useState(false);
  const [anularModalVisible, setAnularModalVisible] = useState(false);
  const [pedidoToAnular, setPedidoToAnular] = useState(null);
  const [anulando, setAnulando] = useState(false);
  const [nextPage, setNextPage] = useState(1);
  const [totalItems, setTotalItems] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const { user, jwtPayload } = useSelector((state) => state.auth);
  const pedidos = useSelector(selectPedidos);
  const loading = useSelector(selectPedidosLoading);
  const error = useSelector(selectPedidosError);
  const lastFetch = useSelector(selectLastFetch);

  const pollingIntervalRef = useRef(null);
  const isScreenFocusedRef = useRef(true);
  const pedidosRef = useRef(pedidos);
  pedidosRef.current = pedidos;
  const { isOnline } = useConnectivity();
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const PEDIDOS_CACHE_KEY = '@casalai/pedidos_cache_v1';

  // Restaura la última lista de pedidos conocida cuando no hay datos en memoria
  // (p. ej. arranque en frío sin conexión).
  const restorePedidosFromCache = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(PEDIDOS_CACHE_KEY);
      if (!raw) return;
      const cached = JSON.parse(raw);
      if (Array.isArray(cached?.pedidos) && cached.pedidos.length > 0) {
        dispatch(setPedidos(cached.pedidos));
      }
    } catch (cacheError) {
      console.warn('[Pedidos] No se pudo leer la caché de pedidos:', cacheError?.message);
    }
  }, [dispatch]);

  const resolveCedulaUsuario = useCallback(() => (
    user?.cedula ||
    user?.cedula_usuario ||
    user?.documento ||
    jwtPayload?.cedula ||
    jwtPayload?.cedula_usuario ||
    jwtPayload?.documento ||
    ''
  ), [user, jwtPayload]);

  // Descarga una página de pedidos y la normaliza. La paginación ocurre en el
  // servidor a nivel de factura; si la API no devuelve meta de paginación se
  // comporta como antes (lista completa en la primera página).
  const fetchPedidosPage = useCallback(async (targetPage = 1) => {
    const response = await InvocarMetodo('gestionarFactura.php', 'default', {
      cedula: resolveCedulaUsuario(),
      page: targetPage,
      per_page: PEDIDOS_PER_PAGE,
    });

    const sourceList = extractFacturasFromResponse(response);
    const pagination = extractPaginationFromResponse(response);

    if (!sourceList.length) {
      const data = response?.data ?? response;
      const htmlFacturaList = typeof data?.mensaje === 'string' ? data.mensaje : '';
      const parsedHtmlPedidos = extractPedidosDesdeHtml(htmlFacturaList);
      if (parsedHtmlPedidos.length > 0) {
        return {
          normalized: parsedHtmlPedidos.map(normalizePedido).filter(Boolean),
          pagination,
        };
      }
    }

    return {
      normalized: sourceList.map(normalizePedido).filter(Boolean),
      pagination,
    };
  }, [resolveCedulaUsuario]);

  const applyPaginationMeta = useCallback((pagination, nextPageValue) => {
    const meta = pagination && typeof pagination === 'object' ? pagination : null;
    const total = Number(meta?.total_items);
    setTotalItems(Number.isFinite(total) ? total : null);
    // Acepta número o updater: el refresh de página 1 conserva las páginas
    // extra que el usuario ya cargó (no retrocede nextPage).
    setNextPage(typeof nextPageValue === 'function' ? nextPageValue : () => nextPageValue);
  }, []);

  const cargarPedidos = useCallback(async () => {
    if (!isScreenFocusedRef.current) return;

    try {
      // Solo mostrar el indicador de carga cuando no hay pedidos que mostrar
      // (primera carga). Los polls y refrescos en segundo plano actualizan
      // la lista sin interrumpir la experiencia del usuario.
      if (!pedidosRef.current || pedidosRef.current.length === 0) {
        dispatch(setLoading(true));
      }
      // No limpiar el error al inicio del poll: si la conexión es inestable el
      // banner parpadearía. Solo se limpia cuando una consulta tiene éxito.

      if (!resolveCedulaUsuario()) {
        dispatch(clearPedidos());
        dispatch(setError('No se pudo identificar la cédula del usuario para consultar sus pedidos.'));
        return;
      }

      const { normalized, pagination } = await fetchPedidosPage(1);

      // Página 1 vacía = el cliente no tiene facturas: limpiar la lista.
      // upsertPedidos conserva las páginas extra ya cargadas por scroll.
      if (normalized.length === 0) {
        dispatch(clearPedidos());
      } else {
        dispatch(upsertPedidos(normalized));
      }
      dispatch(setError(null));
      applyPaginationMeta(pagination, (current) => Math.max(current, 2));

      // Caché offline: guardar la lista completa conocida (página 1 fresca +
      // páginas adicionales ya cargadas), replicando el merge de upsertPedidos.
      const freshIds = new Set(normalized.map((pedido) => String(pedido.id)));
      const mergedCache = normalized.length > 0
        ? [
            ...normalized,
            ...(pedidosRef.current || []).filter(
              (pedido) => !freshIds.has(String(pedido.id))
            ),
          ]
        : [];
      AsyncStorage.setItem(PEDIDOS_CACHE_KEY, JSON.stringify({
        pedidos: mergedCache,
        savedAt: Date.now(),
      })).catch(() => {});
    } catch (err) {
      console.error('[Pedidos] Error al consultar facturas:', err);
      const offline = isOfflineError(err);
      dispatch(setError(
        offline
          ? 'Sin conexión. Mostrando tus últimos pedidos conocidos.'
          : (err?.message || 'No se pudieron cargar tus pedidos en este momento.')
      ));
      // NO borrar los pedidos en caché: en modo offline se conserva la última
      // lista conocida. Solo restaurar si la memoria está vacía.
      if (!pedidosRef.current || pedidosRef.current.length === 0) {
        restorePedidosFromCache();
      }
    } finally {
      dispatch(setLoading(false));
      setRefreshing(false);
    }
  }, [resolveCedulaUsuario, fetchPedidosPage, applyPaginationMeta, dispatch, restorePedidosFromCache]);

  const hasMorePedidos = totalItems !== null
    && nextPage <= Math.ceil(totalItems / PEDIDOS_PER_PAGE);

  // Scroll infinito: trae la siguiente página y la agrega al final de la lista.
  const cargarMasPedidos = useCallback(async () => {
    if (loadingMore || !hasMorePedidos || !isOnlineRef.current) return;

    const targetPage = nextPage;
    setLoadingMore(true);
    try {
      const { normalized, pagination } = await fetchPedidosPage(targetPage);
      if (normalized.length > 0) {
        dispatch(appendPedidos(normalized));
      }
      applyPaginationMeta(pagination, targetPage + 1);
    } catch (err) {
      console.warn('[Pedidos] Error al cargar más pedidos:', err?.message);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMorePedidos, nextPage, fetchPedidosPage, applyPaginationMeta, dispatch]);

  // Configurar polling para actualización en tiempo real
  const startPolling = useCallback(() => {
    // Limpiar intervalo existente
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    // Crear nuevo intervalo (30 segundos). Sin conexión se omite el poll para
    // ahorrar batería/datos; el banner de error permanece hasta reconectar.
    pollingIntervalRef.current = setInterval(() => {
      if (isScreenFocusedRef.current && isOnlineRef.current) {
        console.log('[Pedidos] Actualizando pedidos (polling)...');
        cargarPedidos();
      }
    }, 30000); // 30 segundos
  }, [cargarPedidos]);

  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  }, []);

  // Cargar pedidos al montar o cuando cambie el usuario
  useEffect(() => {
    if (!pedidosRef.current || pedidosRef.current.length === 0) {
      dispatch(setLoading(true));
    }
    cargarPedidos();
    startPolling();

    return () => {
      stopPolling();
    };
  }, [cargarPedidos, startPolling, stopPolling, dispatch]);

  // Al recuperar la conexión, refrescar pedidos y cerrar el aviso offline.
  useEffect(() => {
    if (isOnline && isScreenFocusedRef.current) {
      cargarPedidos();
    }
  }, [isOnline, cargarPedidos]);

  // Manejar foco de la pantalla
  useFocusEffect(
    useCallback(() => {
      isScreenFocusedRef.current = true;
      // Cargar pedidos cuando la pantalla gana foco (en segundo plano si ya
      // hay datos; el spinner solo aparece en la primera carga)
      if (!pedidosRef.current || pedidosRef.current.length === 0) {
        dispatch(setLoading(true));
      }
      cargarPedidos();

      return () => {
        isScreenFocusedRef.current = false;
      };
    }, [cargarPedidos, dispatch])
  );

  const [estadoFilter, setEstadoFilter] = useState(null);

  const estadosDisponibles = useMemo(() => (
    [...new Set(pedidos.map((item) => item.estado || 'Otros'))]
      .sort((a, b) => a.localeCompare(b, 'es'))
  ), [pedidos]);

  const pedidosFiltrados = useMemo(() => (
    estadoFilter === null
      ? pedidos
      : pedidos.filter((item) => (item.estado || 'Otros') === estadoFilter)
  ), [pedidos, estadoFilter]);

  useEffect(() => {
    console.log('[Pedidos] estadosDisponibles:', estadosDisponibles, '| total pedidos:', pedidos.length);
  }, [estadosDisponibles, pedidos.length]);

  const pedidosAgrupados = useMemo(() => {
    return pedidosFiltrados.reduce((accumulator, item) => {
      const key = item.estado || 'Otros';
      if (!accumulator[key]) {
        accumulator[key] = [];
      }
      accumulator[key].push(item);
      return accumulator;
    }, {});
  }, [pedidosFiltrados]);

  const handleAnularPedido = useCallback((pedido) => {
    setPedidoToAnular(pedido);
    setAnularModalVisible(true);
  }, []);

  const confirmarAnulacion = useCallback(async () => {
    if (!pedidoToAnular) return;

    setAnulando(true);
    setAnularModalVisible(false);

    try {
      const cedulaUsuario =
        user?.cedula ||
        user?.cedula_usuario ||
        user?.documento ||
        jwtPayload?.cedula ||
        jwtPayload?.cedula_usuario ||
        jwtPayload?.documento ||
        '';

      if (!cedulaUsuario) {
        Alert.alert('Error', 'No se pudo identificar la cédula del usuario.');
        return;
      }

      const idFactura = pedidoToAnular?.id_factura ?? pedidoToAnular?.id ?? pedidoToAnular?.numero;

      if (!idFactura) {
        Alert.alert('Error', 'No se pudo identificar el ID de la factura.');
        return;
      }

      const response = await InvocarMetodo('gestionarFactura.php', 'facturaanular', {
        id_factura: idFactura,
        cedula: cedulaUsuario,
      });

      if (response?.status === 'success' || response?.factura_id) {
        Alert.alert(
          'Éxito',
          response?.message || 'El pedido ha sido anulado exitosamente.',
          [
            {
              text: 'OK',
              onPress: () => {
                cargarPedidos(); // Refrescar después de anular
              },
            },
          ]
        );
      } else {
        throw new Error(response?.message || 'No se pudo anular el pedido.');
      }
    } catch (error) {
      console.error('[Pedidos] Error al anular pedido:', error);
      Alert.alert('Error', error?.message || 'No se pudo anular el pedido. Por favor, intente nuevamente.');
    } finally {
      setAnulando(false);
      setPedidoToAnular(null);
    }
  }, [pedidoToAnular, user, jwtPayload, cargarPedidos]);

  const cancelarAnulacion = useCallback(() => {
    setAnularModalVisible(false);
    setPedidoToAnular(null);
  }, []);

  const handleDownloadFactura = useCallback(async (pedidoSeleccionado) => {
    try {
      const idFactura = pedidoSeleccionado?.id_factura ?? pedidoSeleccionado?.id ?? pedidoSeleccionado?.numero;
      if (!idFactura) {
        console.warn('[Pedidos] No hay id de factura para descargar');
        return;
      }

      const url = `${API_BASE_URL}/descargarFactura.php?id_factura=${encodeURIComponent(idFactura)}`;
      const token = await getStoredToken();
      if (!token) {
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new Error(`No se pudo descargar la factura (HTTP ${response.status}).`);
      }

      const file = await response.blob();
      if (Platform.OS === 'web') {
        const objectUrl = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = `factura-${idFactura}.pdf`;
        link.click();
        URL.revokeObjectURL(objectUrl);
        return;
      }

      if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) {
        throw new Error('No está disponible la opción para compartir el archivo en este dispositivo.');
      }

      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo preparar el archivo de factura.'));
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.readAsDataURL(file);
      });
      const fileUri = `${FileSystem.cacheDirectory}factura-${idFactura}.pdf`;
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      await Sharing.shareAsync(fileUri, { mimeType: 'application/pdf' });
    } catch (error) {
      console.error('[Pedidos] Error al descargar factura:', error);
      Alert.alert('No se pudo descargar la factura', error?.message || 'Inténtalo nuevamente.');
    }
  }, []);

  const handlePedidoPress = useCallback((pedidoSeleccionado) => {
    if (String(pedidoSeleccionado.estado || '').toLowerCase().includes('borrador')) {
      navigation.navigate('Payment', { pedido: pedidoSeleccionado });
      return;
    }

    if (isFacturaDescargable(pedidoSeleccionado.estado)) {
      handleDownloadFactura(pedidoSeleccionado);
      return;
    }

    console.log('[Pedidos] Ver detalle del pedido:', pedidoSeleccionado);
  }, [navigation, handleDownloadFactura]);

  const renderGroup = useCallback(({ item }) => {
    const [groupKey, groupList] = item;

    return (
      <View style={styles.groupSection}>
        <Text style={styles.groupTitle}>{groupKey}</Text>
        {groupList.map((pedido) => (
          <PedidoCard
            key={pedido.id}
            pedido={pedido}
            onPress={handlePedidoPress}
            onDownload={handleDownloadFactura}
            onAnular={handleAnularPedido}
          />
        ))}
      </View>
    );
  }, [handlePedidoPress, handleDownloadFactura, handleAnularPedido]);

  if (loading && pedidos.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Cargando tus pedidos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Mis Pedidos</Text>
        <Text style={styles.headerSubtitle}>Historial de tus compras</Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={cargarPedidos}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {estadosDisponibles.length > 0 && (
        <View style={styles.filterContainer}>
          <TouchableOpacity
            style={[styles.filterChip, estadoFilter === null && styles.filterChipActive]}
            onPress={() => setEstadoFilter(null)}
          >
            <Text style={[styles.filterChipText, estadoFilter === null && styles.filterChipTextActive]}>
              Todos
            </Text>
          </TouchableOpacity>
          {estadosDisponibles.map((estado) => (
            <TouchableOpacity
              key={estado}
              style={[styles.filterChip, estadoFilter === estado && styles.filterChipActive]}
              onPress={() => setEstadoFilter(estadoFilter === estado ? null : estado)}
            >
              <Text style={[styles.filterChipText, estadoFilter === estado && styles.filterChipTextActive]}>
                {estado}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <FlatList
        data={Object.entries(pedidosAgrupados)}
        keyExtractor={([groupKey]) => groupKey}
        renderItem={renderGroup}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              cargarPedidos();
            }}
          />
        }
        contentContainerStyle={styles.listContent}
        onEndReached={() => {
          if (hasMorePedidos) {
            cargarMasPedidos();
          }
        }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? (
          <ActivityIndicator size="small" color={COLORS.primary} style={styles.footerLoader} />
        ) : null}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {estadoFilter === null
                ? 'No tienes pedidos registrados.'
                : `No hay pedidos con estado "${estadoFilter}".`}
            </Text>
          </View>
        }
      />

      <ConfirmModal
        visible={anularModalVisible}
        title="Anular Pedido"
        message={`¿Estás seguro de que deseas anular el pedido #${pedidoToAnular?.numero || pedidoToAnular?.id_factura}? Esta acción no se puede deshacer.`}
        onConfirm={confirmarAnulacion}
        onCancel={cancelarAnulacion}
        confirmText="Anular"
        cancelText="Cancelar"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  header: {
    padding: 16,
    backgroundColor: COLORS.primary,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.white,
    opacity: 0.9,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  filterContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  numero: {
    marginTop: 4,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  statusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  metaLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  metaValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '600',
  },
  footerRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primary,
  },
  actionButton: {
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryAction: {
    backgroundColor: COLORS.primary,
    flex: 1,
  },
  secondaryAction: {
    backgroundColor: '#407aef',
  },
  dangerAction: {
    backgroundColor: COLORS.danger,
    flex: 1,
  },
  warningAction: {
    backgroundColor: '#F5B700',
  },
  successAction: {
    backgroundColor: COLORS.success,
  },
  actionText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  infoBox: {
    marginTop: 12,
    backgroundColor: '#E8F3FF',
    borderRadius: 8,
    padding: 10,
  },
  infoText: {
    color: '#1dd862',
    fontSize: 12,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: '#FDECEC',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 12,
    marginTop: 12,
  },
  errorText: {
    color: '#B42318',
    fontSize: 14,
    marginBottom: 8,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  retryText: {
    color: '#fff',
    fontWeight: '700',
  },
  emptyBox: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 15,
  },
  footerLoader: {
    marginVertical: 16,
  },
  groupSection: {
    marginBottom: 18,
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'capitalize',
  },
});

export default PedidosScreen;
