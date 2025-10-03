"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { auth } from "./firebase"
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth"

interface User {
  id: string
  email: string
  name: string
}

interface AuthContextType {
  user: User | null
  login: (email: string, password: string) => Promise<boolean>
  signup: (email: string, password: string, name: string) => Promise<boolean>
  logout: () => Promise<void>
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function mapFirebaseUser(fbUser: FirebaseUser | null): User | null {
  if (!fbUser) return null
  return {
    id: fbUser.uid,
    email: fbUser.email || "",
    name: fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "User"),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!auth) return
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(mapFirebaseUser(fbUser))
      setIsLoading(false)
    })
    return () => unsub()
  }, [])

  const login = async (email: string, password: string): Promise<boolean> => {
    if (!auth) return false
    try {
      await signInWithEmailAndPassword(auth, email, password)
      return true
    } catch (e) {
      return false
    }
  }

  const signup = async (email: string, password: string, name: string): Promise<boolean> => {
    if (!auth) return false
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password)
      if (cred.user && name) {
        await updateProfile(cred.user, { displayName: name })
      }
      return true
    } catch (e) {
      return false
    }
  }

  const logout = async () => {
    if (!auth) return
    await signOut(auth)
  }

  return <AuthContext.Provider value={{ user, login, signup, logout, isLoading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
