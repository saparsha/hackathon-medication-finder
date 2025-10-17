import "./globals.css";
import type { Metadata } from "next";
import { ReactNode } from "react";

export const metadata: Metadata = {
  title: "MediFly Compare",
  description:
    "Compare U.S. cash medication prices with global travel corridors and total cost analysis.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="bg-brand-dark text-white text-sm py-2 px-4">
          Informational only. Requires valid prescription. Personal import limits may apply. No
          guidance on controlled substances.
        </div>
        {children}
      </body>
    </html>
  );
}
