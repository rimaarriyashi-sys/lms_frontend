import type { Metadata } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NexaEdu — LMS Sekolah",
  description: "NexaEdu adalah platform pembelajaran digital untuk menghubungkan siswa, guru, kurikulum, dan manajemen sekolah.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
      <html
        lang="id"
        data-scroll-behavior="smooth"
        className={`${fraunces.variable} ${publicSans.variable} h-full antialiased`}
      >
      <body className="min-h-full flex flex-col font-[family-name:var(--font-public-sans)]">
        {children}
      </body>
    </html>
  );
}
