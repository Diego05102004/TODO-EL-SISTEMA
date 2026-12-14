import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { NavigationContainer } from '@react-navigation/native';
import { store, persistor } from './src/redux/store';
import { CartProvider } from './src/context/CartContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
// import TestApiScreen from './src/components/TestApiScreen';
import { checkAuth, refreshAuthSession } from './src/redux/slices/authSlice';
import COLORS from './src/constants/colors';

const AppContent = () => {
  const dispatch = useDispatch();
  const { appReady } = useSelector((state) => state.auth);

  useEffect(() => {
    const bootstrapAuth = async () => {
      await dispatch(checkAuth());
      await dispatch(refreshAuthSession());
    };

    bootstrapAuth();
  }, [dispatch]);

  if (!appReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <CartProvider>
      <AppNavigator />
    </CartProvider>
  );
  //return <TestApiScreen />;
};

const AppStatusBar = () => {
  const { colors, isDark } = useTheme();

  return (
    <StatusBar
      style="light"
      backgroundColor={isDark ? colors.background : colors.primary}
      translucent={false}
    />
  );
};

const App = () => {
  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <ThemeProvider>
            <AppStatusBar />
            {Platform.OS === 'android' && <NavigationBar hidden />}
            <NavigationContainer>
              <AppContent />
            </NavigationContainer>
          </ThemeProvider>
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
};

export default App;