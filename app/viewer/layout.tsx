"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import { clearAuth, getRoleId } from "@/lib/auth";
import type { User } from "@/types";

const curriculumNavigation = [
  { label: "Dashboard Akademik", href: "/viewer", icon: "dashboard" },
  { label: "Data Guru", href: "/viewer/teachers", icon: "teachers" },
  { label: "Data Siswa", href: "/viewer/students", icon: "students" },
  { label: "Kelas & Jurusan", href: "/viewer#classes", icon: "classes" },
  { label: "Monitoring Pembelajaran", href: "/viewer/activities", icon: "activities" },
  { label: "Monitoring Nilai", href: "/viewer/grades", icon: "grades" },
] as const;

const principalNavigation = [
  { label: "Dashboard Sekolah", href: "/viewer", icon: "dashboard" },
  { label: "Data Guru", href: "/viewer/teachers", icon: "teachers" },
  { label: "Data Siswa", href: "/viewer/students", icon: "students" },
  { label: "Kelas & Jurusan", href: "/viewer#classes", icon: "classes" },
  { label: "Performa Akademik", href: "/viewer/grades", icon: "grades" },
  { label: "Aktivitas Pembelajaran", href: "/viewer/activities", icon: "activities" },
] as const;

type ViewerRole = 4 | 5;
type IconName =
  | (typeof curriculumNavigation)[number]["icon"]
  | (typeof principalNavigation)[number]["icon"];

function NavigationIcon({ name }: { name: IconName }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };

  switch (name) {
    case "dashboard":
      return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
    case "grades":
      return <svg {...common}><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" /></svg>;
    case "teachers":
      return <svg {...common}><circle cx="10" cy="8" r="3" /><path d="M4 20a6 6 0 0 1 12 0M17 8h4M19 6v4" /></svg>;
    case "students":
      return <svg {...common}><path d="m2.5 9 9.5-5 9.5 5-9.5 5zM6 11v5c3.5 3 8.5 3 12 0v-5M21.5 9v6" /></svg>;
    case "classes":
      return <svg {...common}><path d="M4 5.5h16v14H4zM8 5.5V3.8h8v1.7M8 10h8M8 14h5" /></svg>;
    case "activities":
      return <svg {...common}><path d="M4 19V5M4 19h17M8 15l3-4 3 2 5-7" /><path d="M16 6h3v3" /></svg>;
  }
}

function MenuIcon({ close }: { close: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d={close ? "m6 6 12 12M18 6 6 18" : "M4 7h16M4 12h16M4 17h16"} />
    </svg>
  );
}

export default function ViewerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [roleId, setRoleId] = useState<ViewerRole | null>(null);
  const [userName, setUserName] = useState("");
  const [profileError, setProfileError] = useState("");
  const [mobileMenuForPath, setMobileMenuForPath] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("");
  const mobileMenuOpen = mobileMenuForPath === pathname;
  const navigation = roleId === 5 ? principalNavigation : curriculumNavigation;

  useEffect(() => {
    let active = true;

    async function initializeViewer() {
      await Promise.resolve();
      if (!active) return;

      const storedRoleId = getRoleId();
      if (storedRoleId !== 4 && storedRoleId !== 5) {
        router.replace("/");
        return;
      }

      setRoleId(storedRoleId);
      setAuthorized(true);
      try {
        const response = await apiFetch<{ data: User }>("/api/me");
        if (active) setUserName(response.data.Name);
      } catch (error) {
        if (active) {
          setProfileError(error instanceof Error ? error.message : "Profil gagal dimuat.");
        }
      }
    }

    void initializeViewer();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    function updateActiveSection() {
      setActiveSection(window.location.hash.slice(1));
    }

    updateActiveSection();
    window.addEventListener("hashchange", updateActiveSection);
    return () => window.removeEventListener("hashchange", updateActiveSection);
  }, []);

  function handleLogout() {
    clearAuth();
    router.push("/");
  }

  const roleLabel = roleId === 5 ? "Kepala Sekolah" : "Kurikulum";
  if (!authorized) return null;

  return (
    <div className="workspace-shell min-h-screen bg-surface text-ink">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Tutup menu"
          className="fixed inset-0 z-30 bg-ink/40 lg:hidden"
          onClick={() => setMobileMenuForPath(null)}
        />
      )}
      <aside
        id="viewer-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-white/10 bg-gradient-to-b from-brand-dark via-brand to-brand-dark px-5 py-6 text-white shadow-2xl transition-transform duration-200 motion-reduce:transition-none ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        <Link href="/viewer" className="mb-9 flex items-center gap-3 rounded-xl px-2 py-1" aria-label="NexaEdu">
          <span className="flex size-11 items-center justify-center rounded-xl border border-white/20 bg-white/15 text-sm font-bold font-[family-name:var(--font-fraunces)] shadow-sm">NE</span>
          <span>
            <span className="block text-lg font-semibold leading-tight">NexaEdu</span>
            <span className="mt-1 block text-xs text-white/70">LMS Sekolah</span>
          </span>
        </Link>
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/55">Menu utama</p>
        <nav aria-label="Navigasi Kurikulum dan Kepsek" className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {navigation.map((item) => {
            const [itemPath, itemHash] = item.href.split("#");
            const active = itemHash
              ? pathname === itemPath && activeSection === itemHash
              : item.href === "/viewer"
                ? pathname === item.href && activeSection === ""
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setMobileMenuForPath(null);
                  setActiveSection(itemHash ?? "");
                }}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors motion-reduce:transition-none ${active ? "bg-white font-semibold text-brand-dark shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
              >
                <span className="size-[18px] shrink-0"><NavigationIcon name={item.icon} /></span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-white/15 pt-5">
          <p className="truncate px-3 text-sm font-medium">{userName || roleLabel}</p>
          <p className="mt-1 px-3 text-xs text-white/65">{roleLabel}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-4 flex min-h-11 w-full items-center gap-3 rounded-xl border border-white/10 bg-brand-dark px-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-dark/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          >
            <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      <div className="min-h-screen transition-[padding] duration-200 motion-reduce:transition-none lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-line/80 bg-white/85 px-5 backdrop-blur-md sm:px-8">
          <button
            type="button"
            aria-controls="viewer-sidebar"
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            className="flex size-10 items-center justify-center rounded-xl border border-line/80 bg-white text-muted shadow-sm transition-colors hover:border-brand/30 hover:bg-brand/5 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none lg:hidden"
            onClick={() => setMobileMenuForPath((currentPath) => currentPath === pathname ? null : pathname)}
          >
            <span className="size-5"><MenuIcon close={mobileMenuOpen} /></span>
          </button>
          <div className="ml-auto flex items-center gap-3 sm:gap-5">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-brand/10 text-xs font-bold text-brand">
              {userName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || roleLabel.slice(0, 1)}
            </span>
            <div className="text-right">
              <p className="max-w-40 truncate text-sm font-semibold">{userName || roleLabel}</p>
              <p className="text-xs text-muted">{roleLabel}</p>
            </div>
          </div>
        </header>
        <main className="workspace-main min-h-[calc(100vh-72px)] bg-surface/50 px-4 py-6 sm:px-7 sm:py-8 xl:px-10">
          {profileError && <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{profileError}</p>}
          {children}
        </main>
      </div>
    </div>
  );
}
