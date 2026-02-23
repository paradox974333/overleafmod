import type { Config } from "tailwindcss";

const config: Config = {
    content: [
        "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
        "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    ],
    theme: {
        extend: {
            colors: {
                // Dark mode palette matching screenshots exactly
                background: {
                    primary: "#0a0a0a",
                    secondary: "#141414",
                    tertiary: "#1e1e1e",
                    code: "#1e1e1e",
                },
                panel: {
                    dark: "#1a1a1a",
                    darker: "#0f0f0f",
                    border: "#2a2a2a",
                    hover: "#252525",
                },
                purple: {
                    primary: "#8b5cf6",
                    secondary: "#a78bfa",
                    dark: "#7c3aed",
                    light: "#c4b5fd",
                    badge: "#7c3aed",
                },
                green: {
                    primary: "#10b981",
                    secondary: "#34d399",
                    dark: "#059669",
                },
                text: {
                    primary: "#ffffff",
                    secondary: "#9ca3af",
                    tertiary: "#6b7280",
                    muted: "#4b5563",
                    code: "#d4d4d4",
                },
                status: {
                    active: "#10b981",
                    thinking: "#8b5cf6",
                    warning: "#f59e0b",
                    error: "#ef4444",
                    success: "#10b981",
                },
                code: {
                    bg: "#1e1e1e",
                    lineNumber: "#858585",
                    comment: "#6a9955",
                    keyword: "#569cd6",
                    string: "#ce9178",
                    function: "#dcdcaa",
                    tag: "#4ec9b0",
                },
            },
            fontFamily: {
                sans: ["Inter", "system-ui", "sans-serif"],
            },
            fontSize: {
                "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
                xs: ["0.75rem", { lineHeight: "1rem" }],
                sm: ["0.875rem", { lineHeight: "1.25rem" }],
                base: ["1rem", { lineHeight: "1.5rem" }],
                lg: ["1.125rem", { lineHeight: "1.75rem" }],
                xl: ["1.25rem", { lineHeight: "1.75rem" }],
                "2xl": ["1.5rem", { lineHeight: "2rem" }],
            },
            borderRadius: {
                "4xl": "2rem",
            },
            boxShadow: {
                "purple-glow": "0 0 20px rgba(139, 92, 246, 0.3)",
                "panel": "0 4px 6px rgba(0, 0, 0, 0.3)",
            },
        },
    },
    plugins: [],
};

export default config;
