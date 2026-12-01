import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import theme from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

const IncomeExpenseScreen = () => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Ingresos y Egresos</Text>
      <Text style={styles.subtitle}>Control de movimientos financieros</Text>
    </View>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: theme.spacing.lg,
  },
  title: {
    ...theme.typography.h1,
    color: colors.primary,
    marginBottom: theme.spacing.md,
  },
  subtitle: {
    ...theme.typography.body,
    color: colors.textSecondary,
  },
});

export default IncomeExpenseScreen;
