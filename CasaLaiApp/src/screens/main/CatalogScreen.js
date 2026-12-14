import React, { useCallback, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useProducts } from '../../hooks/useProducts';
import { useCart } from '../../hooks/useCart';
import { useConnectivity } from '../../hooks/useConnectivity';
import { offlineActionMessage } from '../../utils/connectivity';
import { useTheme } from '../../context/ThemeContext';
import theme from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import ComboDetailModal from '../../components/ComboDetailModal';
import ProductDetailModal from '../../components/ProductDetailModal';

const filterSearchInput = (value) => value
  .replace(/[^a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ ]/g, '')
  .slice(0, 50);

const filterPriceInput = (value) => {
  if (/[^0-9,]/.test(value)) return null;

  const [integerPart, ...decimalParts] = value.split(',');
  const integerDigits = integerPart.slice(0, 9);
  if (decimalParts.length === 0) return integerDigits;

  return `${integerDigits},${decimalParts.join('').slice(0, 2)}`;
};

const parsePriceInput = (value) => {
  if (!value || value === ',') return null;

  const parsedValue = Number(value.replace(',', '.'));
  return Number.isFinite(parsedValue) ? parsedValue : null;
};

const adjustPriceRange = (minPrice, maxPrice, changedField, value) => {
  const nextMinPrice = changedField === 'min' ? value : minPrice;
  const nextMaxPrice = changedField === 'max' ? value : maxPrice;
  const min = parsePriceInput(nextMinPrice);
  const max = parsePriceInput(nextMaxPrice);

  if (min !== null && max !== null && min > max) {
    return changedField === 'min'
      ? { minPrice: nextMinPrice, maxPrice: nextMinPrice }
      : { minPrice: nextMaxPrice, maxPrice: nextMaxPrice };
  }

  return { minPrice: nextMinPrice, maxPrice: nextMaxPrice };
};

const CatalogScreen = ({ route }) => {
  const navigation = useNavigation();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const statusBar = (
    <ExpoStatusBar
      style="light"
      backgroundColor={colors.primary}
      translucent={false}
    />
  );
  const { category: categoryParam } = route.params || {};
  const { products, loading, loadMore, hasMore, loadingMore } = useProducts({ perPage: 24 });
  const { items: cartItems, addItem, updateItemQuantity, isMutating, refreshCart } = useCart();
  const { isOnline } = useConnectivity();

  // Refrescar el carrito al entrar al catálogo: las cantidades "N en el
  // carrito" pueden quedar desactualizadas si el carrito cambió en otra
  // sesión (web u otro dispositivo) desde la última sincronización.
  useFocusEffect(
    useCallback(() => {
      refreshCart().catch(() => {});
    }, [refreshCart])
  );
  const [searchQuery, setSearchQuery] = useState(filterSearchInput(categoryParam || ''));
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedCombo, setSelectedCombo] = useState(null);
  const [comboModalVisible, setComboModalVisible] = useState(false);

  const handleMinPriceChange = (value) => {
    const filteredValue = filterPriceInput(value);
    if (filteredValue !== null) {
      const nextRange = adjustPriceRange(minPrice, maxPrice, 'min', filteredValue);
      setMinPrice(nextRange.minPrice);
      setMaxPrice(nextRange.maxPrice);
    }
  };

  const handleMaxPriceChange = (value) => {
    const filteredValue = filterPriceInput(value);
    if (filteredValue !== null) {
      const nextRange = adjustPriceRange(minPrice, maxPrice, 'max', filteredValue);
      setMinPrice(nextRange.minPrice);
      setMaxPrice(nextRange.maxPrice);
    }
  };

  console.log('CatalogScreen render:', { categoryParam, loading, productsCount: Object.keys(products || {}).length });

  const allProducts = Object.values(products || {}).flat().filter(Boolean);
  console.log('allProducts:', allProducts.length);

  // Extraer marcas únicas
  const brands = [...new Set(allProducts.map(p => p.brand || p.marca || p.marca_nombre).filter(Boolean))].sort();

  // Filtrar productos
  const searchFilteredProducts = allProducts.filter((product) => {
    const query = searchQuery.toLowerCase().trim();
    const name = (product?.name || product?.nombre || '').toLowerCase();
    const description = (product?.description || product?.descripcion || '').toLowerCase();
    const category = (product?.category || product?.categoria_nombre || product?.categoria || '').toLowerCase();
    const price = Number(product?.price || product?.precio || 0);
    const brand = product?.brand || product?.marca || product?.marca_nombre || '';

    const matchesSearch = !query ||
      name.includes(query) ||
      description.includes(query) ||
      category.includes(query);

    const min = parsePriceInput(minPrice);
    const max = parsePriceInput(maxPrice);
    const matchesPrice = (min === null || price >= min) && (max === null || price <= max);

    const matchesBrand = !selectedBrand || brand === selectedBrand;

    return matchesSearch && matchesPrice && matchesBrand;
  });

  console.log('searchFilteredProducts:', searchFilteredProducts.length);

  const getCartItems = (productId) => {
    return cartItems.filter((cartItem) => (
      Number(cartItem.id_producto ?? cartItem.id) === Number(productId)
    ));
  };

  const getCartQuantity = (productId) => getCartItems(productId)
    .reduce((quantity, cartItem) => quantity + Number(cartItem.quantity || 0), 0);

  // Las filas originadas en un combo (id_combo) no se pueden editar como
  // unidades sueltas: el servidor exige múltiplos completos del combo.
  // Para +/- se prefiere siempre la fila individual del producto.
  const getEditableCartItem = (productId) =>
    getCartItems(productId).find((cartItem) => !cartItem.id_combo) || null;

  const guardOffline = (action) => {
    if (isOnline) return false;
    Alert.alert('Sin conexión', offlineActionMessage(action));
    return true;
  };

  const handleAddToCart = async (product) => {
    if (guardOffline('agregar productos al carrito')) return;
    try {
      await addItem(product);
    } catch (error) {
      Alert.alert('No se pudo agregar al carrito', error?.message || 'Inténtalo de nuevo.');
    }
  };

  const handleIncreaseQuantity = async (product) => {
    if (guardOffline('actualizar el carrito')) return;
    try {
      await addItem(product);
    } catch (error) {
      Alert.alert('No se pudo actualizar la cantidad', error?.message || 'Inténtalo de nuevo.');
    }
  };

  const handleDecreaseQuantity = async (product) => {
    if (guardOffline('actualizar el carrito')) return;
    const cartItem = getEditableCartItem(product.id);
    if (!cartItem) {
      return;
    }

    try {
      await updateItemQuantity(cartItem.cartItemId, Number(cartItem.quantity) - 1);
    } catch (error) {
      Alert.alert('No se pudo actualizar la cantidad', error?.message || 'Inténtalo de nuevo.');
    }
  };

  const handleProductPress = (product) => {
    if (product?.isCombo || product?.type === 'combo') {
      setSelectedCombo(product);
      setComboModalVisible(true);
    } else {
      setSelectedProduct(product);
    }
  };

  const relatedProducts = allProducts.filter((product) => (
    !product.isCombo
    && product.type !== 'combo'
    && product.category === selectedProduct?.category
    && Number(product.id) !== Number(selectedProduct?.id)
  )).slice(0, 8);

  const handleAddToCartFromModal = async (product, quantity = 1) => {
    if (guardOffline('agregar productos al carrito')) return false;
    try {
      await addItem(product, quantity);
      return true;
    } catch (error) {
      Alert.alert('No se pudo agregar al carrito', error?.message || 'Inténtalo de nuevo.');
      return false;
    }
  };

  const renderProductCard = ({ item }) => {
    const cartQuantity = getCartQuantity(item.id);
    const stock = Number(item?.stock || item?.existencia || 0);
    const isOutOfStock = stock === 0;

    return (
      <TouchableOpacity
        style={styles.productCard}
        onPress={() => handleProductPress(item)}
        activeOpacity={0.85}
      >
        <View style={styles.productImageContainer}>
          {item?.imageSource ? (
            <Image
              source={item.imageSource}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.productImagePlaceholder}>
              <Ionicons name="image-outline" size={40} color={colors.textSecondary} />
            </View>
          )}
          {isOutOfStock && (
            <View style={styles.outOfStockBadge}>
              <Text style={styles.outOfStockText}>Agotado</Text>
            </View>
          )}
        </View>

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={2}>
            {item?.name || item?.nombre || 'Producto'}
          </Text>
          <Text style={styles.productDescription} numberOfLines={2}>
            {item?.description || item?.descripcion || 'Sin descripción'}
          </Text>
          <View style={styles.productMeta}>
            <Ionicons name="cube-outline" size={14} color={colors.textSecondary} />
            <Text style={[styles.stockText, isOutOfStock && styles.stockTextOut]}>
              {stock} disponibles
            </Text>
          </View>
          <Text style={styles.productPrice}>
            ${Number(item?.price || item?.precio || 0).toFixed(2)}
          </Text>
        </View>

        <View style={styles.productActions}>
          {isOutOfStock ? (
            <View style={styles.outOfStockButton}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
              <Text style={styles.outOfStockButtonText}>Agotado</Text>
            </View>
          ) : cartQuantity === 0 ? (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => handleAddToCart(item)}
              disabled={isMutating}
            >
              <Ionicons name="cart-outline" size={20} color={colors.white} />
              <Text style={styles.addButtonText}>Agregar</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.quantityContainer}>
              <TouchableOpacity
                style={[
                  styles.quantityButton,
                  cartQuantity === 1 && styles.deleteButton
                ]}
                onPress={() => handleDecreaseQuantity(item)}
                disabled={isMutating}
              >
                <Ionicons
                  name={cartQuantity === 1 ? 'trash-outline' : 'remove-outline'}
                  size={18}
                  color={cartQuantity === 1 ? colors.danger : colors.primary}
                />
              </TouchableOpacity>
              <View style={styles.quantityBadge}>
                <Ionicons name="cart" size={14} color={colors.primary} />
                <Text style={styles.quantityText} numberOfLines={1}>
                  {cartQuantity}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.quantityButton}
                onPress={() => handleIncreaseQuantity(item)}
                disabled={isMutating || cartQuantity >= stock}
              >
                <Ionicons name="add-outline" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        {statusBar}
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Cargando productos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {statusBar}
      <View style={styles.header}>
        {!isOnline && (
          <View style={styles.offlineBanner}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.white} />
            <Text style={styles.offlineBannerText}>
              Sin conexión a la red. Verifica tu wifi o los datos móviles.
            </Text>
          </View>
        )}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar productos..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={(value) => setSearchQuery(filterSearchInput(value))}
            maxLength={50}
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={styles.subtitle}>
          {searchFilteredProducts.length} productos disponibles
        </Text>
      </View>

      {/* Filtros: una fila por grupo, cada una con su propio scroll horizontal.
          Evita ScrollViews horizontales anidados, que en Android impiden que
          el texto de los chips se pinte hasta la primera interacción. */}
      <View style={styles.filtersContainer}>
        {brands.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <Text style={styles.filterGroupLabel}>Marca:</Text>
            <TouchableOpacity
              style={[styles.filterChip, !selectedBrand && styles.filterChipActive]}
              onPress={() => setSelectedBrand('')}
            >
              <Text style={[styles.filterChipText, !selectedBrand && styles.filterChipTextActive]}>
                Todas
              </Text>
            </TouchableOpacity>
            {brands.map((brand) => (
              <TouchableOpacity
                key={brand}
                style={[styles.filterChip, selectedBrand === brand && styles.filterChipActive]}
                onPress={() => setSelectedBrand(brand)}
              >
                <Text style={[styles.filterChipText, selectedBrand === brand && styles.filterChipTextActive]}>
                  {brand}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Text style={styles.filterGroupLabel}>Precio:</Text>
          <View style={styles.priceInputs}>
            <TextInput
              style={styles.priceInput}
              placeholder="Min"
              placeholderTextColor={colors.textSecondary}
              value={minPrice}
              onChangeText={handleMinPriceChange}
              keyboardType="decimal-pad"
              maxLength={12}
            />
            <Text style={styles.priceSeparator}>-</Text>
            <TextInput
              style={styles.priceInput}
              placeholder="Max"
              placeholderTextColor={colors.textSecondary}
              value={maxPrice}
              onChangeText={handleMaxPriceChange}
              keyboardType="decimal-pad"
              maxLength={12}
            />
          </View>
        </ScrollView>
      </View>

      {searchFilteredProducts.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="search-outline" size={60} color={colors.textSecondary} />
          <Text style={styles.emptyTitle}>No se encontraron productos</Text>
          <Text style={styles.emptyText}>Intenta con otros filtros</Text>
        </View>
      ) : (
        <FlatList
          data={searchFilteredProducts}
          renderItem={renderProductCard}
          keyExtractor={(item) => `product-${item.id}`}
          contentContainerStyle={styles.productList}
          numColumns={2}
          columnWrapperStyle={styles.row}
          onEndReached={() => {
            if (isOnline && hasMore && !loadingMore) {
              loadMore();
            }
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? (
            <ActivityIndicator size="small" color={colors.primary} style={styles.footerLoader} />
          ) : null}
        />
      )}

      <ComboDetailModal
        visible={comboModalVisible}
        combo={selectedCombo}
        onClose={() => setComboModalVisible(false)}
        onAddToCart={handleAddToCartFromModal}
      />

      <ProductDetailModal
        visible={!!selectedProduct}
        product={selectedProduct}
        relatedProducts={relatedProducts}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCartFromModal}
        onSelectProduct={setSelectedProduct}
      />
    </View>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: colors.textSecondary,
  },
  header: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  title: {
    ...theme.typography.h1,
    color: colors.primary,
    marginBottom: theme.spacing.xs,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGray,
    borderRadius: 8,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
  },
  searchIcon: {
    marginRight: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...theme.typography.body,
    color: colors.text,
  },
  subtitle: {
    ...theme.typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warning,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    borderRadius: 10,
    marginBottom: theme.spacing.md,
  },
  offlineBannerText: {
    flex: 1,
    color: '#1f2937',
    fontSize: 13,
    fontWeight: '600',
  },
  filtersContainer: {
    backgroundColor: colors.card,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGray,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: colors.lightGray,
    borderRadius: 20,
    marginRight: theme.spacing.sm,
    borderWidth: 1,
    borderColor: colors.lightGray,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    ...theme.typography.caption,
    color: colors.text,
    marginLeft: theme.spacing.xs,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 2,
  },
  filterGroupLabel: {
    ...theme.typography.caption,
    color: colors.textSecondary,
    fontWeight: 'bold',
    marginRight: theme.spacing.sm,
  },
  priceInputs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceInput: {
    width: 64,
    height: 34,
    borderWidth: 1,
    borderColor: colors.lightGray,
    borderRadius: 18,
    paddingHorizontal: 4,
    ...theme.typography.caption,
    color: colors.text,
    textAlign: 'center',
  },
  priceSeparator: {
    marginHorizontal: theme.spacing.sm,
    color: colors.textSecondary,
  },
  productList: {
    padding: theme.spacing.md,
  },
  row: {
    justifyContent: 'space-between',
  },
  productCard: {
    flex: 1,
    // Alto fijo: la sección de acciones queda siempre abajo, alineada
    // entre tarjetas sin importar el largo de nombre/descripción.
    height: 400,
    backgroundColor: colors.card,
    borderRadius: 12,
    marginBottom: theme.spacing.md,
    marginHorizontal: theme.spacing.xs,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  productImageContainer: {
    height: 150,
    backgroundColor: colors.lightGray,
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  productImagePlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  outOfStockBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  outOfStockText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: 'bold',
  },
  productInfo: {
    flex: 1,
    padding: theme.spacing.md,
  },
  productName: {
    ...theme.typography.subtitle,
    color: colors.text,
    fontWeight: 'bold',
    marginBottom: theme.spacing.xs,
  },
  productDescription: {
    ...theme.typography.caption,
    color: colors.textSecondary,
    marginBottom: theme.spacing.sm,
  },
  productMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  stockText: {
    ...theme.typography.caption,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  stockTextOut: {
    color: colors.danger,
  },
  productPrice: {
    ...theme.typography.subtitle,
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 18,
  },
  productActions: {
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.lightGray,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: theme.spacing.sm,
    borderRadius: 8,
  },
  addButtonText: {
    ...theme.typography.bodyBold,
    color: colors.white,
    marginLeft: theme.spacing.sm,
  },
  outOfStockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lightGray,
    paddingVertical: theme.spacing.sm,
    borderRadius: 8,
  },
  outOfStockButtonText: {
    ...theme.typography.bodyBold,
    color: colors.textSecondary,
    marginLeft: theme.spacing.sm,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  quantityButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.lightGray,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButton: {
    backgroundColor: 'rgba(220, 53, 69, 0.1)',
  },
  quantityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
    gap: 4,
  },
  quantityText: {
    ...theme.typography.caption,
    color: colors.text,
    fontWeight: 'bold',
    flexShrink: 1,
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  emptyTitle: {
    ...theme.typography.h3,
    color: colors.text,
    marginTop: theme.spacing.md,
  },
  emptyText: {
    ...theme.typography.body,
    color: colors.textSecondary,
    marginTop: theme.spacing.xs,
  },
  footerLoader: {
    marginVertical: theme.spacing.md,
  },
});

export default CatalogScreen;
