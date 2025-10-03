"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import type { OrderEntry } from "@/lib/order-data"
import { TrendingUp, Package, CheckCircle, XCircle } from "lucide-react"

interface OrderAnalyticsChartsProps {
  entries: OrderEntry[]
}

export function OrderAnalyticsCharts({ entries }: OrderAnalyticsChartsProps) {
  if (entries.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Order Trends</CardTitle>
            <CardDescription>No data available</CardDescription>
          </CardHeader>
          <CardContent className="h-64 flex items-center justify-center text-muted-foreground">
            Add some order entries to see trends
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Courier Distribution</CardTitle>
            <CardDescription>No data available</CardDescription>
          </CardHeader>
          <CardContent className="h-64 flex items-center justify-center text-muted-foreground">
            Add courier data to see distribution
          </CardContent>
        </Card>
      </div>
    )
  }

  // Prepare line chart data (reverse to show chronological order)
  const lineChartData = [...entries].reverse().map((entry) => ({
    date: new Date(entry.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    "Total Orders": entry.totalOrders,
    Fulfilled: entry.fulfilledOrders,
    Delivered: entry.deliveredOrders,
    RTO: entry.rtoOrders,
  }))

  // Prepare pie chart data from all courier breakdowns
  const courierTotals: { [key: string]: number } = {}
  entries.forEach((entry) => {
    entry.courierBreakdown.forEach((courier) => {
      courierTotals[courier.name] = (courierTotals[courier.name] || 0) + courier.orders
    })
  })

  const pieChartData = Object.entries(courierTotals).map(([name, orders]) => ({
    name,
    value: orders,
  }))

  // Colors for pie chart
  const COLORS = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
  ]

  // Calculate summary stats
  const totalOrders = entries.reduce((sum, entry) => sum + entry.totalOrders, 0)
  const totalDelivered = entries.reduce((sum, entry) => sum + entry.deliveredOrders, 0)
  const totalRTO = entries.reduce((sum, entry) => sum + entry.rtoOrders, 0)
  const deliveryRate = totalOrders > 0 ? ((totalDelivered / totalOrders) * 100).toFixed(1) : "0"
  const rtoRate = totalOrders > 0 ? ((totalRTO / totalOrders) * 100).toFixed(1) : "0"

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <Card>
          <CardContent className="p-4 lg:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-2 space-y-2 lg:space-y-0">
              <Package className="h-4 w-4 lg:h-5 lg:w-5 text-primary" />
              <div className="min-w-0">
                <p className="text-xs lg:text-sm font-medium text-muted-foreground truncate">Total Orders</p>
                <p className="text-lg lg:text-2xl font-bold">{totalOrders}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 lg:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-2 space-y-2 lg:space-y-0">
              <CheckCircle className="h-4 w-4 lg:h-5 lg:w-5 text-green-500" />
              <div className="min-w-0">
                <p className="text-xs lg:text-sm font-medium text-muted-foreground truncate">Delivered</p>
                <p className="text-lg lg:text-2xl font-bold">{totalDelivered}</p>
                <p className="text-xs text-green-500">{deliveryRate}% rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 lg:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-2 space-y-2 lg:space-y-0">
              <XCircle className="h-4 w-4 lg:h-5 lg:w-5 text-red-500" />
              <div className="min-w-0">
                <p className="text-xs lg:text-sm font-medium text-muted-foreground truncate">RTO Orders</p>
                <p className="text-lg lg:text-2xl font-bold">{totalRTO}</p>
                <p className="text-xs text-red-500">{rtoRate}% rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 lg:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:space-x-2 space-y-2 lg:space-y-0">
              <TrendingUp className="h-4 w-4 lg:h-5 lg:w-5 text-primary" />
              <div className="min-w-0">
                <p className="text-xs lg:text-sm font-medium text-muted-foreground truncate">Avg Daily</p>
                <p className="text-lg lg:text-2xl font-bold">{Math.round(totalOrders / entries.length)}</p>
                <p className="text-xs text-muted-foreground">orders/day</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg lg:text-xl">Order Trends</CardTitle>
            <CardDescription className="text-sm">Daily order performance over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 lg:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lineChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={10} tick={{ fontSize: 10 }} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Total Orders"
                    stroke="hsl(var(--chart-1))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--chart-1))", strokeWidth: 2, r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Fulfilled"
                    stroke="hsl(var(--chart-2))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--chart-2))", strokeWidth: 2, r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Delivered"
                    stroke="hsl(var(--chart-3))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--chart-3))", strokeWidth: 2, r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="RTO"
                    stroke="hsl(var(--chart-5))"
                    strokeWidth={2}
                    dot={{ fill: "hsl(var(--chart-5))", strokeWidth: 2, r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg lg:text-xl">Courier Distribution</CardTitle>
            <CardDescription className="text-sm">
              {pieChartData.length > 0 ? "Order distribution across couriers" : "No courier data available"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 lg:h-80">
              {pieChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={60}
                      fill="#8884d8"
                      dataKey="value"
                      fontSize={10}
                    >
                      {pieChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm text-center px-4">
                  Add courier breakdown data to see distribution
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
