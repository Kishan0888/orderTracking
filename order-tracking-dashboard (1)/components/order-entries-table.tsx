"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Trash2, Eye } from "lucide-react"
import { type OrderEntry, deleteOrderEntry } from "@/lib/order-data"
import { useAuth } from "@/lib/auth"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface OrderEntriesTableProps {
  entries: OrderEntry[]
  onEntryDeleted: () => void
}

export function OrderEntriesTable({ entries, onEntryDeleted }: OrderEntriesTableProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const { user } = useAuth()

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    if (user) {
      await deleteOrderEntry(user.id, id)
    }
    onEntryDeleted()
    setDeletingId(null)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  const formatCourierBreakdown = (breakdown: { name: string; orders: number }[]) => {
    if (breakdown.length === 0) return "N/A"
    return breakdown.map((c) => `${c.name}: ${c.orders}`).join(", ")
  }

  if (entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Order Entries</CardTitle>
          <CardDescription>No entries found. Add your first daily summary above.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg lg:text-xl">Order Entries</CardTitle>
        <CardDescription>Your daily order tracking history</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 lg:space-y-0">
          {/* Mobile Card View */}
          <div className="lg:hidden space-y-4">
            {entries.map((entry) => (
              <Card key={entry.id} className="border-l-4 border-l-primary">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold">{formatDate(entry.date)}</h3>
                    <div className="flex items-center space-x-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-sm">
                          <DialogHeader>
                            <DialogTitle>Order Details</DialogTitle>
                            <DialogDescription>{formatDate(entry.date)}</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <div>
                                <p className="text-muted-foreground">Total Orders</p>
                                <p className="font-semibold">{entry.totalOrders}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Fulfilled</p>
                                <p className="font-semibold">{entry.fulfilledOrders}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">Delivered</p>
                                <p className="font-semibold text-green-600">{entry.deliveredOrders}</p>
                              </div>
                              <div>
                                <p className="text-muted-foreground">RTO</p>
                                <p className="font-semibold text-red-600">{entry.rtoOrders}</p>
                              </div>
                            </div>
                            {entry.courierBreakdown.length > 0 && (
                              <div>
                                <p className="text-muted-foreground text-sm mb-2">Courier Breakdown</p>
                                <div className="space-y-1">
                                  {entry.courierBreakdown.map((courier, index) => (
                                    <div key={index} className="flex justify-between text-sm">
                                      <span>{courier.name}</span>
                                      <span className="font-medium">{courier.orders}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(entry.id)}
                        disabled={deletingId === entry.id}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Total</span>
                      <Badge variant="outline">{entry.totalOrders}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Fulfilled</span>
                      <Badge variant="secondary">{entry.fulfilledOrders}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Delivered</span>
                      <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20">
                        {entry.deliveredOrders}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">RTO</span>
                      <Badge className="bg-red-500/10 text-red-500 hover:bg-red-500/20">{entry.rtoOrders}</Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden lg:block overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Total Orders</TableHead>
                  <TableHead className="text-right">Fulfilled</TableHead>
                  <TableHead className="text-right">Delivered</TableHead>
                  <TableHead className="text-right">RTO</TableHead>
                  <TableHead>Courier Split</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{formatDate(entry.date)}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{entry.totalOrders}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="secondary">{entry.fulfilledOrders}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20">
                        {entry.deliveredOrders}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className="bg-red-500/10 text-red-500 hover:bg-red-500/20">{entry.rtoOrders}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-sm text-muted-foreground">
                      {formatCourierBreakdown(entry.courierBreakdown)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(entry.id)}
                        disabled={deletingId === entry.id}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
