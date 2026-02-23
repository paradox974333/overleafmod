import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "DocuAgent.ai - Agentic AI Word Editor",
    description: "Production-grade agentic AI application for autonomous Word document editing",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body className="antialiased">
                {children}
            </body>
        </html>
    );
}
