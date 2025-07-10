"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "@/components/ui/use-toast"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import { useEmailStore } from "@/store/data"
import api from "@/lib/api"

console.log('render AuthForm')

export default function AuthForm() {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({ username: "", password: "" })
    const [resetMode, setResetMode] = useState(false)
    const [resetToken, setResetToken] = useState("")
    const [newPassword, setNewPassword] = useState("")
    const [confirmPassword, setConfirmPassword] = useState("")
    const [showResetForm, setShowResetForm] = useState(false)
    const [resetSuccess, setResetSuccess] = useState(false)
    const [errors, setErrors] = useState({ username: "", password: "", general: "" })
    const { setEmail } = useEmailStore()

    const clearErrors = () => {
        setErrors({ username: "", password: "", general: "" })
    }

    const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        clearErrors()

        const { username, password } = formData
        const form = new URLSearchParams()
        form.append("username", username)
        form.append("password", password)

        try {
            const response = await api.post("/api/v1/auth/login", form, {
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
            })

            if (response.status === 200 && response.data?.access_token) {
                setEmail(username)
                localStorage.setItem("token", response.data.access_token)
                router.push("/")
                toast({ title: "Login Successful", description: "You're in!" })
            }
        } catch (error: any) {
            console.error("Login error:", error)

            let errorMessage = "Authentication failed. Please check your credentials."

            if (error?.response?.status === 401) {
                errorMessage = "Invalid username or password"
            } else if (error?.response?.status === 400) {
                const detail = error?.response?.data?.detail
                if (detail) {
                    if (detail.includes("inactive") || detail.includes("INACTIVE")) {
                        errorMessage = "Your account is inactive. Please contact support or verify your email."
                    } else if (detail.includes("password")) {
                        errorMessage = "Invalid password"
                    } else if (detail.includes("username") || detail.includes("email")) {
                        errorMessage = "Invalid username or email"
                    } else {
                        errorMessage = detail
                    }
                } else {
                    errorMessage = "Invalid credentials"
                }
            } else if (error?.response?.status === 422) {
                errorMessage = "Please check your input format"
            } else if (error?.response?.status >= 500) {
                errorMessage = "Server error. Please try again later."
            }

            setErrors(prev => ({ ...prev, general: errorMessage }))

            toast({
                title: "Login Failed",
                description: errorMessage,
                variant: "destructive",
                duration: 5000,
            })
        } finally {
            setLoading(false)
        }
    }

    const handlePasswordResetRequest = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        clearErrors()

        try {
            const response = await api.post("/api/v1/auth/password-reset-request", {
                username: formData.username,
            })

            if (response.status === 200) {
                toast({
                    title: "Reset Email Sent",
                    description: "If this email exists, you'll receive reset instructions.",
                })
                setShowResetForm(true)
            }
        } catch (error: any) {
            const errorMessage = error?.response?.data?.detail || "Could not initiate password reset."
            setErrors(prev => ({ ...prev, general: errorMessage }))

            toast({
                title: "Reset Failed",
                description: errorMessage,
                variant: "destructive",
            })
        } finally {
            setLoading(false)
        }
    }

    const handlePasswordReset = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        clearErrors()

        if (newPassword !== confirmPassword) {
            const errorMessage = "Please make sure both passwords match."
            setErrors(prev => ({ ...prev, general: errorMessage }))
            toast({
                title: "Passwords don't match",
                description: errorMessage,
                variant: "destructive",
            })
            setLoading(false)
            return
        }

        try {
            const response = await api.post("/api/v1/auth/password-reset", {
                reset_token: resetToken,
                new_password: newPassword,
            })

            if (response.status === 200) {
                setResetSuccess(true)

                toast({
                    title: "✅ Password Reset Successful!",
                    description: "Please login with your new password.",
                    duration: 3000,
                })

                setTimeout(() => {
                    setResetSuccess(false)
                    setShowResetForm(false)
                    setResetMode(false)
                    setResetToken("")
                    setNewPassword("")
                    setConfirmPassword("")
                    setFormData({ username: "", password: "" })
                    router.push("/login")
                }, 3200)
            }
        } catch (error: any) {
            const errorMessage = error?.response?.data?.detail || "Invalid or expired reset token."
            setErrors(prev => ({ ...prev, general: errorMessage }))

            toast({
                title: "Reset Failed",
                description: errorMessage,
                variant: "destructive",
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <CardTitle className="text-2xl font-bold tracking-tight">
                        {showResetForm ? "Set New Password" : resetMode ? "Reset Password" : "Login"}
                    </CardTitle>
                    <CardDescription>
                        {showResetForm
                            ? "Enter your reset token and new password"
                            : resetMode
                                ? "Enter your username to receive reset instructions"
                                : "Welcome back! Please enter your details"}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {resetSuccess ? (
                        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
                            <div className="flex items-center">
                                <div className="text-green-600 mr-2">✅</div>
                                <div>
                                    <p className="text-sm font-medium text-green-800">Password Reset Successful!</p>
                                    <p className="text-sm text-green-600">Redirecting to login...</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {errors.general && (
                                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                                    <p className="text-sm text-red-600">{errors.general}</p>
                                </div>
                            )}

                            {showResetForm ? (
                                <form onSubmit={handlePasswordReset} className="space-y-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="resetToken">Reset Token</Label>
                                        <Input
                                            id="resetToken"
                                            type="text"
                                            placeholder="Enter reset token from email"
                                            value={resetToken}
                                            onChange={(e) => {
                                                setResetToken(e.target.value)
                                                clearErrors()
                                            }}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="newPassword">New Password</Label>
                                        <Input
                                            id="newPassword"
                                            type="password"
                                            placeholder="Enter new password"
                                            value={newPassword}
                                            onChange={(e) => {
                                                setNewPassword(e.target.value)
                                                clearErrors()
                                            }}
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="confirmPassword">Confirm Password</Label>
                                        <Input
                                            id="confirmPassword"
                                            type="password"
                                            placeholder="Confirm new password"
                                            value={confirmPassword}
                                            onChange={(e) => {
                                                setConfirmPassword(e.target.value)
                                                clearErrors()
                                            }}
                                            required
                                        />
                                    </div>
                                    <Button type="submit" className="w-full" disabled={loading}>
                                        {loading ? "Processing..." : "Reset Password"}
                                    </Button>
                                </form>
                            ) : (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault()
                                        if (resetMode) {
                                            handlePasswordResetRequest(e)
                                        } else {
                                            handleLogin(e)
                                        }
                                    }}
                                    className="space-y-4"
                                >
                                    <div className="space-y-2">
                                        <Label htmlFor="username">Username</Label>
                                        <Input
                                            id="username"
                                            name="username"
                                            type="email"
                                            placeholder="Enter your email"
                                            value={formData.username}
                                            onChange={(e) => {
                                                setFormData({ ...formData, username: e.target.value })
                                                clearErrors()
                                            }}
                                            className={errors.username ? "border-red-300" : ""}
                                            required
                                        />
                                    </div>
                                    {!resetMode && (
                                        <div className="space-y-2">
                                            <Label htmlFor="password">Password</Label>
                                            <Input
                                                id="password"
                                                name="password"
                                                type="password"
                                                placeholder="Enter your password"
                                                value={formData.password}
                                                onChange={(e) => {
                                                    setFormData({ ...formData, password: e.target.value })
                                                    clearErrors()
                                                }}
                                                className={errors.password ? "border-red-300" : ""}
                                                required
                                            />
                                        </div>
                                    )}
                                    <Button type="submit" className="w-full" disabled={loading}>
                                        {loading ? "Processing..." : resetMode ? "Send Reset Email" : "Sign In"}
                                    </Button>
                                </form>
                            )}
                        </>
                    )}
                </CardContent>

                {!showResetForm && (
                    <CardFooter className="flex justify-center">
                        <Button
                            variant="link"
                            className="text-sm"
                            onClick={() => {
                                setResetMode(!resetMode)
                                setFormData({ ...formData, password: "" })
                                clearErrors()
                            }}
                        >
                            {resetMode ? "Back to login" : "Forgot your password?"}
                        </Button>
                    </CardFooter>
                )}
            </Card>
        </div>
    )
}
