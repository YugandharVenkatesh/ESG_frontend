"use client"
import Header from "../../components/ui/header";
import AuthForm from "../../components/ui/AuthForm";

export default function LoginPage() {
    return (
        <main className="min-h-screen bg-gray-100">
            <Header />
            <AuthForm isLogin />
        </main>
    );
}
