"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { OrderEntryForm } from "@/components/order-entry-form"
import { OrderEntriesTable } from "@/components/order-entries-table"
import { OrderAnalyticsCharts } from "@/components/order-analytics-charts"
import { type OrderEntry, getOrderEntries, generateSampleData, saveOrderEntry } from "@/lib/order-data"
import { useAuth } from "@/lib/auth"
import { Database } from "lucide-react"

export default function DashboardPage() {
  const [entries, setEntries] = useState<OrderEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { user } = useAuth()

  const loadEntries = () => {
    if (!user) return
    getOrderEntries(user.id).then((data) => {
      setEntries(data)
      setIsLoading(false)
    })
  }

  useEffect(() => {
    if (user) {
      loadEntries()
    }
  }, [user])

  const handleLoadSampleData = async () => {
    if (!user) return
    const samples = generateSampleData(user.id)
    for (const entry of samples) {
      await saveOrderEntry(user.id, entry)
    }
    loadEntries()
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading entries...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">Order Tracking</h1>
          <p className="text-sm lg:text-base text-muted-foreground">Track and analyze your daily order performance</p>
        </div>
        {entries.length === 0 && (
          <Button onClick={handleLoadSampleData} variant="outline" className="w-full sm:w-auto bg-transparent">
            <Database className="mr-2 h-4 w-4" />
            Load Sample Data
          </Button>
        )}
      </div>

      <OrderAnalyticsCharts entries={entries} />

      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-6">
        <div className="order-2 2xl:order-1">
          <OrderEntryForm onEntryAdded={loadEntries} />
        </div>
        <div className="order-1 2xl:order-2">
          <OrderEntriesTable entries={entries} onEntryDeleted={loadEntries} />
        </div>
      </div>
    </div>
  )
}
