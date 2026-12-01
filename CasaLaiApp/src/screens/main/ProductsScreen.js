import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import theme from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

const ProductsScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Productos</Text>
        <Text style={styles.subtitle}>Gestión de productos</Text>
        
        <View style={styles.card}>
          <Text style={styles.cardText}>Aquí podrás administrar todos tus productos</Text>
          <Text style={styles.cardHint}>Próximamente: Lista de productos, búsqueda y filtros</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  title: {
    ...theme.typography.h1,
    color: colors.primary,
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    ...theme.typography.body,
    color: colors.textSecondary,
    marginBottom: theme.spacing.xl,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow.sm,
  },
  cardText: {
    ...theme.typography.body,
    color: colors.text,
    marginBottom: theme.spacing.sm,
  },
  cardHint: {
    ...theme.typography.small,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});

export default ProductsScreen;
