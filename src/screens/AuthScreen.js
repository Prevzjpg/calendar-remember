import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { AuthService } from '../services/authService';
import { useLanguage } from '../context/LanguageContext';

/**
 * Senior-friendly Authentication Screen
 * Simple email/password sign in and sign up
 */
export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const t = {
    welcome: language === 'fr' ? 'Bienvenue' : 'Welcome',
    signIn: language === 'fr' ? 'Se connecter' : 'Sign In',
    signUp: language === 'fr' ? "S'inscrire" : 'Sign Up',
    email: language === 'fr' ? 'Email' : 'Email',
    password: language === 'fr' ? 'Mot de passe' : 'Password',
    name: language === 'fr' ? 'Votre nom' : 'Your name',
    noAccount: language === 'fr' ? "Pas de compte ?" : "Don't have an account?",
    haveAccount: language === 'fr' ? 'Déjà un compte ?' : 'Already have an account?',
    createAccount: language === 'fr' ? 'Créer un compte' : 'Create Account',
    forgotPassword: language === 'fr' ? 'Mot de passe oublié ?' : 'Forgot password?',
    resetSent: language === 'fr' ? 'Email de réinitialisation envoyé !' : 'Password reset email sent!',
  };

  const handleSubmit = async () => {
    setError('');
    setLoading(true);

    try {
      if (mode === 'signin') {
        const result = await AuthService.signIn(email.trim(), password);
        if (result.error) {
          setError(result.error);
        }
      } else {
        if (!name.trim()) {
          setError(language === 'fr' ? 'Entrez votre nom' : 'Please enter your name');
          setLoading(false);
          return;
        }
        const result = await AuthService.signUp(email.trim(), password, name.trim());
        if (result.error) {
          setError(result.error);
        }
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError(language === 'fr' ? 'Entrez votre email' : 'Please enter your email');
      return;
    }

    setLoading(true);
    const result = await AuthService.resetPassword(email.trim());
    setLoading(false);

    if (result.error) {
      setError(result.error);
    } else {
      Alert.alert('', t.resetSent);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + spacing.xxl,
            paddingBottom: insets.bottom + spacing.xxl,
            paddingHorizontal: spacing.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="calendar" size={48} color={colors.primary} />
          </View>
          <Text style={styles.title}>Calendar Remember</Text>
          <Text style={styles.subtitle}>{t.welcome}</Text>
        </View>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={24} color={colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Form */}
        <View style={styles.form}>
          {mode === 'signup' && (
            <View style={styles.inputContainer}>
              <Ionicons name="person" size={24} color={colors.primary} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder={t.name}
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputContainer}>
            <Ionicons name="mail" size={24} color={colors.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={t.email}
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputContainer}>
            <Ionicons name="lock-closed" size={24} color={colors.primary} style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder={t.password}
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          {mode === 'signin' && (
            <TouchableOpacity onPress={handleForgotPassword} style={styles.forgotButton}>
              <Text style={styles.forgotText}>{t.forgotPassword}</Text>
            </TouchableOpacity>
          )}

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <>
                <Ionicons
                  name={mode === 'signin' ? 'log-in' : 'person-add'}
                  size={28}
                  color={colors.white}
                />
                <Text style={styles.submitButtonText}>
                  {mode === 'signin' ? t.signIn : t.createAccount}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Switch Mode */}
        <View style={styles.switchContainer}>
          <Text style={styles.switchText}>
            {mode === 'signin' ? t.noAccount : t.haveAccount}
          </Text>
          <TouchableOpacity
            onPress={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError('');
            }}
          >
            <Text style={styles.switchButton}>
              {mode === 'signin' ? t.signUp : t.signIn}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: fonts.lg,
    color: colors.textSecondary,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  errorText: {
    flex: 1,
    fontSize: fonts.md,
    color: colors.error,
  },
  form: {
    marginBottom: spacing.xl,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadows.sm,
  },
  inputIcon: {
    marginRight: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: fonts.lg,
    color: colors.text,
    paddingVertical: spacing.lg,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: spacing.lg,
  },
  forgotText: {
    fontSize: fonts.md,
    color: colors.primary,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.md,
    ...shadows.md,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: fonts.xl,
    fontWeight: fontWeights.bold,
    color: colors.white,
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  switchText: {
    fontSize: fonts.md,
    color: colors.textSecondary,
  },
  switchButton: {
    fontSize: fonts.md,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
});
