"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Package, BarChart3, Users, Settings, Menu, X, LogOut } from "lucide-react"
import { useAuth } from "@/lib/auth"

const navigation = [
  {
    name: "Order Tracking",
    href: "/dashboard",
    icon: Package,
    current: true,
  },
  {
    name: "Stock Management",
    href: "/dashboard/stock",
    icon: BarChart3,
    current: false,
    disabled: false,
  },
  {
    name: "Recurring Customers",
    href: "/dashboard/customers",
    icon: Users,
    current: false,
    disabled: false,
  },
  {
    name: "Settings",
    href: "/dashboard/settings",
    icon: Settings,
    current: false,
    disabled: true,
  },
]

export function DashboardSidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const pathname = usePathname()
  const { logout } = useAuth()
  const handleLogout = () => {
    logout()
    window.location.href = "/login"
  }

  return (
    <>
      {/* Mobile menu button */}
      <div className="lg:hidden fixed top-4 left-4 z-50">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="bg-card"
        >
          {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
      </div>

      {/* Mobile backdrop */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 bg-sidebar border-r border-sidebar-border transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-0",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center px-6 py-6 border-b border-sidebar-border">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-sidebar-primary/10 rounded-lg">
                <Package className="h-6 w-6 text-sidebar-primary" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-sidebar-foreground">OrderTrack</h1>
                <p className="text-xs text-sidebar-foreground/60">Pro Dashboard</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2">
            {navigation.map((item) => {
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.name}
                  href={item.disabled ? "#" : item.href}
                  className={cn(
                    "flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    item.disabled && "opacity-50 cursor-not-allowed",
                  )}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  <item.icon className="mr-3 h-5 w-5" />
                  {item.name}
                  {item.disabled && <span className="ml-auto text-xs bg-muted px-2 py-1 rounded">Soon</span>}
                </Link>
              )
            })}
          </nav>

          {/* Footer */}
          <div className="px-4 py-4 border-t border-sidebar-border">
            <Button variant="outline" className="w-full justify-start" onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </Button>
            <p className="text-xs text-sidebar-foreground/60 text-center mt-3">OrderTrack Pro v1.0</p>
          </div>
        </div>
      </div>
    </>
  )
}
