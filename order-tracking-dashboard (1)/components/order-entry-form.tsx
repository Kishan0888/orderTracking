"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { X, Plus } from "lucide-react"
import { type OrderEntry, type CourierData, saveOrderEntry } from "@/lib/order-data"
import { useAuth } from "@/lib/auth"
import { db } from "@/lib/firebase"
import { doc, getDoc, setDoc } from "firebase/firestore"

interface OrderEntryFormProps {
  onEntryAdded: () => void
}

export function OrderEntryForm({ onEntryAdded }: OrderEntryFormProps) {
  const { user } = useAuth()
  const [courierOptions, setCourierOptions] = useState<string[]>([
    "BlueDart",
    "DTDC",
    "Delhivery",
    "Ecom Express",
    "FedEx",
    "Shiprocket",
    "Xpressbees",
    "Other",
  ])
  const [newCourierName, setNewCourierName] = useState("")

  // Load user-defined courier options
  useEffect(() => {
    const loadCouriers = async () => {
      if (!user || !db) return
      const settingsRef = doc(db as any, `users/${user.id}/settings`, "preferences")
      const snap = await getDoc(settingsRef)
      const saved = snap.exists() ? (snap.data().courierOptions as string[] | undefined) : undefined
      if (saved && Array.isArray(saved) && saved.length > 0) {
        setCourierOptions(saved)
      }
    }
    void loadCouriers()
  }, [user])

  const persistCouriers = async (options: string[]) => {
    if (!user || !db) return
    const settingsRef = doc(db as any, `users/${user.id}/settings`, "preferences")
    await setDoc(settingsRef, { courierOptions: options }, { merge: true })
  }
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [totalOrders, setTotalOrders] = useState("")
  const [fulfilledOrders, setFulfilledOrders] = useState("")
  const [deliveredOrders, setDeliveredOrders] = useState("")
  const [rtoOrders, setRtoOrders] = useState("")
  const [courierBreakdown, setCourierBreakdown] = useState<CourierData[]>([])
  const [selectedCourier, setSelectedCourier] = useState("")
  const [courierOrders, setCourierOrders] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const addCourierData = () => {
    if (selectedCourier && courierOrders) {
      const newCourier: CourierData = {
        name: selectedCourier,
        orders: Number.parseInt(courierOrders),
      }
      setCourierBreakdown([...courierBreakdown, newCourier])
      setSelectedCourier("")
      setCourierOrders("")
    }
  }

  const addNewCourier = async () => {
    const name = newCourierName.trim()
    if (!name) return
    if (courierOptions.includes(name)) {
      setNewCourierName("")
      return
    }
    const updated = [...courierOptions, name]
    setCourierOptions(updated)
    setNewCourierName("")
    await persistCouriers(updated)
  }

  const removeCourierData = (index: number) => {
    setCourierBreakdown(courierBreakdown.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    const entry: OrderEntry = {
      id: Date.now().toString(),
      date,
      totalOrders: Number.parseInt(totalOrders),
      fulfilledOrders: Number.parseInt(fulfilledOrders),
      deliveredOrders: Number.parseInt(deliveredOrders),
      rtoOrders: Number.parseInt(rtoOrders),
      courierBreakdown,
    }

    if (user) {
      await saveOrderEntry(user.id, entry)
    }

    // Reset form
    setTotalOrders("")
    setFulfilledOrders("")
    setDeliveredOrders("")
    setRtoOrders("")
    setCourierBreakdown([])

    setIsSubmitting(false)
    onEntryAdded()
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Daily Summary</CardTitle>
        <CardDescription>Enter your daily order tracking data</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="totalOrders">Total Orders Received</Label>
              <Input
                id="totalOrders"
                type="number"
                placeholder="0"
                value={totalOrders}
                onChange={(e) => setTotalOrders(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fulfilledOrders">Fulfilled Orders</Label>
              <Input
                id="fulfilledOrders"
                type="number"
                placeholder="0"
                value={fulfilledOrders}
                onChange={(e) => setFulfilledOrders(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deliveredOrders">Delivered Orders</Label>
              <Input
                id="deliveredOrders"
                type="number"
                placeholder="0"
                value={deliveredOrders}
                onChange={(e) => setDeliveredOrders(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rtoOrders">RTO Orders</Label>
              <Input
                id="rtoOrders"
                type="number"
                placeholder="0"
                value={rtoOrders}
                onChange={(e) => setRtoOrders(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label>Courier Breakdown (Optional)</Label>
            <div className="flex gap-2">
              <Select value={selectedCourier} onValueChange={setSelectedCourier}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select courier" />
                </SelectTrigger>
                <SelectContent>
                  {courierOptions.map((courier) => (
                    <SelectItem key={courier} value={courier}>
                      {courier}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                placeholder="Orders"
                value={courierOrders}
                onChange={(e) => setCourierOrders(e.target.value)}
                className="w-24"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={addCourierData}
                disabled={!selectedCourier || !courierOrders}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {/* Add custom courier */}
            <div className="flex gap-2">
              <Input
                placeholder="Add custom courier"
                value={newCourierName}
                onChange={(e) => setNewCourierName(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={addNewCourier} disabled={!newCourierName.trim()}>
                Add
              </Button>
            </div>

            {courierBreakdown.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {courierBreakdown.map((courier, index) => (
                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                    {courier.name}: {courier.orders}
                    <button
                      type="button"
                      onClick={() => removeCourierData(index)}
                      className="ml-1 hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Adding Entry..." : "Add Entry"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
