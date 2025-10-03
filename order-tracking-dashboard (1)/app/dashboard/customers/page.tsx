"use client"

import { useState, useCallback, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Upload, Users, Clock, AlertTriangle, Download, Database, Trash2, Settings } from "lucide-react"
import { useDropzone } from "react-dropzone"
import Papa from "papaparse"
import { useAuth } from "@/lib/auth"
import { db } from "@/lib/firebase"
import { doc, getDoc, setDoc } from "firebase/firestore"

interface Customer {
  id: string
  name: string
  phone: string
  address: string
  deliveredDate: string
  followUpDate: string
  isDueToday: boolean
  uploadDate: string
  productType: string // Added product type field
  productValidity: number // Added product validity in days
}

interface UploadHistory {
  date: string
  filename: string
  recordsAdded: number
  duplicatesSkipped: number
}

interface ProductConfig {
  name: string
  validityDays: number
  followUpDays: number
}

export default function RecurringCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [uploadHistory, setUploadHistory] = useState<UploadHistory[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const { user } = useAuth()

  const [productConfigs, setProductConfigs] = useState<ProductConfig[]>([
    { name: "15 Day Product", validityDays: 15, followUpDays: 12 },
    { name: "30 Day Product", validityDays: 30, followUpDays: 25 },
  ])

  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!user || !db) return
      const customersRef = doc(db as any, `users/${user.id}/customers`, "list")
      const historyRef = doc(db as any, `users/${user.id}/customers`, "history")
      const configsRef = doc(db as any, `users/${user.id}/customers`, "configs")

      const [customersSnap, historySnap, configsSnap] = await Promise.all([
        getDoc(customersRef),
        getDoc(historyRef),
        getDoc(configsRef),
      ])

      if (customersSnap.exists()) {
        try {
          const parsedCustomers = (customersSnap.data().customers || []) as Customer[]
          const updatedCustomers = parsedCustomers.map((customer: Customer) => ({
            ...customer,
            isDueToday: isDueToday(customer.followUpDate),
          }))
          setCustomers(updatedCustomers)
        } catch (error) {
          console.error("[v0] Error loading customers:", error)
        }
      }

      if (historySnap.exists()) {
        try {
          setUploadHistory((historySnap.data().history || []) as UploadHistory[])
        } catch (error) {
          console.error("[v0] Error loading upload history:", error)
        }
      }

      if (configsSnap.exists()) {
        try {
          setProductConfigs((configsSnap.data().configs || []) as ProductConfig[])
        } catch (error) {
          console.error("[v0] Error loading product configs:", error)
        }
      }
    }
    void load()
  }, [user])

  useEffect(() => {
    // Persist configs to Firestore and recalc follow-ups
    const persist = async () => {
      if (!user || !db) return
      const configsRef = doc(db as any, `users/${user.id}/customers`, "configs")
      await setDoc(configsRef, { configs: productConfigs })
    }
    void persist()

    if (customers.length > 0) {
      const updatedCustomers = customers.map((customer) => {
        const newFollowUpDate = calculateFollowUpDate(customer.deliveredDate, customer.productType)
        return {
          ...customer,
          followUpDate: newFollowUpDate,
          isDueToday: isDueToday(newFollowUpDate),
        }
      })
      setCustomers(updatedCustomers)
    }
  }, [productConfigs])

  const calculateFollowUpDate = (deliveredDate: string, productType: string): string => {
    const config = productConfigs.find((p) => p.name === productType)
    const followUpDays = config ? config.followUpDays : 22 // fallback to 22 days

    const date = new Date(deliveredDate)
    date.setDate(date.getDate() + followUpDays)
    return date.toISOString().split("T")[0]
  }

  const isDueToday = (followUpDate: string): boolean => {
    const today = new Date().toISOString().split("T")[0]
    return followUpDate === today
  }

  const isDuplicateCustomer = (
    newCustomer: Omit<Customer, "id" | "isDueToday" | "uploadDate">,
    existingCustomers: Customer[],
  ): boolean => {
    return existingCustomers.some(
      (existing) =>
        existing.name.toLowerCase() === newCustomer.name.toLowerCase() &&
        existing.phone === newCustomer.phone &&
        existing.deliveredDate === newCustomer.deliveredDate,
    )
  }

  const detectProductType = (row: any): { productType: string; productValidity: number } => {
    // Check if CSV has Product Type column
    if (row["Product Type"]) {
      const productType = row["Product Type"].trim()
      const config = productConfigs.find(
        (p) =>
          p.name.toLowerCase().includes(productType.toLowerCase()) ||
          productType.toLowerCase().includes(p.validityDays.toString()),
      )
      if (config) {
        return { productType: config.name, productValidity: config.validityDays }
      }
    }

    // Check if CSV has Product Validity column
    if (row["Product Validity"]) {
      const validity = Number.parseInt(row["Product Validity"])
      const config = productConfigs.find((p) => p.validityDays === validity)
      if (config) {
        return { productType: config.name, productValidity: config.validityDays }
      }
    }

    // Default to first product type if not specified
    return {
      productType: productConfigs[0]?.name || "15 Day Product",
      productValidity: productConfigs[0]?.validityDays || 15,
    }
  }

  const parseFlexibleDate = (dateString: string): string | null => {
    if (!dateString || dateString.trim() === "") return null

    const cleanDate = dateString.trim()

    // Try different date formats
    const formats = [
      // DD-MM-YYYY or DD/MM/YYYY
      /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/,
      // MM-DD-YYYY or MM/DD/YYYY
      /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/,
      // YYYY-MM-DD or YYYY/MM/DD
      /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/,
      // DD-MM-YY or DD/MM/YY
      /^(\d{1,2})[-/](\d{1,2})[-/](\d{2})$/,
    ]

    // First try YYYY-MM-DD format (ISO standard)
    const isoMatch = cleanDate.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
    if (isoMatch) {
      const [, year, month, day] = isoMatch
      const date = new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day))
      if (!isNaN(date.getTime())) {
        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      }
    }

    // Try DD-MM-YYYY format (common in many countries)
    const ddmmyyyyMatch = cleanDate.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
    if (ddmmyyyyMatch) {
      const [, day, month, year] = ddmmyyyyMatch
      const date = new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day))
      if (!isNaN(date.getTime()) && Number.parseInt(day) <= 31 && Number.parseInt(month) <= 12) {
        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      }
    }

    // Try MM-DD-YYYY format (US format)
    const mmddyyyyMatch = cleanDate.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
    if (mmddyyyyMatch) {
      const [, month, day, year] = mmddyyyyMatch
      const date = new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day))
      if (!isNaN(date.getTime()) && Number.parseInt(day) <= 31 && Number.parseInt(month) <= 12) {
        // Only use this if day > 12 (to distinguish from DD-MM format)
        if (Number.parseInt(day) > 12 || Number.parseInt(month) <= 12) {
          return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
        }
      }
    }

    // Try DD-MM-YY format
    const ddmmyyMatch = cleanDate.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2})$/)
    if (ddmmyyMatch) {
      const [, day, month, yy] = ddmmyyMatch
      const year = Number.parseInt(yy) < 50 ? `20${yy}` : `19${yy}` // Assume 00-49 is 2000-2049, 50-99 is 1950-1999
      const date = new Date(Number.parseInt(year), Number.parseInt(month) - 1, Number.parseInt(day))
      if (!isNaN(date.getTime()) && Number.parseInt(day) <= 31 && Number.parseInt(month) <= 12) {
        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
      }
    }

    return null
  }

  const validateCSVRow = (row: any, rowIndex: number): string[] => {
    const errors: string[] = []

    if (!row["Customer Name"] || row["Customer Name"].trim() === "") {
      errors.push(`Row ${rowIndex + 1}: Missing Customer Name`)
    }

    if (!row["Phone Number"] || row["Phone Number"].trim() === "") {
      errors.push(`Row ${rowIndex + 1}: Missing Phone Number`)
    }

    if (!row["Delivered Date"] || row["Delivered Date"].trim() === "") {
      errors.push(`Row ${rowIndex + 1}: Missing Delivered Date`)
    } else {
      const parsedDate = parseFlexibleDate(row["Delivered Date"])
      if (!parsedDate) {
        errors.push(
          `Row ${rowIndex + 1}: Invalid date format. Supported formats: DD-MM-YYYY, MM-DD-YYYY, YYYY-MM-DD (e.g., 15-01-2024, 01-15-2024, 2024-01-15)`,
        )
      }
    }

    return errors
  }

  const processCSVData = (data: any[], filename: string): { newCustomers: Customer[]; duplicatesSkipped: number } => {
    console.log("[v0] Processing CSV data:", data)

    if (!data || data.length === 0) {
      throw new Error("CSV file is empty or contains no valid data")
    }

    // Check if required headers exist
    const firstRow = data[0]
    const requiredHeaders = ["Customer Name", "Phone Number", "Delivered Date"]
    const missingHeaders = requiredHeaders.filter((header) => !(header in firstRow))

    if (missingHeaders.length > 0) {
      throw new Error(
        `Missing required columns: ${missingHeaders.join(", ")}. Please ensure your CSV has these exact column names.`,
      )
    }

    // Validate all rows and collect errors
    const allErrors: string[] = []
    data.forEach((row, index) => {
      const rowErrors = validateCSVRow(row, index)
      allErrors.push(...rowErrors)
    })

    if (allErrors.length > 0) {
      throw new Error(
        `CSV validation errors:\n${allErrors.slice(0, 5).join("\n")}${allErrors.length > 5 ? `\n... and ${allErrors.length - 5} more errors` : ""}`,
      )
    }

    const currentDate = new Date().toISOString().split("T")[0]
    let duplicatesSkipped = 0

    const newCustomers = data
      .filter((row) => row["Customer Name"] && row["Phone Number"] && row["Delivered Date"])
      .map((row, index) => {
        const parsedDeliveredDate = parseFlexibleDate(row["Delivered Date"])
        const deliveredDate = parsedDeliveredDate || row["Delivered Date"] // fallback to original if parsing fails

        const { productType, productValidity } = detectProductType(row)
        const followUpDate = calculateFollowUpDate(deliveredDate, productType)

        return {
          id: `customer-${Date.now()}-${index}`,
          name: row["Customer Name"].trim(),
          phone: row["Phone Number"].trim(),
          address: row["Address"] ? row["Address"].trim() : "",
          deliveredDate,
          followUpDate,
          isDueToday: isDueToday(followUpDate),
          uploadDate: currentDate,
          productType, // Added product type
          productValidity, // Added product validity
        }
      })
      .filter((newCustomer) => {
        if (isDuplicateCustomer(newCustomer, customers)) {
          duplicatesSkipped++
          return false
        }
        return true
      })

    return { newCustomers, duplicatesSkipped }
  }

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0]
      if (!file) return

      console.log("[v0] Processing file:", file.name, file.type, file.size)
      setIsUploading(true)
      setUploadError(null)

      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          console.log("[v0] Papa parse results:", results)
          try {
            if (results.errors && results.errors.length > 0) {
              console.log("[v0] Papa parse errors:", results.errors)
              const errorMessages = results.errors.map((err) => `Line ${err.row}: ${err.message}`).join("\n")
              throw new Error(`CSV parsing errors:\n${errorMessages}`)
            }

            const { newCustomers, duplicatesSkipped } = processCSVData(results.data, file.name)
            console.log("[v0] New customers to add:", newCustomers)
            console.log("[v0] Duplicates skipped:", duplicatesSkipped)

            setCustomers((prevCustomers) => [...prevCustomers, ...newCustomers])

            const uploadRecord: UploadHistory = {
              date: new Date().toISOString().split("T")[0],
              filename: file.name,
              recordsAdded: newCustomers.length,
              duplicatesSkipped,
            }
            setUploadHistory((prevHistory) => [uploadRecord, ...prevHistory])

            if (user && db) {
              const customersRef = doc(db as any, `users/${user.id}/customers`, "list")
              const historyRef = doc(db as any, `users/${user.id}/customers`, "history")
              Promise.all([
                setDoc(customersRef, { customers: [...customers, ...newCustomers] }),
                setDoc(historyRef, { history: [uploadRecord, ...uploadHistory] }),
              ])
            }

            setIsUploading(false)

            if (newCustomers.length > 0) {
              setUploadError(
                `✅ Successfully added ${newCustomers.length} new customers${duplicatesSkipped > 0 ? ` (${duplicatesSkipped} duplicates skipped)` : ""}`,
              )
            } else if (duplicatesSkipped > 0) {
              setUploadError(`ℹ️ No new customers added. All ${duplicatesSkipped} records were duplicates.`)
            }
          } catch (error) {
            console.log("[v0] Processing error:", error)
            setUploadError(
              error instanceof Error ? error.message : "Error processing CSV file. Please check the format.",
            )
            setIsUploading(false)
          }
        },
        error: (error) => {
          console.log("[v0] Papa parse error:", error)
          setUploadError(`CSV parsing error: ${error.message}`)
          setIsUploading(false)
        },
      })
    },
    [customers, productConfigs], // Added productConfigs as dependency
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/csv": [".csv"],
      "application/vnd.ms-excel": [".csv"],
    },
    maxFiles: 1,
  })

  const clearAllData = async () => {
    if (confirm("Are you sure you want to clear all customer data? This action cannot be undone.")) {
      setCustomers([])
      setUploadHistory([])
      if (user && db) {
        const customersRef = doc(db as any, `users/${user.id}/customers`, "list")
        const historyRef = doc(db as any, `users/${user.id}/customers`, "history")
        const configsRef = doc(db as any, `users/${user.id}/customers`, "configs")
        await Promise.all([
          setDoc(customersRef, { customers: [] }),
          setDoc(historyRef, { history: [] }),
          setDoc(configsRef, { configs: productConfigs }),
        ])
      }
    }
  }

  const downloadSampleCSV = () => {
    const sampleData = [
      {
        "Customer Name": "John Doe",
        "Phone Number": "+1234567890",
        Address: "123 Main St, City, State",
        "Delivered Date": "15-01-2024",
        "Product Type": "15 Day Product",
      },
      {
        "Customer Name": "Jane Smith",
        "Phone Number": "+0987654321",
        Address: "456 Oak Ave, City, State",
        "Delivered Date": "2024-01-20",
        "Product Type": "30 Day Product",
      },
      {
        "Customer Name": "Mike Johnson",
        "Phone Number": "+1122334455",
        Address: "789 Pine St, City, State",
        "Delivered Date": "01/25/2024",
        "Product Validity": "15",
      },
    ]

    const csv = Papa.unparse(sampleData)
    const blob = new Blob([csv], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "sample-customers.csv"
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const updateProductConfig = (index: number, field: keyof ProductConfig, value: string | number) => {
    const updatedConfigs = [...productConfigs]
    updatedConfigs[index] = { ...updatedConfigs[index], [field]: value }
    setProductConfigs(updatedConfigs)
  }

  const addProductConfig = () => {
    const newConfig: ProductConfig = {
      name: `${productConfigs.length * 15 + 15} Day Product`,
      validityDays: productConfigs.length * 15 + 15,
      followUpDays: productConfigs.length * 15 + 10,
    }
    setProductConfigs([...productConfigs, newConfig])
  }

  const removeProductConfig = (index: number) => {
    if (productConfigs.length > 1) {
      const updatedConfigs = productConfigs.filter((_, i) => i !== index)
      setProductConfigs(updatedConfigs)
    }
  }

  const dueCustomers = customers.filter((customer) => customer.isDueToday)
  const allCustomers = customers

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Recurring Customers</h1>
          <p className="text-muted-foreground">Track customer deliveries and product-specific follow-up schedules</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Database className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{customers.length} total customers</span>
          </div>
          {customers.length > 0 && (
            <Button variant="outline" size="sm" onClick={clearAllData}>
              <Trash2 className="h-4 w-4 mr-2" />
              Clear All Data
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <Settings className="h-5 w-5" />
                <span>Product Follow-up Configuration</span>
              </CardTitle>
              <CardDescription>
                Set different follow-up periods for different product types based on their validity
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setShowSettings(!showSettings)}>
              {showSettings ? "Hide Settings" : "Show Settings"}
            </Button>
          </div>
        </CardHeader>
        {showSettings && (
          <CardContent className="space-y-4">
            {productConfigs.map((config, index) => (
              <div key={index} className="flex items-center space-x-4 p-4 border rounded-lg">
                <div className="flex-1">
                  <label className="text-sm font-medium">Product Name:</label>
                  <input
                    type="text"
                    value={config.name}
                    onChange={(e) => updateProductConfig(index, "name", e.target.value)}
                    className="w-full mt-1 px-3 py-1 border border-input rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Validity (Days):</label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={config.validityDays}
                    onChange={(e) => updateProductConfig(index, "validityDays", Number.parseInt(e.target.value) || 15)}
                    className="w-20 mt-1 px-3 py-1 border border-input rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Follow-up After (Days):</label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={config.followUpDays}
                    onChange={(e) => updateProductConfig(index, "followUpDays", Number.parseInt(e.target.value) || 12)}
                    className="w-20 mt-1 px-3 py-1 border border-input rounded-md text-sm"
                  />
                </div>
                {productConfigs.length > 1 && (
                  <Button variant="outline" size="sm" onClick={() => removeProductConfig(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            <Button variant="outline" onClick={addProductConfig}>
              Add New Product Type
            </Button>
            <div className="text-xs text-muted-foreground mt-2">
              Changes apply immediately to all customers. CSV can include "Product Type" or "Product Validity" columns.
            </div>
          </CardContent>
        )}
      </Card>

      {uploadHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Clock className="h-5 w-5" />
              <span>Upload History</span>
            </CardTitle>
            <CardDescription>Recent CSV uploads and data additions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {uploadHistory.slice(0, 5).map((upload, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div>
                    <p className="font-medium">{upload.filename}</p>
                    <p className="text-sm text-muted-foreground">{upload.date}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-green-600">+{upload.recordsAdded} added</p>
                    {upload.duplicatesSkipped > 0 && (
                      <p className="text-xs text-muted-foreground">{upload.duplicatesSkipped} duplicates skipped</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* CSV Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Upload className="h-5 w-5" />
            <span>Upload Customer Data</span>
          </CardTitle>
          <CardDescription>
            Upload daily CSV files with product-specific data. Include "Product Type" or "Product Validity" columns for
            automatic follow-up calculation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Upload Area */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
            }`}
          >
            <input {...getInputProps()} />
            <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            {isDragActive ? (
              <p className="text-primary">Drop the CSV file here...</p>
            ) : (
              <div>
                <p className="text-foreground font-medium mb-2">Drag & drop a CSV file here, or click to select</p>
                <p className="text-sm text-muted-foreground">Required: Customer Name, Phone Number, Delivered Date</p>
                <p className="text-sm text-muted-foreground">Optional: Address, Product Type, Product Validity</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Product-specific follow-up periods will be applied automatically
                </p>
              </div>
            )}
          </div>

          {/* Sample CSV Download */}
          <div className="flex justify-center">
            <Button variant="outline" size="sm" onClick={downloadSampleCSV}>
              <Download className="h-4 w-4 mr-2" />
              Download Sample CSV
            </Button>
          </div>

          {/* Upload Status */}
          {isUploading && (
            <Alert>
              <Clock className="h-4 w-4" />
              <AlertDescription>Processing CSV file...</AlertDescription>
            </Alert>
          )}

          {uploadError && (
            <Alert variant={uploadError.startsWith("✅") || uploadError.startsWith("ℹ️") ? "default" : "destructive"}>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="whitespace-pre-line">{uploadError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Due for Follow-up Today */}
      {dueCustomers.length > 0 && (
        <Card className="border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-950/20">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2 text-red-700 dark:text-red-400">
              <AlertTriangle className="h-5 w-5" />
              <span>Due for Follow-up Today</span>
              <Badge variant="destructive" className="ml-2">
                {dueCustomers.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-red-600 dark:text-red-300">
              These customers are due for follow-up today based on their product validity periods
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer Name</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead className="hidden md:table-cell">Product Type</TableHead>
                    <TableHead className="hidden md:table-cell">Address</TableHead>
                    <TableHead>Delivered Date</TableHead>
                    <TableHead>Follow-up Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dueCustomers.map((customer) => (
                    <TableRow key={customer.id} className="bg-red-50/50 dark:bg-red-950/10">
                      <TableCell className="font-medium">{customer.name}</TableCell>
                      <TableCell>{customer.phone}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="outline">{customer.productType}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{customer.address}</TableCell>
                      <TableCell>{customer.deliveredDate}</TableCell>
                      <TableCell>
                        <Badge variant="destructive">Today</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* All Customers */}
      {allCustomers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Users className="h-5 w-5" />
              <span>All Customers</span>
              <Badge variant="secondary" className="ml-2">
                {allCustomers.length}
              </Badge>
            </CardTitle>
            <CardDescription>Complete database with product-specific follow-up schedules</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer Name</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead className="hidden md:table-cell">Product Type</TableHead>
                    <TableHead className="hidden md:table-cell">Address</TableHead>
                    <TableHead>Delivered Date</TableHead>
                    <TableHead>Follow-up Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allCustomers.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium">{customer.name}</TableCell>
                      <TableCell>{customer.phone}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="outline">{customer.productType}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{customer.address}</TableCell>
                      <TableCell>{customer.deliveredDate}</TableCell>
                      <TableCell>{customer.followUpDate}</TableCell>
                      <TableCell>
                        {customer.isDueToday ? (
                          <Badge variant="destructive">Due Today</Badge>
                        ) : (
                          <Badge variant="secondary">Scheduled</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {customers.length === 0 && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-medium text-foreground mb-2">No customers uploaded yet</h3>
              <p className="text-muted-foreground mb-4">Upload a CSV file to start tracking your recurring customers</p>
              <Button variant="outline" onClick={downloadSampleCSV}>
                <Download className="h-4 w-4 mr-2" />
                Download Sample CSV Format
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
