import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KDH PROJECT — Integrated Tender & Project Management",
  description:
    "Centralized internal tender, EMD, Security Deposit, Work Order, 3A, Execution, Billing, and Closure management system for KDH PROJECT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
