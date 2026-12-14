import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import appConfig from '../../../app.json';
import theme from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    padding: theme.spacing.md,
  },
  section: {
    backgroundColor: colors.card,
    borderRadius: 12,
    marginBottom: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
  sectionTitle: {
    ...theme.typography.subtitle,
    color: colors.textSecondary,
    fontWeight: 'bold',
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    marginRight: theme.spacing.md,
  },
  settingTextContainer: {
    flex: 1,
  },
  settingTitle: {
    ...theme.typography.bodyBold,
    color: colors.text,
    marginBottom: 2,
  },
  settingDescription: {
    ...theme.typography.caption,
    color: colors.textSecondary,
  },
  infoSection: {
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginTop: theme.spacing.md,
  },
  infoText: {
    ...theme.typography.body,
    color: colors.textSecondary,
    marginBottom: theme.spacing.xs,
  },
  infoSubtext: {
    ...theme.typography.caption,
    color: colors.textSecondary,
  },
});

const SettingsScreen = () => {
  const { user } = useSelector((state) => state.auth);
  const { isDark, setDarkMode, colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const settingsSections = [
    {
      title: 'Preferencias',
      items: [
        {
          id: 'darkMode',
          title: 'Modo Oscuro',
          description: 'Usar tema oscuro en la aplicación',
          type: 'switch',
          value: isDark,
          onValueChange: setDarkMode,
          icon: isDark ? 'sunny-outline' : 'moon-outline',
        },
      ],
    },
    {
      title: 'Información de la app',
      items: [
        {
          id: 'version',
          title: 'Versión de la App',
          description: appConfig.expo.version,
          type: 'info',
          icon: 'information-circle-outline',
        },
      ],
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.content}>
        {settingsSections.map((section, sectionIndex) => (
          <View key={sectionIndex} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.items.map((item) => (
              <View key={item.id} style={styles.settingItem}>
                <View style={styles.settingLeft}>
                  <Ionicons
                    name={item.icon}
                    size={24}
                    color={colors.primary}
                    style={styles.settingIcon}
                  />
                  <View style={styles.settingTextContainer}>
                    <Text style={styles.settingTitle}>
                      {item.title}
                    </Text>
                    <Text style={styles.settingDescription}>{item.description}</Text>
                  </View>
                </View>
                {item.type === 'switch' && (
                  <Switch
                    value={item.value}
                    onValueChange={item.onValueChange}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                )}
                {item.type === 'button' && (
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                )}
              </View>
            ))}
          </View>
        ))}

        <View style={styles.infoSection}>
          <Text style={styles.infoText}>
            Casa Lai App v{appConfig.expo.version}
          </Text>
          <Text style={styles.infoSubtext}>
            Desarrollado con React Native y Expo
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default SettingsScreen;
