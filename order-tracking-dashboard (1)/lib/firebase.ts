import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app"
import { getAuth, type Auth } from "firebase/auth"
import { getFirestore, type Firestore } from "firebase/firestore"

const firebaseConfig = {
  apiKey: "AIzaSyC9RRoX4dDZYxhq8njshviYK1C1NbXSm7M",
  authDomain: "dash-981fd.firebaseapp.com",
  projectId: "dash-981fd",
  storageBucket: "dash-981fd.firebasestorage.app",
  messagingSenderId: "631111594515",
  appId: "1:631111594515:web:dc9d8fc22284d58b8e85e6",
}

let app: FirebaseApp
let auth: Auth
let db: Firestore

if (typeof window !== "undefined") {
  app = getApps().length ? getApp() : initializeApp(firebaseConfig)
  auth = getAuth(app)
  db = getFirestore(app)
}

export { app, auth, db }


