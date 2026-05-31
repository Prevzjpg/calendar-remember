import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Firestore Service
 * Handles calendars, events, members, memberships, and invites
 */
export const FirestoreService = {
  // ==================== CALENDAR ====================

  /**
   * Create a new calendar for user (called on first sign in)
   */
  async createCalendar(userId, userName) {
    const calendarRef = doc(collection(db, 'calendars'));
    const calendarData = {
      ownerId: userId,
      ownerName: userName,
      createdAt: serverTimestamp(),
    };

    await setDoc(calendarRef, calendarData);

    // Add owner as member with 'owner' role
    const memberRef = doc(db, 'calendars', calendarRef.id, 'members', userId);
    await setDoc(memberRef, {
      role: 'owner',
      displayName: userName,
      addedAt: serverTimestamp(),
    });

    // Add to memberships collection for efficient lookups
    const membershipRef = doc(db, 'memberships', `${userId}_${calendarRef.id}`);
    await setDoc(membershipRef, {
      userId,
      calendarId: calendarRef.id,
      role: 'owner',
      calendarOwnerName: userName,
      addedAt: serverTimestamp(),
    });

    return calendarRef.id;
  },

  /**
   * Get user's owned calendar
   */
  async getOwnedCalendar(userId) {
    const q = query(
      collection(db, 'calendars'),
      where('ownerId', '==', userId)
    );
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return null;
    }

    const calDoc = snapshot.docs[0];
    return { id: calDoc.id, ...calDoc.data() };
  },

  /**
   * Get all calendars user has access to (owned + shared)
   * Uses memberships collection for efficient lookup
   */
  async getAccessibleCalendars(userId) {
    const q = query(
      collection(db, 'memberships'),
      where('userId', '==', userId)
    );
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      return [];
    }

    const calendars = [];
    for (const membershipDoc of snapshot.docs) {
      const membership = membershipDoc.data();
      const calendarRef = doc(db, 'calendars', membership.calendarId);
      const calendarSnap = await getDoc(calendarRef);

      if (calendarSnap.exists()) {
        calendars.push({
          id: membership.calendarId,
          ...calendarSnap.data(),
          role: membership.role,
        });
      }
    }

    return calendars;
  },

  // ==================== EVENTS ====================

  /**
   * Add event to calendar
   */
  async addEvent(calendarId, eventData, userId) {
    const eventRef = doc(collection(db, 'calendars', calendarId, 'events'));

    const event = {
      ...eventData,
      startDate: Timestamp.fromDate(new Date(eventData.startDate)),
      endDate: Timestamp.fromDate(new Date(eventData.endDate)),
      createdBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Handle recurrenceRule endDate if present
    if (event.recurrenceRule?.endDate) {
      event.recurrenceRule.endDate = Timestamp.fromDate(new Date(event.recurrenceRule.endDate));
    }

    await setDoc(eventRef, event);
    return eventRef.id;
  },

  /**
   * Update event
   */
  async updateEvent(calendarId, eventId, updates, userId) {
    const eventRef = doc(db, 'calendars', calendarId, 'events', eventId);

    const updateData = {
      ...updates,
      updatedAt: serverTimestamp(),
      updatedBy: userId,
    };

    // Convert dates to Timestamps
    if (updateData.startDate) {
      updateData.startDate = Timestamp.fromDate(new Date(updateData.startDate));
    }
    if (updateData.endDate) {
      updateData.endDate = Timestamp.fromDate(new Date(updateData.endDate));
    }

    await updateDoc(eventRef, updateData);
  },

  /**
   * Delete event
   */
  async deleteEvent(calendarId, eventId) {
    const eventRef = doc(db, 'calendars', calendarId, 'events', eventId);
    await deleteDoc(eventRef);
  },

  /**
   * Get upcoming events from calendar
   */
  async getUpcomingEvents(calendarId, days = 30) {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const future = new Date();
    future.setDate(future.getDate() + days);

    const q = query(
      collection(db, 'calendars', calendarId, 'events'),
      where('startDate', '>=', Timestamp.fromDate(now)),
      where('startDate', '<=', Timestamp.fromDate(future)),
      orderBy('startDate', 'asc')
    );

    const snapshot = await getDocs(q);

    return snapshot.docs.map((eventDoc) => ({
      id: eventDoc.id,
      ...eventDoc.data(),
      startDate: eventDoc.data().startDate.toDate(),
      endDate: eventDoc.data().endDate.toDate(),
    }));
  },

  /**
   * Subscribe to real-time events updates
   */
  subscribeToEvents(calendarId, callback) {
    // Use start of today so events happening later today aren't filtered out
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const q = query(
      collection(db, 'calendars', calendarId, 'events'),
      where('startDate', '>=', Timestamp.fromDate(now)),
      orderBy('startDate', 'asc')
    );

    return onSnapshot(
      q,
      (snapshot) => {
        try {
          const events = snapshot.docs.map((eventDoc) => ({
            id: eventDoc.id,
            ...eventDoc.data(),
            startDate: eventDoc.data().startDate.toDate(),
            endDate: eventDoc.data().endDate.toDate(),
          }));
          callback(events);
        } catch (err) {
          console.error('Error parsing events snapshot:', err);
          callback([]);
        }
      },
      (error) => {
        console.error('Events snapshot error:', error);
        callback([]);
      }
    );
  },

  // ==================== MEMBERS ====================

  /**
   * Get calendar members
   */
  async getMembers(calendarId) {
    const membersSnapshot = await getDocs(
      collection(db, 'calendars', calendarId, 'members')
    );

    return membersSnapshot.docs.map((memberDoc) => ({
      userId: memberDoc.id,
      ...memberDoc.data(),
    }));
  },

  /**
   * Add member to calendar
   */
  async addMember(calendarId, userId, role, displayName) {
    // Add to subcollection
    const memberRef = doc(db, 'calendars', calendarId, 'members', userId);
    await setDoc(memberRef, {
      role,
      displayName,
      addedAt: serverTimestamp(),
    });

    // Get calendar info for membership record
    const calendarRef = doc(db, 'calendars', calendarId);
    const calendarSnap = await getDoc(calendarRef);
    const calendarData = calendarSnap.data();

    // Add to memberships collection for efficient lookups
    const membershipRef = doc(db, 'memberships', `${userId}_${calendarId}`);
    await setDoc(membershipRef, {
      userId,
      calendarId,
      role,
      calendarOwnerName: calendarData?.ownerName || '',
      addedAt: serverTimestamp(),
    });
  },

  /**
   * Remove member from calendar
   */
  async removeMember(calendarId, userId) {
    // Remove from subcollection
    const memberRef = doc(db, 'calendars', calendarId, 'members', userId);
    await deleteDoc(memberRef);

    // Remove from memberships collection
    const membershipRef = doc(db, 'memberships', `${userId}_${calendarId}`);
    await deleteDoc(membershipRef);
  },

  /**
   * Update member role
   */
  async updateMemberRole(calendarId, userId, newRole) {
    const memberRef = doc(db, 'calendars', calendarId, 'members', userId);
    await updateDoc(memberRef, { role: newRole });

    // Update memberships collection
    const membershipRef = doc(db, 'memberships', `${userId}_${calendarId}`);
    await updateDoc(membershipRef, { role: newRole });
  },

  /**
   * Check if user has access to calendar
   */
  async checkAccess(calendarId, userId) {
    const memberRef = doc(db, 'calendars', calendarId, 'members', userId);
    const memberSnap = await getDoc(memberRef);

    if (!memberSnap.exists()) {
      return { hasAccess: false, role: null };
    }

    return { hasAccess: true, role: memberSnap.data().role };
  },

  // ==================== INVITES ====================

  /**
   * Create invite link
   */
  async createInvite(calendarId, role, createdBy) {
    // Generate a random 8-character code
    const code = Math.random().toString(36).substring(2, 10).toUpperCase();

    const inviteRef = doc(db, 'invites', code);
    await setDoc(inviteRef, {
      calendarId,
      role,
      createdBy,
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)), // 7 days
      used: false,
    });

    return code;
  },

  /**
   * Get invite by code
   */
  async getInvite(code) {
    const inviteRef = doc(db, 'invites', code);
    const inviteSnap = await getDoc(inviteRef);

    if (!inviteSnap.exists()) {
      return null;
    }

    return { code, ...inviteSnap.data() };
  },

  /**
   * Accept invite
   */
  async acceptInvite(code, userId, displayName) {
    const invite = await this.getInvite(code);

    if (!invite) {
      return { error: 'Invite not found' };
    }

    if (invite.used) {
      return { error: 'Invite already used' };
    }

    if (invite.expiresAt.toDate() < new Date()) {
      return { error: 'Invite expired' };
    }

    // Add user as member (this also creates the membership record)
    await this.addMember(invite.calendarId, userId, invite.role, displayName);

    // Mark invite as used
    const inviteRef = doc(db, 'invites', code);
    await updateDoc(inviteRef, { used: true, usedBy: userId });

    // Get calendar info
    const calendarRef = doc(db, 'calendars', invite.calendarId);
    const calendarSnap = await getDoc(calendarRef);

    return {
      error: null,
      calendar: { id: invite.calendarId, ...calendarSnap.data() },
      role: invite.role,
    };
  },
};
