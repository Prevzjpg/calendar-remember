import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, fonts, fontWeights, spacing, borderRadius, shadows } from '../utils/theme';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCalendar } from '../context/CalendarContext';
import { AuthService } from '../services/authService';
import { FirestoreService } from '../services/firestoreService';
import InviteShareCard from '../components/InviteShareCard';

/**
 * Member Card Component
 */
function MemberCard({ member, isOwner, onRemove, language }) {
  const roleLabels = {
    owner: language === 'fr' ? 'Propriétaire' : 'Owner',
    editor: language === 'fr' ? 'Éditeur' : 'Editor',
    viewer: language === 'fr' ? 'Lecteur' : 'Viewer',
  };

  return (
    <View style={styles.memberCard}>
      <View style={styles.memberAvatar}>
        <Text style={styles.memberInitial}>
          {member.displayName?.charAt(0)?.toUpperCase() || '?'}
        </Text>
      </View>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{member.displayName}</Text>
        <Text style={styles.memberRole}>{roleLabels[member.role]}</Text>
      </View>
      {isOwner && member.role !== 'owner' && (
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => onRemove(member.userId)}
        >
          <Ionicons name="close-circle" size={28} color={colors.error} />
        </TouchableOpacity>
      )}
    </View>
  );
}

/**
 * Settings Screen - Account, calendar management, family, preferences
 */
export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { language, setLanguage } = useLanguage();
  const { user, userProfile } = useAuth();
  const {
    activeCalendar,
    accessibleCalendars,
    members,
    isOwner,
    createInvite,
    refreshMembers,
  } = useCalendar();

  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteCode, setInviteCode] = useState(null);

  const t = {
    title: language === 'fr' ? 'Paramètres' : 'Settings',
    account: language === 'fr' ? 'Compte' : 'Account',
    viewProfile: language === 'fr' ? 'Voir le profil' : 'View Profile',
    myCalendar: language === 'fr' ? 'Mon calendrier' : 'My Calendar',
    family: language === 'fr' ? 'Membres' : 'Members',
    inviteFamily: language === 'fr' ? 'Inviter un membre' : 'Invite Family',
    inviteAsEditor: language === 'fr' ? 'Peut ajouter/modifier' : 'Can add/edit events',
    inviteAsViewer: language === 'fr' ? 'Peut voir seulement' : 'Can only view',
    connectedCalendars: language === 'fr' ? 'Calendriers connectés' : 'Connected Calendars',
    joinCalendar: language === 'fr' ? 'Rejoindre un calendrier' : 'Join a Calendar',
    preferences: language === 'fr' ? 'Préférences' : 'Preferences',
    changeLanguage: language === 'fr' ? 'Langue : Français' : 'Language: English',
    signOut: language === 'fr' ? 'Se déconnecter' : 'Sign Out',
    removeConfirm: language === 'fr' ? 'Retirer ce membre ?' : 'Remove this member?',
    leaveConfirm: language === 'fr' ? 'Quitter ce calendrier ?' : 'Leave this calendar?',
  };

  const handleCreateInvite = async (role) => {
    setInviteLoading(true);
    try {
      const code = await createInvite(role);
      setInviteCode(code);
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    Alert.alert(
      t.removeConfirm,
      '',
      [
        { text: language === 'fr' ? 'Annuler' : 'Cancel', style: 'cancel' },
        {
          text: language === 'fr' ? 'Retirer' : 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.removeMember(activeCalendar.id, userId);
              await refreshMembers();
            } catch (error) {
              console.error('Error removing member:', error);
            }
          },
        },
      ]
    );
  };

  const handleLeaveCalendar = async (calendarId) => {
    Alert.alert(
      t.leaveConfirm,
      '',
      [
        { text: language === 'fr' ? 'Annuler' : 'Cancel', style: 'cancel' },
        {
          text: language === 'fr' ? 'Quitter' : 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              await FirestoreService.removeMember(calendarId, user.uid);
            } catch (error) {
              console.error('Error leaving calendar:', error);
            }
          },
        },
      ]
    );
  };

  const handleSignOut = async () => {
    Alert.alert(
      t.signOut,
      '',
      [
        { text: language === 'fr' ? 'Annuler' : 'Cancel', style: 'cancel' },
        {
          text: t.signOut,
          style: 'destructive',
          onPress: async () => {
            await AuthService.signOut();
          },
        },
      ]
    );
  };

  const handleToggleLanguage = () => {
    setLanguage(language === 'en' ? 'fr' : 'en');
  };

  const sharedCalendars = accessibleCalendars.filter((c) => c.ownerId !== user?.uid);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xxl,
          paddingHorizontal: spacing.lg,
        },
      ]}
    >
      {/* Header */}
      <Text style={styles.title}>{t.title}</Text>

      {/* Account — tap to view profile */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t.account}</Text>
        <TouchableOpacity
          style={styles.accountCard}
          onPress={() => navigation.navigate('Profile')}
        >
          <View style={styles.accountAvatar}>
            <Text style={styles.accountAvatarText}>
              {userProfile?.displayName?.charAt(0)?.toUpperCase() || '?'}
            </Text>
          </View>
          <View style={styles.accountInfo}>
            <Text style={styles.accountName}>{userProfile?.displayName || 'User'}</Text>
            <Text style={styles.accountEmail}>{user?.email}</Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* My Calendar — members + invites (owner only) */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t.myCalendar}</Text>

        {/* Members */}
        {members.length > 0 && (
          <View style={styles.membersSection}>
            <Text style={styles.subsectionTitle}>{t.family}</Text>
            {members.map((member) => (
              <MemberCard
                key={member.userId}
                member={member}
                isOwner={isOwner}
                onRemove={handleRemoveMember}
                language={language}
              />
            ))}
          </View>
        )}

        {/* Invite section — only for owners */}
        {isOwner && (
          <View style={styles.inviteSection}>
            <Text style={styles.subsectionTitle}>{t.inviteFamily}</Text>

            {inviteCode ? (
              <View>
                <InviteShareCard code={inviteCode} language={language} />
                <TouchableOpacity
                  style={styles.newInviteButton}
                  onPress={() => setInviteCode(null)}
                >
                  <Text style={styles.newInviteText}>
                    {language === 'fr' ? 'Créer un nouveau lien' : 'Create new link'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.inviteButtons}>
                <TouchableOpacity
                  style={[styles.inviteButton, styles.inviteButtonEditor]}
                  onPress={() => handleCreateInvite('editor')}
                  disabled={inviteLoading}
                >
                  {inviteLoading ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <>
                      <Ionicons name="pencil" size={22} color={colors.white} />
                      <Text style={styles.inviteButtonText}>{t.inviteAsEditor}</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.inviteButton, styles.inviteButtonViewer]}
                  onPress={() => handleCreateInvite('viewer')}
                  disabled={inviteLoading}
                >
                  <Ionicons name="eye" size={22} color={colors.primary} />
                  <Text style={styles.inviteButtonTextSecondary}>{t.inviteAsViewer}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Connected Calendars */}
      {sharedCalendars.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.connectedCalendars}</Text>
          {sharedCalendars.map((cal) => (
            <View key={cal.id} style={styles.connectedCalendarCard}>
              <View style={styles.connectedCalendarInfo}>
                <Text style={styles.connectedCalendarName}>{cal.ownerName}</Text>
                <Text style={styles.connectedCalendarRole}>
                  {cal.role === 'editor'
                    ? (language === 'fr' ? 'Éditeur' : 'Editor')
                    : (language === 'fr' ? 'Lecteur' : 'Viewer')}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.leaveButton}
                onPress={() => handleLeaveCalendar(cal.id)}
              >
                <Text style={styles.leaveButtonText}>
                  {language === 'fr' ? 'Quitter' : 'Leave'}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* Join a Calendar */}
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.settingRow}
          onPress={() => navigation.navigate('AcceptInvite')}
        >
          <Ionicons name="people-outline" size={24} color={colors.primary} />
          <Text style={styles.settingText}>{t.joinCalendar}</Text>
          <Ionicons name="chevron-forward" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Preferences */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t.preferences}</Text>
        <TouchableOpacity style={styles.settingRow} onPress={handleToggleLanguage}>
          <Ionicons name="language" size={24} color={colors.primary} />
          <Text style={styles.settingText}>{t.changeLanguage}</Text>
          <Ionicons name="chevron-forward" size={24} color={colors.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Sign Out */}
      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Ionicons name="log-out" size={24} color={colors.error} />
        <Text style={styles.signOutText}>{t.signOut}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {},
  title: {
    fontSize: fonts.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  subsectionTitle: {
    fontSize: fonts.md,
    fontWeight: fontWeights.medium,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },

  // Account card
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    ...shadows.sm,
  },
  accountAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  accountAvatarText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  accountInfo: {
    flex: 1,
  },
  accountName: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  accountEmail: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },

  // Members
  membersSection: {
    marginBottom: spacing.lg,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  memberAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  memberInitial: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  memberRole: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
  },
  removeButton: {
    padding: spacing.xs,
  },

  // Invites
  inviteSection: {
    marginTop: spacing.sm,
  },
  inviteButtons: {
    gap: spacing.md,
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  inviteButtonEditor: {
    backgroundColor: colors.primary,
  },
  inviteButtonViewer: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  inviteButtonText: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.white,
  },
  inviteButtonTextSecondary: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  newInviteButton: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  newInviteText: {
    fontSize: fonts.sm,
    color: colors.textMuted,
  },

  // Connected calendars
  connectedCalendarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  connectedCalendarInfo: {
    flex: 1,
  },
  connectedCalendarName: {
    fontSize: fonts.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  connectedCalendarRole: {
    fontSize: fonts.sm,
    color: colors.textSecondary,
  },
  leaveButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  leaveButtonText: {
    fontSize: fonts.sm,
    color: colors.error,
    fontWeight: fontWeights.medium,
  },

  // Settings rows
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.md,
    ...shadows.sm,
  },
  settingText: {
    flex: 1,
    fontSize: fonts.lg,
    color: colors.text,
  },

  // Sign out
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  signOutText: {
    fontSize: fonts.lg,
    fontWeight: fontWeights.semibold,
    color: colors.error,
  },
});
