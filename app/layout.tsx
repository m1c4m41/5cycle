import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Tour } from "@/components/Tour";
import { VerifyBanner } from "@/components/VerifyBanner";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { BackMarker } from "@/components/BackMarker";
import { ScrollKeeper } from "@/components/ScrollKeeper";
import { currentUser } from "@/lib/session";
import { inAdvisingMode } from "@/lib/advising-mode";

// Course codes, times and other "course" text use Inter (see --font-mono in globals.css).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "5Cycle — 5C Academic Planner",
    template: "%s · 5Cycle",
  },
  description:
    "Browse the Claremont Colleges course catalog, plan your term on a weekly timetable, track major, minor and GE checklists, get cross-registration perm links, and rate professors.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  // The student's saved choice (cookie, mirrored in localStorage). With none, the script below
  // follows the device: dark if the device is set to dark, light otherwise.
  const saved = (await cookies()).get("5c-theme")?.value;
  const theme = saved === "dark" || saved === "light" ? saved : undefined;
  return (
    <html lang="en" className={inter.variable} data-theme={theme} data-school={user?.school ? user.school.toLowerCase() : undefined} suppressHydrationWarning>
      <head>
        {/* Before first paint: saved choice (localStorage / cookie), else the device's light / dark setting. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('5c-theme');if(t!=='light'&&t!=='dark'){var m=document.cookie.match(/(?:^|;\\s*)5c-theme=(light|dark)/);t=m?m[1]:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}document.documentElement.dataset.theme=t}catch(e){}try{if(sessionStorage.getItem('5c-verify-dismissed')==='1')document.documentElement.dataset.verifyDismissed='1'}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen">
        <BackMarker />
        <Suspense fallback={null}>
          <ScrollKeeper />
        </Suspense>
        <Nav />
        {!(await inAdvisingMode(user)) && <Tour signedIn={!!user} hasTrack={!!user?.track_id} />}
        <VerifyBanner />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
        <footer className="mt-12 border-t border-ink-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>
              <strong className="text-ink-700">5Cycle</strong> — student planner for the Claremont
              Colleges. Course data auto-updates as the registrar publishes new terms.
            </p>
            <p>Requirement checklists are <em>advising aids</em> — always confirm with your registrar.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
