"use client"
import { useEffect, useState } from "react";

export default function Header() {
    const [text, setText] = useState("");
    const fullText = "Sustainability Mapping AI Platform";

    useEffect(() => {
        let i = 0;
        const interval = setInterval(() => {
            setText(fullText.slice(0, i + 1));
            i++;
            if (i === fullText.length) clearInterval(interval);
        }, 150);
        return () => clearInterval(interval);
    }, []);

    return (
        <h1 className="text-3xl font-bold text-center text-black py-6">{text}</h1>
    );
}
