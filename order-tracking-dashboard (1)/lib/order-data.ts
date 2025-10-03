export interface OrderEntry {
  id: string
  date: string
  totalOrders: number
  fulfilledOrders: number
  deliveredOrders: number
  rtoOrders: number
  courierBreakdown: CourierData[]
}

export interface CourierData {
  name: string
  orders: number
}

export const COURIER_OPTIONS = [
  "BlueDart",
  "DTDC",
  "Delhivery",
  "Ecom Express",
  "FedEx",
  "Shiprocket",
  "Xpressbees",
  "Other",
]

// Firestore utilities per user
import { db } from "./firebase"
import {
  collection,
  doc,
  getDocs,
  query,
  orderBy,
  setDoc,
  deleteDoc,
} from "firebase/firestore"

export const getOrderEntries = async (userId: string): Promise<OrderEntry[]> => {
  if (!db || !userId) return []
  const q = query(collection(db, `users/${userId}/orders`), orderBy("date", "desc"))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((d) => d.data() as OrderEntry)
}

export const saveOrderEntry = async (userId: string, entry: OrderEntry): Promise<void> => {
  if (!db || !userId) return
  const ref = doc(db, `users/${userId}/orders`, entry.id)
  await setDoc(ref, entry, { merge: true })
}

export const deleteOrderEntry = async (userId: string, id: string): Promise<void> => {
  if (!db || !userId) return
  const ref = doc(db, `users/${userId}/orders`, id)
  await deleteDoc(ref)
}

// Generate sample data for demo
export const generateSampleData = (userId: string): OrderEntry[] => {
  const sampleEntries: OrderEntry[] = [
    {
      id: "1",
      date: "2024-01-15",
      totalOrders: 145,
      fulfilledOrders: 142,
      deliveredOrders: 138,
      rtoOrders: 4,
      courierBreakdown: [
        { name: "BlueDart", orders: 45 },
        { name: "Delhivery", orders: 38 },
        { name: "DTDC", orders: 32 },
        { name: "Ecom Express", orders: 30 },
      ],
    },
    {
      id: "2",
      date: "2024-01-14",
      totalOrders: 128,
      fulfilledOrders: 125,
      deliveredOrders: 120,
      rtoOrders: 5,
      courierBreakdown: [
        { name: "Delhivery", orders: 42 },
        { name: "BlueDart", orders: 35 },
        { name: "DTDC", orders: 28 },
        { name: "Shiprocket", orders: 23 },
      ],
    },
    {
      id: "3",
      date: "2024-01-13",
      totalOrders: 156,
      fulfilledOrders: 152,
      deliveredOrders: 148,
      rtoOrders: 4,
      courierBreakdown: [
        { name: "BlueDart", orders: 48 },
        { name: "Delhivery", orders: 41 },
        { name: "DTDC", orders: 35 },
        { name: "Ecom Express", orders: 32 },
      ],
    },
  ]

  // caller can save these to Firestore if needed
  return sampleEntries
}
