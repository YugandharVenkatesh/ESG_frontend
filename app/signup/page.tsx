"use client"
import Header from "../../components/ui/Header";
import AuthForm from "../../components/ui/AuthForm";

export default function SignupPage() {
    return (
        <main className="min-h-screen bg-gray-100">
            <Header />
            <AuthForm isLogin={false} />
        </main>
    );
}
