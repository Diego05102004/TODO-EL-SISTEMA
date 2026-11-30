import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { InvocarMetodo } from '../utils/comunicadorApi';
import { buildProductImageUrl } from '../config/apiConfig';
import { isOfflineError } from '../utils/api';

const PRODUCTS_CACHE_KEY = '@casalai/products_cache_v1';

// Mapeo de imágenes de productos
const productImages = {
  'producto-1': require('../assets/images/producto-1.jpg'),
  'producto-2': require('../assets/images/producto-2.jpg'),
  'producto-3': require('../assets/images/producto-3.jpg'),
  'producto-4': require('../assets/images/producto-4.jpg'),
  'producto-5': require('../assets/images/producto-5.jpg'),
  'producto-6': require('../assets/images/producto-6.jpg'),
  'producto-7': require('../assets/images/producto-7.jpg'),
  'producto-8': require('../assets/images/producto-8.jpg'),
  'default': require('../assets/images/producto-default.jpg'),
};

// Función para obtener la imagen de un producto
const resolveProductImage = (imageValue) => {
  if (typeof imageValue !== 'string' || !imageValue.trim()) {
    return {
      image: null,
      imageSource: productImages.default,
    };
  }

  const value = imageValue.trim();
  const localImage = productImages[value];
  if (localImage) {
    return {
      image: value,
      imageSource: localImage,
    };
  }

  const imageUrl = buildProductImageUrl(value);

  return {
    image: imageUrl,
    imageSource: { uri: imageUrl },
  };
};

const adaptProduct = (product) => {
  const image = resolveProductImage(product.imagen || product.image);

  return {
    ...product,
    id: Number(product.id_producto ?? product.id ?? 0),
    name: product.nombre || product.name || 'Producto',
    description: product.descripcion || product.description || '',
    brand: product.marca || product.nombre_marca || product.marca_nombre || product.brand || '',
    model: product.modelo || product.nombre_modelo || product.modelo_nombre || product.model || '',
    features: product.caracteristicas || product.caracteristica || product.features || '',
    price: Number(product.precio ?? product.price) || 0,
    stock: Number(product.stock ?? product.existencia) || 0,
    existencia: Number(product.stock ?? product.existencia) || 0,
    category: product.categoria_nombre || product.categoria || product.category || String(product.categoria_id || 'otros'),
    ...image,
  };
};

const adaptCombo = (combo = {}) => {
  const image = resolveProductImage(combo.imagen || combo.image);

  return {
    ...combo,
    id: Number(combo.id_combo ?? combo.id ?? 0),
    name: combo.nombre_combo || combo.nombre || combo.name || 'Combo',
    description: combo.descripcion || combo.description || '',
    price: Number(combo.precio_final ?? combo.precio_total ?? combo.precio ?? 0),
    ...image,
    products: Array.isArray(combo.productos) ? combo.productos.map((product) => ({
      ...product,
      id: Number(product.id_producto ?? product.id ?? 0),
      name: product.nombre_producto || product.nombre || product.name || 'Producto',
      quantity: Number(product.cantidad ?? product.quantity ?? 1),
      price: Number(product.precio ?? product.price ?? 0),
      stock: Number(product.stock ?? product.existencia) || 0,
      existencia: Number(product.stock ?? product.existencia) || 0,
      imagen: resolveProductImage(product.imagen).image,
    })) : [],
    category: 'combos',
    type: 'combo',
    isCombo: true,
  };
};

const groupProductsByCategory = (products) => products.reduce((groups, product) => {
  const category = product.category.toLowerCase();
  if (!groups[category]) {
    groups[category] = [];
  }
  groups[category].push(product);
  return groups;
}, {});

const sampleProducts = {
  featured: [
    {
      id: 'f1',
      name: 'Oferta Especial - Impresora EPSON',
      price: 199.99,
      originalPrice: 249.99,
      image: 'producto-1',
      imageSource: productImages['producto-1'],
      category: 'impresoras',
      description: 'Impresora multifunción EPSON con 30% de descuento',
      isFeatured: true
    },
    {
      id: 'f2',
      name: 'Paquete Tintas EPSON',
      price: 49.99,
      originalPrice: 69.99,
      image: 'producto-2',
      imageSource: productImages['producto-2'],
      category: 'tintas',
      description: 'Paquete de tintas EPSON para impresoras de inyección',
      isFeatured: true
    },
    {
      id: 'f3',
      name: 'Cartucho HP 301XL',
      price: 24.99,
      originalPrice: 34.99,
      image: 'producto-3',
      imageSource: productImages['producto-3'],
      category: 'cartuchos',
      description: 'Cartucho de tóner negro de alta capacidad',
      isFeatured: true
    }
  ],
  impresoras: [
    {
      id: 'i1',
      name: 'Impresora EPSON L380',
      image: 'producto-4',
      imageSource: productImages['producto-4'],
      price: 249.99,
      category: 'impresoras',
      description: 'Impresora multifunción con sistema de tinta continua',
      isFeatured: false
    },
    {
      id: 'i2',
      name: 'HP LaserJet Pro M404dn',
      image: 'producto-5',
      imageSource: productImages['producto-5'],
      price: 329.99,
      category: 'impresoras',
      description: 'Impresora láser monocromática de alto rendimiento',
      isFeatured: false
    },
    {
      id: 'i3',
      name: 'EPSON EcoTank L3150',
      image: 'producto-6',
      imageSource: productImages['producto-6'],
      price: 299.99,
      category: 'impresoras',
      description: 'Impresora de tanque de tinta de alta capacidad',
      isFeatured: false
    },
    {
      id: 'i4',
      name: 'Brother HL-L2350DW',
      image: 'producto-7',
      imageSource: productImages['producto-7'],
      price: 199.99,
      category: 'impresoras',
      description: 'Impresora láser inalámbrica compacta',
      isFeatured: false
    }
  ],
  tintas: [
    {
      id: 't1',
      name: 'Tinta EPSON 664 Negro',
      image: 'producto-8',
      imageSource: productImages['producto-8'],
      price: 12.99,
      category: 'tintas',
      description: 'Cartucho de tinta negra para impresoras EPSON',
      isFeatured: false
    },
    {
      id: 't2',
      name: 'Tinta HP 664 Tricolor',
      image: 'producto-1',
      imageSource: productImages['producto-1'],
      price: 15.99,
      category: 'tintas',
      description: 'Juego de tintas de colores para impresoras HP',
      isFeatured: false
    },
    {
      id: 't3',
      name: 'Tinta Canon PG-245 Negro',
      image: 'producto-2',
      imageSource: productImages['producto-2'],
      price: 14.99,
      category: 'tintas',
      description: 'Cartucho de tinta negra para impresoras Canon',
      isFeatured: false
    }
  ],
  cartuchos: [
    {
      id: 'c1',
      name: 'Cartucho HP 301XL Negro',
      image: 'producto-3',
      imageSource: productImages['producto-3'],
      price: 24.99,
      category: 'cartuchos',
      description: 'Cartucho de tóner negro de alta capacidad',
      isFeatured: false
    },
    {
      id: 'c2',
      name: 'Cartucho Brother TN-660',
      image: 'producto-4',
      imageSource: productImages['producto-4'],
      price: 29.99,
      category: 'cartuchos',
      description: 'Cartucho de tóner para impresoras Brother',
      isFeatured: false
    },
    {
      id: 'c3',
      name: 'Cartucho Samsung MLT-D111S',
      image: 'producto-5',
      imageSource: productImages['producto-5'],
      price: 34.99,
      category: 'cartuchos',
      description: 'Cartucho de tóner para impresoras Samsung',
      isFeatured: false
    }
  ]
};

// Fusiona una página nueva de productos sobre los grupos ya cargados,
// deduplicando por id para que un refetch de página no repita tarjetas.
const mergeProductPages = (prevGroups, newProducts, newCombos = []) => {
  const merged = { ...(prevGroups || {}) };

  newProducts.forEach((product) => {
    const category = String(product.category || 'otros').toLowerCase();
    const list = Array.isArray(merged[category]) ? [...merged[category]] : [];
    if (!list.some((item) => Number(item.id) === Number(product.id))) {
      list.push(product);
    }
    merged[category] = list;
  });

  if (newCombos.length > 0) {
    const existingIds = new Set(
      (merged.combos || []).map((combo) => Number(combo.id))
    );
    merged.combos = [
      ...(merged.combos || []),
      ...newCombos.filter((combo) => !existingIds.has(Number(combo.id))),
    ];
  }

  return merged;
};

export const useProducts = ({ page, perPage } = {}) => {
  const [products, setProducts] = useState({});
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const [isStale, setIsStale] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const loadMoreLock = useRef(false);

  useEffect(() => {
    let isActive = true;

    // Hidratación offline: mostrar el último catálogo conocido mientras llega
    // la red, para que la app no quede vacía en zonas sin cobertura.
    const hydrateFromCache = async () => {
      try {
        const raw = await AsyncStorage.getItem(PRODUCTS_CACHE_KEY);
        if (!raw || !isActive) return;
        const cached = JSON.parse(raw);
        if (cached?.products && typeof cached.products === 'object') {
          setProducts(cached.products);
          setIsStale(true);
        }
      } catch (cacheError) {
        console.warn('[useProducts] No se pudo leer la caché de productos:', cacheError?.message);
      }
    };

    const fetchProducts = async () => {
      setLoading(true);
      setError(null);

      try {
        console.log('[useProducts] Consultando productos en la API');
        // Paginación opcional: sin page/perPage la API devuelve el catálogo
        // completo (contrato anterior). Con perPage se pide página por página
        // y 'loadMore' va acumulando resultados.
        const effectivePage = Number.isInteger(page) && page > 0
          ? page
          : (Number.isInteger(perPage) && perPage > 0 ? 1 : null);
        const requestParams = {};
        if (effectivePage) requestParams.page = effectivePage;
        if (Number.isInteger(perPage) && perPage > 0) requestParams.per_page = perPage;

        const response = await InvocarMetodo('productos.php', 'default', requestParams);
        const apiProducts = response?.data?.productos;
        const apiCombos = response?.data?.combos;

        if (response?.status !== 'success' || !Array.isArray(apiProducts) || !Array.isArray(apiCombos)) {
          throw new Error(response?.message || 'La API no devolvio productos validos');
        }

        const adaptedProducts = apiProducts.map(adaptProduct);
        const adaptedCombos = apiCombos.map(adaptCombo);
        const groupedProducts = groupProductsByCategory(adaptedProducts);
        // Los combos solo llegan en la primera página (o sin paginación);
        // se inicializa siempre como array para no romper a las pantallas.
        groupedProducts.combos = adaptedCombos;
        if (isActive) {
          setProducts(groupedProducts);
          const meta = response?.data?.pagination ?? null;
          setPagination(meta);
          setHasMore(Boolean(meta?.has_next));
          setIsStale(false);
          setIsOffline(false);
          // Persistir catálogo para uso offline (primera página / sin paginación).
          if (!effectivePage || effectivePage === 1) {
            AsyncStorage.setItem(
              PRODUCTS_CACHE_KEY,
              JSON.stringify({ products: groupedProducts, savedAt: Date.now() })
            ).catch(() => {});
          }
        }
        console.log('[useProducts] Productos recibidos:', {
          total: adaptedProducts.length + adaptedCombos.length,
          productos: adaptedProducts.length,
          combos: adaptedCombos.length,
          categorias: Object.keys(groupedProducts),
        });
      } catch (err) {
        const message = err?.message || 'Error al cargar los productos';
        console.error('[useProducts] Error al cargar productos desde la API:', err);
        if (isActive) {
          setError(message);
          // Sin conexión: conservar la caché y marcar estado offline/stale.
          setIsOffline(isOfflineError(err));
          setIsStale(true);
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    hydrateFromCache();
    fetchProducts();

    return () => {
      isActive = false;
    };
  }, [reloadKey, page, perPage]);

  const refetch = () => setReloadKey((currentKey) => currentKey + 1);

  // Carga la siguiente página y la acumula sobre el catálogo ya visible.
  // Solo aplica cuando el consumidor pidió perPage; sin paginación es no-op.
  const loadMore = useCallback(async () => {
    if (!Number.isInteger(perPage) || perPage <= 0) return;
    if (loadMoreLock.current || !hasMore) return;

    const nextPage = (pagination?.page ?? 0) + 1;
    loadMoreLock.current = true;
    setLoadingMore(true);

    try {
      const response = await InvocarMetodo('productos.php', 'default', {
        page: nextPage,
        per_page: perPage,
      });
      const apiProducts = response?.data?.productos;
      const apiCombos = response?.data?.combos;

      if (response?.status !== 'success' || !Array.isArray(apiProducts)) {
        throw new Error(response?.message || 'La API no devolvio productos validos');
      }

      const meta = response?.data?.pagination ?? null;
      setProducts((prev) => mergeProductPages(
        prev,
        apiProducts.map(adaptProduct),
        Array.isArray(apiCombos) ? apiCombos.map(adaptCombo) : []
      ));
      setPagination(meta);
      setHasMore(Boolean(meta?.has_next));
    } catch (err) {
      // Fallo al pedir una página extra: se conserva lo ya cargado y el
      // usuario puede reintentar al volver a llegar al final de la lista.
      console.warn('[useProducts] Error al cargar la siguiente página:', err?.message);
    } finally {
      loadMoreLock.current = false;
      setLoadingMore(false);
    }
  }, [perPage, hasMore, pagination]);

  const filterProducts = (query, productsToFilter) => {
    if (!query) return productsToFilter;
    
    const filtered = {};
    Object.entries(productsToFilter).forEach(([category, items]) => {
      const filteredItems = items.filter(product => 
        product.name.toLowerCase().includes(query.toLowerCase()) ||
        (product.description && product.description.toLowerCase().includes(query.toLowerCase()))
      );
      if (filteredItems.length > 0) filtered[category] = filteredItems;
    });
    return filtered;
  };

  return {
    products,
    pagination,
    loading,
    loadingMore,
    hasMore,
    loadMore,
    error,
    isOffline,
    isStale,
    refetch,
    filterProducts
  };
};

export default useProducts;
