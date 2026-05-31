import React from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { CalendarProvider } from '../context/CalendarContext';

import LanguageSelectScreen from '../screens/LanguageSelectScreen';
import AuthScreen from '../screens/AuthScreen';
import ProfileSetupScreen from '../screens/onboarding/ProfileSetupScreen';
import CalendarSetupScreen from '../screens/onboarding/CalendarSetupScreen';
import HomeScreen from '../screens/HomeScreen';
import EventsScreen from '../screens/EventsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import AcceptInviteScreen from '../screens/AcceptInviteScreen';
import ProfileScreen from '../screens/ProfileScreen';
import EventDetailScreen from '../screens/EventDetailScreen';

import { colors, fonts, fontWeights, spacing, shadows, tabBar } from '../utils/theme';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const linking = {
  prefixes: ['calendarremember://', 'https://calendarremember.app'],
  config: {
    screens: {
      AcceptInvite: 'invite/:code',
    },
  },
};

function TabBarIcon({ name, focused, color }) {
  return (
    <View style={styles.tabIconContainer}>
      <Ionicons
        name={name}
        size={tabBar.iconSize}
        color={color}
        style={focused && styles.tabIconFocused}
      />
      {focused && <View style={styles.tabIndicator} />}
    </View>
  );
}

function TabNavigator() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: [
          styles.tabBar,
          {
            height: tabBar.height + insets.bottom,
            paddingBottom: insets.bottom + spacing.sm,
          },
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarActiveTintColor: tabBar.activeColor,
        tabBarInactiveTintColor: tabBar.inactiveColor,
        tabBarHideOnKeyboard: true,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('homeTab'),
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon
              name={focused ? 'mic' : 'mic-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Events"
        component={EventsScreen}
        options={{
          tabBarLabel: t('eventsTab'),
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon
              name={focused ? 'calendar' : 'calendar-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarLabel: t('settingsTab'),
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon
              name={focused ? 'settings' : 'settings-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

/**
 * All authenticated screens wrapped together in CalendarProvider
 * so every screen (tabs + modals) can use useCalendar safely.
 */
function AuthenticatedApp() {
  return (
    <CalendarProvider>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Main" component={TabNavigator} />
        <Stack.Screen
          name="AcceptInvite"
          component={AcceptInviteScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="CalendarSetup"
          component={CalendarSetupScreen}
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="EventDetail"
          component={EventDetailScreen}
          options={{ animation: 'slide_from_right' }}
        />
      </Stack.Navigator>
    </CalendarProvider>
  );
}

/**
 * Root navigator with conditional screen gating
 */
export default function RootNavigator() {
  const { isLoading: languageLoading, isLanguageSelected } = useLanguage();
  const { loading: authLoading, isAuthenticated, userProfile } = useAuth();

  if (languageLoading || authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const profileComplete = userProfile?.profileComplete === true;

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'fade' }}>
        {!isLanguageSelected ? (
          <Stack.Screen name="LanguageSelect" component={LanguageSelectScreen} />
        ) : !isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthScreen} />
        ) : !profileComplete ? (
          <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
        ) : (
          <Stack.Screen name="App" component={AuthenticatedApp} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  tabBar: {
    backgroundColor: tabBar.backgroundColor,
    borderTopWidth: 1,
    borderTopColor: tabBar.borderColor,
    paddingTop: spacing.sm,
    ...shadows.sm,
  },
  tabItem: {
    paddingVertical: spacing.xs,
  },
  tabLabel: {
    fontSize: tabBar.labelSize,
    fontWeight: fontWeights.semibold,
    marginTop: spacing.xs,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconFocused: {
    transform: [{ scale: 1.1 }],
  },
  tabIndicator: {
    position: 'absolute',
    bottom: -8,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
