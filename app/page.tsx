"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { useUserStore } from "@/store/data"
import api from "@/lib/api"
import { useToast } from "@/hooks/use-toast"
import Dashboard from "@/components/dashboard/dashboard"

export default function Home() {
  const router = useRouter()
  const { toast } = useToast()
  const { user, update } = useUserStore()
  const [isLoading, setIsLoading] = useState(true)
  const authCheckAttemptsRef = useRef(0)
  const isCheckingRef = useRef(false)

  const checkAuth = useCallback(async () => {
    if (isCheckingRef.current) {
      console.log("Auth check already in progress (ref), skipping.");
      return;
    }
    isCheckingRef.current = true;

    try {
      const token = localStorage.getItem("token")
      if (!token) {
        router.push("/login")
        isCheckingRef.current = false;
        return
      }

      const response = await api.get("/api/v1/auth/check-auth")
      if (response.data && response.data.username) {
        if (user?.username !== response.data.username || user?.email !== response.data.email) {
          update({
            ...user,
            username: response.data.username,
            email: response.data.email
          })
        }
        authCheckAttemptsRef.current = 0;
      } else {
        throw new Error("Invalid user data received")
      }
    } catch (error: any) {
      if (error.message === 'Duplicate request cancelled') {
        console.warn("Auth check duplicate request cancelled, not retrying this specific error.");
        return;
      }
      console.error("Auth check failed:", error)
      
      authCheckAttemptsRef.current += 1;
      
      if (authCheckAttemptsRef.current >= 3) {
        localStorage.removeItem("token")
        toast({
          title: "Authentication Error",
          description: "Please log in again to continue.",
          variant: "destructive",
        })
        router.push("/login")
        authCheckAttemptsRef.current = 0;
        return
      }

      await new Promise(resolve => setTimeout(resolve, 2000))
      isCheckingRef.current = false;
      checkAuth();
      return;
    } finally {
      setIsLoading(false)
      isCheckingRef.current = false;
    }
  }, [router, update, user, toast])

  useEffect(() => {
    checkAuth()
  }, [])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!user) {
    return null // Router will handle redirect
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <Dashboard />
    </main>
  )
}
