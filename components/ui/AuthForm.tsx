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

    // Clear errors when user starts typing
    const clearErrors = () => {
        setErrors({ username: "", password: "", general: "" })
    }

    const handleLogin = async (e: React.FormEvent) => {
        console.log('handleLogin called')
        e.preventDefault() // Prevent form submission
        setLoading(true)
        clearErrors()

        try {
            const form = new FormData()
            form.append("username", formData.username)
            form.append("password", formData.password)

            const response = await api.post("/api/v1/auth/login", form, {
                headers: { "Content-Type": "multipart/form-data" },
            })

            if (response.status === 200 && response.data?.access_token) {
                setEmail(formData.username)
                localStorage.setItem("token", response.data.access_token)
                router.push("/")
                toast({
                    title: "Login Successful",
                    description: "You have been logged in successfully.",
                })
            } else {
                throw new Error("No access token received")
            }
        } catch (error: any) {
            console.error("Login error:", error) // Debug log

            let errorMessage = "Authentication failed. Please check your credentials."

            // Handle different error scenarios
            if (error?.response?.status === 401) {
                errorMessage = "Invalid username or password"
            } else if (error?.response?.status === 400) {
                // Handle specific 400 errors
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

            // Set general error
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

            if (response.status === 200 && response.data?.access_token) {
                localStorage.setItem("token", response.data.access_token)
                setEmail(formData.username) // Set email in store
                setResetSuccess(true) // Show success state

                // Show success notification
                toast({
                    title: "✅ Password Reset Successful!",
                    description: "Your password has been updated and you're now logged in.",
                    duration: 5000, // Show for 5 seconds
                })

                // Redirect after showing success message
                setTimeout(() => {
                    router.push("/")
                }, 2000) // 2 second delay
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
                        {showResetForm
                            ? "Set New Password"
                            : resetMode
                                ? "Reset Password"
                                : "Login"}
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
                    {/* Show success message */}
                    {resetSuccess && (
                        <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
                            <div className="flex items-center">
                                <div className="text-green-600 mr-2">✅</div>
                                <div>
                                    <p className="text-sm font-medium text-green-800">Password Reset Successful!</p>
                                    <p className="text-sm text-green-600">Redirecting to dashboard...</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Show error message */}
                    {errors.general && !resetSuccess && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
                            <p className="text-sm text-red-600">{errors.general}</p>
                        </div>
                    )}

                    {showResetForm ? (
                        <form onSubmit={(e) => {
                            e.preventDefault();
                            void handlePasswordReset(e);
                        }} className="space-y-4">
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
                            <Button type="submit" className="w-full" disabled={loading || resetSuccess}>
                                {resetSuccess
                                    ? "✅ Success! Redirecting..."
                                    : loading
                                        ? "Processing..."
                                        : "Reset Password"}
                            </Button>
                        </form>
                    ) : (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (resetMode) {
                                    void handlePasswordResetRequest(e);
                                } else {
                                    void handleLogin(e);
                                }
                            }}
                            className="space-y-4"
                        >
                            <div className="space-y-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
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
                                {errors.username && (
                                    <p className="text-sm text-red-600">{errors.username}</p>
                                )}
                            </div>

                            {!resetMode && (
                                <div className="space-y-2">
                                    <Label htmlFor="password">Password</Label>
                                    <Input
                                        id="password"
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
                                    {errors.password && (
                                        <p className="text-sm text-red-600">{errors.password}</p>
                                    )}
                                </div>
                            )}

                            <Button type="submit" className="w-full" disabled={loading}>
                                {loading
                                    ? "Processing..."
                                    : resetMode
                                        ? "Send Reset Email"
                                        : "Sign In"}
                            </Button>
                        </form>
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
                            {resetMode
                                ? "Back to login"
                                : "Forgot your password?"}
                        </Button>
                    </CardFooter>
                )}
            </Card>
        </div>
    )
}