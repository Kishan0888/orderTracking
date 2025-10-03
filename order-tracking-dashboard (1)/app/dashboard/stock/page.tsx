"use client"

import type React from "react"

import { useState, useEffect, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  AlertTriangle,
  Package,
  TrendingDown,
  TrendingUp,
  Calendar,
  Search,
  Download,
  Upload,
  Plus,
  Edit,
  Trash2,
  Database,
  Settings,
} from "lucide-react"
import { useDropzone } from "react-dropzone"
import Papa from "papaparse"
import { useAuth } from "@/lib/auth"
import { db } from "@/lib/firebase"
import { doc, getDoc, setDoc } from "firebase/firestore"

// Types
interface StockItem {
  id: string
  productName: string
  category: "Medicine" | "Supplement" | "Others"
  quantity: number
  expiryDate: string
  vendorName: string
  purchaseDate: string
  unitPrice: number
  totalPrice: number
  createdAt: string
}

interface StockMovement {
  id: string
  date: string
  productName: string
  type: "Inward" | "Outward"
  quantity: number
  remainingStock: number
  productId: string
}

interface AlertSettings {
  expiryWarningDays: number
  lowStockThreshold: number
}

// Utility functions
const generateId = () => Math.random().toString(36).substr(2, 9)

const formatCurrency = (amount: number) => `₹${amount.toLocaleString("en-IN")}`

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-IN")
}

const isExpiringSoon = (expiryDate: string, warningDays: number) => {
  const today = new Date()
  const expiry = new Date(expiryDate)
  const diffTime = expiry.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays <= warningDays && diffDays >= 0
}

const isLowStock = (quantity: number, threshold: number) => quantity < threshold

// Sample data generator (returns data instead of writing to localStorage)
const generateSampleStockData = () => {
  const sampleData: StockItem[] = [
    {
      id: generateId(),
      productName: "Paracetamol 500mg",
      category: "Medicine",
      quantity: 150,
      expiryDate: "2025-06-15",
      vendorName: "MedSupply Co.",
      purchaseDate: "2024-12-01",
      unitPrice: 2.5,
      totalPrice: 375,
      createdAt: new Date().toISOString(),
    },
    {
      id: generateId(),
      productName: "Vitamin D3 Tablets",
      category: "Supplement",
      quantity: 8,
      expiryDate: "2025-01-20",
      vendorName: "HealthPlus Ltd.",
      purchaseDate: "2024-11-15",
      unitPrice: 15,
      totalPrice: 120,
      createdAt: new Date().toISOString(),
    },
    {
      id: generateId(),
      productName: "Surgical Masks",
      category: "Others",
      quantity: 200,
      expiryDate: "2026-03-10",
      vendorName: "SafeGuard Supplies",
      purchaseDate: "2024-12-10",
      unitPrice: 3,
      totalPrice: 600,
      createdAt: new Date().toISOString(),
    },
  ]

  // Generate sample movements
  const movements: StockMovement[] = [
    {
      id: generateId(),
      date: "2024-12-01",
      productName: "Paracetamol 500mg",
      type: "Inward",
      quantity: 150,
      remainingStock: 150,
      productId: sampleData[0].id,
    },
    {
      id: generateId(),
      date: "2024-12-15",
      productName: "Vitamin D3 Tablets",
      type: "Outward",
      quantity: 2,
      remainingStock: 8,
      productId: sampleData[1].id,
    },
  ]
  return { items: sampleData, movements }
}

export default function StockManagementPage() {
  const [stockItems, setStockItems] = useState<StockItem[]>([])
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingItem, setEditingItem] = useState<StockItem | null>(null)
  const { user } = useAuth()

  const [alertSettings, setAlertSettings] = useState<AlertSettings>({
    expiryWarningDays: 15,
    lowStockThreshold: 10,
  })

  // Form state
  const [formData, setFormData] = useState({
    productName: "",
    category: "" as StockItem["category"],
    quantity: "",
    expiryDate: "",
    vendorName: "",
    purchaseDate: "",
    unitPrice: "",
  })

  // Filter state
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [expiryFilter, setExpiryFilter] = useState<string>("all")

  // Firestore document refs helpers
  const itemsRef = user ? doc(db as any, `users/${user.id}/stock`, "items") : null
  const movementsRef = user ? doc(db as any, `users/${user.id}/stock`, "movements") : null
  const settingsRef = user ? doc(db as any, `users/${user.id}/stock`, "settings") : null

  // Load data from Firestore
  const loadData = async () => {
    if (!user || !db) return
    const [itemsSnap, movementsSnap, settingsSnap] = await Promise.all([
      getDoc(itemsRef as any),
      getDoc(movementsRef as any),
      getDoc(settingsRef as any),
    ])

    const items = itemsSnap.exists() ? (itemsSnap.data().items as StockItem[]) : []
    const movements = movementsSnap.exists() ? (movementsSnap.data().movements as StockMovement[]) : []
    const settings = settingsSnap.exists()
      ? (settingsSnap.data().settings as AlertSettings)
      : { expiryWarningDays: 15, lowStockThreshold: 10 }

    setStockItems(items)
    setStockMovements(movements)
    setAlertSettings(settings)
    setIsLoading(false)
  }

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [user])

  // Save data to Firestore
  const saveStockItems = async (items: StockItem[]) => {
    if (!user || !db) return
    await setDoc(itemsRef as any, { items })
    setStockItems(items)
  }

  const saveStockMovements = async (movements: StockMovement[]) => {
    if (!user || !db) return
    await setDoc(movementsRef as any, { movements })
    setStockMovements(movements)
  }

  const saveAlertSettings = async (settings: AlertSettings) => {
    if (!user || !db) return
    await setDoc(settingsRef as any, { settings })
    setAlertSettings(settings)
  }

  // Add stock movement
  const addStockMovement = (
    productId: string,
    productName: string,
    type: "Inward" | "Outward",
    quantity: number,
    remainingStock: number,
  ) => {
    const movement: StockMovement = {
      id: generateId(),
      date: new Date().toISOString().split("T")[0],
      productName,
      type,
      quantity,
      remainingStock,
      productId,
    }

    const updatedMovements = [...stockMovements, movement]
    void saveStockMovements(updatedMovements)
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const quantity = Number.parseInt(formData.quantity)
    const unitPrice = Number.parseFloat(formData.unitPrice)
    const totalPrice = quantity * unitPrice

    if (editingItem) {
      // Update existing item
      const updatedItems = stockItems.map((item) => {
        if (item.id === editingItem.id) {
          const updatedItem = {
            ...item,
            productName: formData.productName,
            category: formData.category,
            quantity,
            expiryDate: formData.expiryDate,
            vendorName: formData.vendorName,
            purchaseDate: formData.purchaseDate,
            unitPrice,
            totalPrice,
          }

          // Add movement if quantity changed
          if (item.quantity !== quantity) {
            const type = quantity > item.quantity ? "Inward" : "Outward"
            const movementQuantity = Math.abs(quantity - item.quantity)
            addStockMovement(item.id, formData.productName, type, movementQuantity, quantity)
          }

          return updatedItem
        }
        return item
      })

      await saveStockItems(updatedItems)
      setEditingItem(null)
    } else {
      // Add new item
      const newItem: StockItem = {
        id: generateId(),
        productName: formData.productName,
        category: formData.category,
        quantity,
        expiryDate: formData.expiryDate,
        vendorName: formData.vendorName,
        purchaseDate: formData.purchaseDate,
        unitPrice,
        totalPrice,
        createdAt: new Date().toISOString(),
      }

      const updatedItems = [...stockItems, newItem]
      await saveStockItems(updatedItems)

      // Add inward movement
      addStockMovement(newItem.id, newItem.productName, "Inward", quantity, quantity)
    }

    // Reset form
    setFormData({
      productName: "",
      category: "" as StockItem["category"],
      quantity: "",
      expiryDate: "",
      vendorName: "",
      purchaseDate: "",
      unitPrice: "",
    })
  }

  // Handle edit
  const handleEdit = (item: StockItem) => {
    setEditingItem(item)
    setFormData({
      productName: item.productName,
      category: item.category,
      quantity: item.quantity.toString(),
      expiryDate: item.expiryDate,
      vendorName: item.vendorName,
      purchaseDate: item.purchaseDate,
      unitPrice: item.unitPrice.toString(),
    })
  }

  // Handle delete
  const handleDelete = async (id: string) => {
    const updatedItems = stockItems.filter((item) => item.id !== id)
    await saveStockItems(updatedItems)

    // Remove related movements
    const updatedMovements = stockMovements.filter((movement) => movement.productId !== id)
    await saveStockMovements(updatedMovements)
  }

  // CSV Export
  const handleExport = () => {
    const csvData = stockItems.map((item) => ({
      "Product Name": item.productName,
      Category: item.category,
      Quantity: item.quantity,
      "Expiry Date": item.expiryDate,
      "Vendor Name": item.vendorName,
      "Purchase Date": item.purchaseDate,
      "Unit Price": item.unitPrice,
      "Total Price": item.totalPrice,
    }))

    const csv = Papa.unparse(csvData)
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", `stock-data-${new Date().toISOString().split("T")[0]}.csv`)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // CSV Import
  const onDrop = (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (file) {
      Papa.parse(file, {
        complete: (results) => {
          try {
            const data = results.data as any[]
            const headers = data[0]
            const rows = data.slice(1)

            const newItems: StockItem[] = rows
              .filter((row) => row.length >= 8 && row[0]) // Filter out empty rows
              .map((row) => {
                const quantity = Number.parseInt(row[2]) || 0
                const unitPrice = Number.parseFloat(row[6]) || 0
                return {
                  id: generateId(),
                  productName: row[0],
                  category: row[1] as StockItem["category"],
                  quantity,
                  expiryDate: row[3],
                  vendorName: row[4],
                  purchaseDate: row[5],
                  unitPrice,
                  totalPrice: quantity * unitPrice,
                  createdAt: new Date().toISOString(),
                }
              })

            const updatedItems = [...stockItems, ...newItems]
            void saveStockItems(updatedItems)

            // Add inward movements for imported items
            newItems.forEach((item) => {
              addStockMovement(item.id, item.productName, "Inward", item.quantity, item.quantity)
            })

            alert(`Successfully imported ${newItems.length} items`)
          } catch (error) {
            alert("Error processing CSV file. Please check the format.")
          }
        },
        header: false,
        skipEmptyLines: true,
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
    },
    multiple: false,
  })

  // Filtered and searched items
  const filteredItems = useMemo(() => {
    return stockItems.filter((item) => {
      const matchesSearch =
        item.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.vendorName.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesCategory = categoryFilter === "all" || item.category === categoryFilter

      const matchesExpiry =
        expiryFilter === "all" ||
        (expiryFilter === "expiring" && isExpiringSoon(item.expiryDate, alertSettings.expiryWarningDays))

      return matchesSearch && matchesCategory && matchesExpiry
    })
  }, [stockItems, searchTerm, categoryFilter, expiryFilter, alertSettings])

  // Summary calculations
  const summary = useMemo(() => {
    const totalProducts = stockItems.length
    const expiringSoon = stockItems.filter((item) =>
      isExpiringSoon(item.expiryDate, alertSettings.expiryWarningDays),
    ).length
    const lowStockItems = stockItems.filter((item) => isLowStock(item.quantity, alertSettings.lowStockThreshold)).length
    const totalValue = stockItems.reduce((sum, item) => sum + item.totalPrice, 0)

    return { totalProducts, expiringSoon, lowStockItems, totalValue }
  }, [stockItems, alertSettings])

  const handleLoadSampleData = async () => {
    const data = generateSampleStockData()
    await saveStockItems(data.items)
    await saveStockMovements(data.movements)
    loadData()
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading stock data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground">Stock Management</h1>
          <p className="text-sm lg:text-base text-muted-foreground">
            Manage inventory, track expiry dates, and monitor stock levels
          </p>
        </div>
        {stockItems.length === 0 && (
          <Button onClick={handleLoadSampleData} variant="outline" className="w-full sm:w-auto bg-transparent">
            <Database className="mr-2 h-4 w-4" />
            Load Sample Data
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalProducts}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{summary.expiringSoon}</div>
            <p className="text-xs text-muted-foreground">Within {alertSettings.expiryWarningDays} days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Items</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{summary.lowStockItems}</div>
            <p className="text-xs text-muted-foreground">Less than {alertSettings.lowStockThreshold} units</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Stock Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatCurrency(summary.totalValue)}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="stock" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="stock">Stock Management</TabsTrigger>
          <TabsTrigger value="movements">Movement History</TabsTrigger>
          <TabsTrigger value="import">Import/Export</TabsTrigger>
          <TabsTrigger value="settings">Alert Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="space-y-6">
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-6">
            {/* Stock Entry Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  {editingItem ? "Edit Stock Item" : "Add Stock Item"}
                </CardTitle>
                <CardDescription>
                  {editingItem ? "Update stock item details" : "Enter new stock item details"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="productName">Product Name</Label>
                      <Input
                        id="productName"
                        value={formData.productName}
                        onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Select
                        value={formData.category}
                        onValueChange={(value) =>
                          setFormData({ ...formData, category: value as StockItem["category"] })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Medicine">Medicine</SelectItem>
                          <SelectItem value="Supplement">Supplement</SelectItem>
                          <SelectItem value="Others">Others</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="quantity">Quantity</Label>
                      <Input
                        id="quantity"
                        type="number"
                        value={formData.quantity}
                        onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                        required
                        min="0"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="expiryDate">Expiry Date</Label>
                      <Input
                        id="expiryDate"
                        type="date"
                        value={formData.expiryDate}
                        onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="vendorName">Vendor Name</Label>
                      <Input
                        id="vendorName"
                        value={formData.vendorName}
                        onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="purchaseDate">Purchase Date</Label>
                      <Input
                        id="purchaseDate"
                        type="date"
                        value={formData.purchaseDate}
                        onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="unitPrice">Unit Price (₹)</Label>
                      <Input
                        id="unitPrice"
                        type="number"
                        step="0.01"
                        value={formData.unitPrice}
                        onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                        required
                        min="0"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Total Price</Label>
                      <div className="p-2 bg-muted rounded-md text-sm">
                        {formData.quantity && formData.unitPrice
                          ? formatCurrency(Number.parseInt(formData.quantity) * Number.parseFloat(formData.unitPrice))
                          : "₹0"}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" className="flex-1">
                      {editingItem ? "Update Item" : "Add Item"}
                    </Button>
                    {editingItem && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setEditingItem(null)
                          setFormData({
                            productName: "",
                            category: "" as StockItem["category"],
                            quantity: "",
                            expiryDate: "",
                            vendorName: "",
                            purchaseDate: "",
                            unitPrice: "",
                          })
                        }}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Stock Table */}
            <Card>
              <CardHeader>
                <CardTitle>Stock Items</CardTitle>
                <CardDescription>Manage your inventory with alerts for expiry and low stock</CardDescription>

                {/* Search and Filters */}
                <div className="flex flex-col sm:flex-row gap-2 pt-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search products or vendors..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8"
                    />
                  </div>

                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-full sm:w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="Medicine">Medicine</SelectItem>
                      <SelectItem value="Supplement">Supplement</SelectItem>
                      <SelectItem value="Others">Others</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={expiryFilter} onValueChange={setExpiryFilter}>
                    <SelectTrigger className="w-full sm:w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Items</SelectItem>
                      <SelectItem value="expiring">Expiring Soon</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>Expiry</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Unit Price</TableHead>
                        <TableHead>Total</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredItems.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            No stock items found
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredItems.map((item) => (
                          <TableRow
                            key={item.id}
                            className={`
                              ${isExpiringSoon(item.expiryDate, alertSettings.expiryWarningDays) ? "bg-red-50 hover:bg-red-100" : ""}
                              ${isLowStock(item.quantity, alertSettings.lowStockThreshold) && !isExpiringSoon(item.expiryDate, alertSettings.expiryWarningDays) ? "bg-yellow-50 hover:bg-yellow-100" : ""}
                            `}
                          >
                            <TableCell className="font-medium">
                              <div>
                                <div>{item.productName}</div>
                                <div className="text-xs text-muted-foreground">Added {formatDate(item.createdAt)}</div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{item.category}</Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {item.quantity}
                                {isLowStock(item.quantity, alertSettings.lowStockThreshold) && (
                                  <AlertTriangle className="h-3 w-3 text-yellow-500" />
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {formatDate(item.expiryDate)}
                                {isExpiringSoon(item.expiryDate, alertSettings.expiryWarningDays) && (
                                  <AlertTriangle className="h-3 w-3 text-red-500" />
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{item.vendorName}</TableCell>
                            <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
                            <TableCell className="font-medium">{formatCurrency(item.totalPrice)}</TableCell>
                            <TableCell>
                              <div className="flex gap-1">
                                <Button size="sm" variant="outline" onClick={() => handleEdit(item)}>
                                  <Edit className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDelete(item.id)}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="movements" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Stock Movement History
              </CardTitle>
              <CardDescription>Track all inward and outward stock movements</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Product Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Remaining Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockMovements.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No stock movements recorded
                        </TableCell>
                      </TableRow>
                    ) : (
                      stockMovements
                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                        .map((movement) => (
                          <TableRow key={movement.id}>
                            <TableCell>{formatDate(movement.date)}</TableCell>
                            <TableCell className="font-medium">{movement.productName}</TableCell>
                            <TableCell>
                              <Badge
                                variant={movement.type === "Inward" ? "default" : "secondary"}
                                className={
                                  movement.type === "Inward" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                                }
                              >
                                {movement.type}
                              </Badge>
                            </TableCell>
                            <TableCell>{movement.quantity}</TableCell>
                            <TableCell>{movement.remainingStock}</TableCell>
                          </TableRow>
                        ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="import" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Export */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Export Stock Data
                </CardTitle>
                <CardDescription>Download your stock data as CSV file</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={handleExport} className="w-full" disabled={stockItems.length === 0}>
                  <Download className="mr-2 h-4 w-4" />
                  Export to CSV
                </Button>
              </CardContent>
            </Card>

            {/* Import */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Import Stock Data
                </CardTitle>
                <CardDescription>Upload CSV file to bulk add stock items</CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  {...getRootProps()}
                  className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                    isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                  }`}
                >
                  <input {...getInputProps()} />
                  <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                  {isDragActive ? (
                    <p>Drop the CSV file here...</p>
                  ) : (
                    <div>
                      <p className="text-sm font-medium">Click to upload or drag and drop</p>
                      <p className="text-xs text-muted-foreground mt-1">CSV files only</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium mb-2">CSV Format:</p>
                  <p className="text-xs text-muted-foreground">
                    Product Name, Category, Quantity, Expiry Date (YYYY-MM-DD), Vendor Name, Purchase Date (YYYY-MM-DD),
                    Unit Price, Total Price
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Alert Settings
              </CardTitle>
              <CardDescription>
                Customize your alert thresholds for expiry warnings and low stock notifications
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="expiryWarningDays">Expiry Warning Days</Label>
                    <Input
                      id="expiryWarningDays"
                      type="number"
                      min="1"
                      max="365"
                      value={alertSettings.expiryWarningDays}
                      onChange={(e) => {
                        const newSettings = {
                          ...alertSettings,
                          expiryWarningDays: Number.parseInt(e.target.value) || 15,
                        }
                        saveAlertSettings(newSettings)
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      Products expiring within this many days will be highlighted in red
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="lowStockThreshold">Low Stock Threshold</Label>
                    <Input
                      id="lowStockThreshold"
                      type="number"
                      min="1"
                      max="1000"
                      value={alertSettings.lowStockThreshold}
                      onChange={(e) => {
                        const newSettings = {
                          ...alertSettings,
                          lowStockThreshold: Number.parseInt(e.target.value) || 10,
                        }
                        saveAlertSettings(newSettings)
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      Products with quantity below this number will be highlighted in yellow
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-2">Current Alert Settings</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Expiry Warning:</span>
                        <span className="font-medium">{alertSettings.expiryWarningDays} days</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Low Stock Threshold:</span>
                        <span className="font-medium">{alertSettings.lowStockThreshold} units</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-blue-50 rounded-lg">
                    <h4 className="font-medium mb-2 text-blue-800">Alert Color Guide</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-red-100 border border-red-200 rounded"></div>
                        <span>Red: Expiring soon</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-yellow-100 border border-yellow-200 rounded"></div>
                        <span>Yellow: Low stock</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-white border border-gray-200 rounded"></div>
                        <span>White: Normal stock</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
