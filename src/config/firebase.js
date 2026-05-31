import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyD7YMzR0ybIkla6Wl9LEt7SySfC7yuj5Ck",
  authDomain: "calendarreminder-65667.firebaseapp.com",
  projectId: "calendarreminder-65667",
  storageBucket: "calendarreminder-65667.firebasestorage.app",
  messagingSenderId: "718832173218",
  appId: "1:718832173218:web:1188abeaf431e0ba2697fb",
  measurementId: "G-74HGLYRCEM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence (for React Native)
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// Initialize Firestore
export const db = getFirestore(app);

export default app;
