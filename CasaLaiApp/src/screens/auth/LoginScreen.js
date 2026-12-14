import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  Modal,
} from 'react-native';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { loginUser, clearError } from '../../redux/slices/authSlice';
import theme from '../../constants/theme';
import { API_BASE_URL } from '../../config/apiConfig';
import { filterKeyPress, validateField } from '../../validation/authValidation';
import { useTheme } from '../../context/ThemeContext';

// Intentar cargar la imagen
let logoImage;
try {
  logoImage = require('../../assets/images/LOGO.png');
} catch (e) {
  console.error('Error al cargar la imagen:', e);
  logoImage = null;
}

const LoginScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [debugData, setDebugData] = useState(null);
  const [apiResponse, setApiResponse] = useState(null);
  const [roleAlertVisible, setRoleAlertVisible] = useState(false);
  const loginSubmittingRef = useRef(false);
  const dispatch = useDispatch();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { loading, error, user } = useSelector((state) => state.auth);

  useEffect(() => {
    if (!logoImage) {
      console.error('No se pudo cargar la imagen');
      setImageError(true);
    }
  }, []);

  useEffect(() => {
    return () => {
      dispatch(clearError());
    };
  }, [dispatch]);

  useEffect(() => {
    try {
      if (error && typeof error === 'object' && error.code === 'ROLE_NOT_ALLOWED') {
        setRoleAlertVisible(true);
        return;
      }
      if (error && typeof error === 'object' && error.apiResponse) {
        setApiResponse(error.apiResponse);
      } else if (error) {
        setApiResponse({
          status: 'error',
          message: typeof error === 'string' ? error : (error.message || 'Error desconocido'),
          data: error
        });
      } else if (user) {
        setApiResponse({ status: 'success', message: 'Login exitoso' });
      }
    } catch (e) {
      console.error('Error en useEffect de captura de respuesta:', e);
    }
  }, [error, user]);

  const handleUsernameChange = (text) => {
    const filteredText = filterKeyPress.nombre_usuario(text);
    setUsername(filteredText);

    if (!filteredText.trim()) {
      setUsernameError('');
    } else {
      setUsernameError(validateField('usernameLogin', filteredText));
    }
  };

  const handlePasswordChange = (text) => {
    const filteredText = filterKeyPress.clave(text);
    setPassword(filteredText);

    if (!filteredText.trim()) {
      setPasswordError('');
    } else {
      setPasswordError(validateField('passwordLogin', filteredText));
    }
  };

  const handleLogin = async () => {
    if (loginSubmittingRef.current) {
      return;
    }

    setDebugData(null);
    setApiResponse(null);

    let uError = '';
    let pError = '';

    if (!username.trim()) {
      uError = '*Este campo es obligatorio*';
    } else {
      uError = validateField('usernameLogin', username);
    }

    if (!password.trim()) {
      pError = '*Este campo es obligatorio*';
    } else {
      pError = validateField('passwordLogin', password);
    }

    setUsernameError(uError);
    setPasswordError(pError);

    if (uError || pError) {
      return;
    }

    const loginData = { 
      username: username, 
      password, 
      name: 'Usuario' 
    };
    loginSubmittingRef.current = true;

    setDebugData({
      timestamp: new Date().toISOString(),
      apiURL: `${API_BASE_URL}/login.php`,
      requestType: 'USERNAME_LOGIN'
    });

    try {
      await dispatch(loginUser(loginData));
    } catch (error) {
      console.error('Error en handleLogin:', error);
      setApiResponse({
        status: 'error',
        message: error.message || 'Error desconocido al hacer login',
        data: { error: error.toString() }
      });
    } finally {
      loginSubmittingRef.current = false;
    }
  };

  const handleGoToRegister = () => {
    navigation.navigate('Register');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ExpoStatusBar
        style={isDark ? 'light' : 'dark'}
        backgroundColor={colors.background}
        translucent={false}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoContainer}>
          {logoImage ? (
            <Image
              source={logoImage}
              style={styles.logo}
              resizeMode="contain"
              onError={() => setImageError(true)}
            />
          ) : (
            <View style={[styles.logo, { backgroundColor: colors.lightGray, justifyContent: 'center', alignItems: 'center' }]}>
              <Text style={{ color: colors.primary }}>Logo no disponible</Text>
            </View>
          )}
          <Text style={styles.title}>Bienvenido</Text>
          <Text style={styles.subtitle}>Inicia sesión para continuar</Text>
        </View>

        <View style={styles.formContainer}>
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>
                {typeof error === 'object' ? (error.message || error.apiResponse?.message || 'Error en el inicio de sesión') : error}
              </Text>
            </View>
          )}

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Usuario</Text>
            <TextInput
              style={[styles.input, usernameError && styles.inputError]}
              placeholder="Ingresa tu usuario"
              placeholderTextColor={colors.placeholder}
              value={username}
              onChangeText={handleUsernameChange}
              keyboardType="default"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              editable={!loading}
            />
            {usernameError ? <Text style={styles.fieldErrorText}>{usernameError}</Text> : null}
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={[styles.passwordInputContainer, passwordError && styles.inputError]}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Ingresa tu contraseña"
                placeholderTextColor={colors.placeholder}
                value={password}
                onChangeText={handlePasswordChange}
                secureTextEntry={!showPassword}
                maxLength={15}
                editable={!loading}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color={colors.textSecondary || '#666'}
                />
              </TouchableOpacity>
            </View>
            {passwordError ? <Text style={styles.fieldErrorText}>{passwordError}</Text> : null}
          </View>

          <TouchableOpacity
            style={[styles.loginButton, (loading || !username || !password) && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={loading || !username || !password}
          >
            <Text style={styles.loginButtonText}>
              {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
            </Text>
          </TouchableOpacity>

          <View style={styles.footer}>
            <Text style={styles.footerText}>¿No tienes una cuenta? </Text>
            <TouchableOpacity onPress={handleGoToRegister} disabled={loading}>
              <Text style={styles.footerLink}>Regístrate</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Alerta de rol no permitido (estilo SweetAlert) */}
      <Modal
        visible={roleAlertVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRoleAlertVisible(false)}
      >
        <View style={styles.alertOverlay}>
          <View style={styles.alertCard}>
            <View style={styles.alertIconCircle}>
              <Ionicons name="lock-closed" size={34} color={colors.white} />
            </View>
            <Text style={styles.alertTitle}>Acceso restringido</Text>
            <Text style={styles.alertMessage}>
              Estimado Usuario esta APP, es para uso exclusivo de los Clientes, los otros roles no estan permitidos en la APP, por favor use el sistema administrativo
            </Text>
            <TouchableOpacity
              style={styles.alertButton}
              onPress={() => {
                setRoleAlertVisible(false);
                dispatch(clearError());
              }}
            >
              <Text style={styles.alertButtonText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const createStyles = (colors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContainer: {
    flexGrow: 1,
    // Centra el formulario verticalmente cuando el contenido cabe en pantalla;
    // con teclado abierto el ScrollView sigue permitiendo desplazarse.
    justifyContent: 'center',
    padding: theme.spacing.lg,
    paddingVertical: theme.spacing.xl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: theme.spacing.md,
  },
  title: {
    ...theme.typography.h1,
    color: colors.primary,
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    ...theme.typography.body,
    color: colors.textSecondary,
  },
  formContainer: {
    width: '100%',
  },
  errorContainer: {
    backgroundColor: colors.danger + '20',
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginBottom: theme.spacing.lg,
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: theme.spacing.lg,
  },
  label: {
    ...theme.typography.body,
    color: colors.text,
    marginBottom: theme.spacing.sm,
    fontWeight: '500',
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: colors.text,
  },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: theme.radius.md,
  },
  passwordInput: {
    flex: 1,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: colors.text,
  },
  eyeButton: {
    paddingHorizontal: theme.spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputError: {
    borderColor: colors.danger,
  },
  fieldErrorText: {
    ...theme.typography.caption,
    color: colors.danger,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  loginButton: {
    backgroundColor: colors.primary,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    ...theme.shadow.md,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    ...theme.typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: theme.spacing.xl,
  },
  footerText: {
    ...theme.typography.body,
    color: colors.textSecondary,
  },
  footerLink: {
    ...theme.typography.body,
    color: colors.primary,
    fontWeight: '600',
  },
  debugContainer: {
    marginTop: theme.spacing.xl,
    padding: theme.spacing.md,
    backgroundColor: colors.lightGray,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  debugTitle: {
    ...theme.typography.subtitle,
    color: colors.primary,
    fontWeight: 'bold',
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  debugSection: {
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  debugSectionTitle: {
    ...theme.typography.bodyBold,
    color: colors.text,
    marginBottom: theme.spacing.xs,
  },
  debugText: {
    ...theme.typography.caption,
    color: colors.textSecondary,
    marginBottom: 2,
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  alertCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    paddingVertical: theme.spacing.xl,
    paddingHorizontal: theme.spacing.lg,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    ...theme.shadow.lg,
  },
  alertIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.danger,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  alertTitle: {
    ...theme.typography.h3,
    color: colors.text,
    fontWeight: 'bold',
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  alertMessage: {
    ...theme.typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: theme.spacing.lg,
  },
  alertButton: {
    backgroundColor: colors.primary,
    paddingVertical: theme.spacing.sm + 4,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radius.md,
    minWidth: 140,
    alignItems: 'center',
  },
  alertButtonText: {
    ...theme.typography.body,
    color: colors.white,
    fontWeight: '600',
  },
  debugError: {
    ...theme.typography.caption,
    color: colors.danger,
  },
});

export default LoginScreen;