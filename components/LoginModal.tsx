"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { roleIdToPath, saveAuth } from "@/lib/auth";

type LoginRole = "admin" | "guru" | "siswa" | "kurikulum" | "kepsek";
type Step = "select" | "login";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRole?: LoginRole;
}

interface LoginResponse {
  message: string;
  token: string;
  role_id: number;
}

const roles: {
  id: LoginRole;
  name: string;
  description: string;
  initials: string;
}[] = [
  {
    id: "admin",
    name: "Admin",
    description: "Kelola akun, kelas, jurusan, mata pelajaran, dan data sekolah.",
    initials: "A",
  },
  {
    id: "guru",
    name: "Guru",
    description: "Kelola kuis, materi, tugas, dan penilaian siswa.",
    initials: "G",
  },
  {
    id: "siswa",
    name: "Siswa",
    description: "Ikuti kuis, kumpulkan tugas, dan pantau nilai belajar.",
    initials: "S",
  },
  {
    id: "kurikulum",
    name: "Kurikulum",
    description: "Pantau nilai, tugas, kuis, guru, dan siswa.",
    initials: "K",
  },
  {
    id: "kepsek",
    name: "Kepala Sekolah",
    description: "Tinjau data akademik dan aktivitas sekolah.",
    initials: "KS",
  },
];

function RoleIcon({ role }: { role: LoginRole }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
    "aria-hidden": true as const,
  };

  switch (role) {
    case "admin":
      return <svg {...common}><circle cx="9" cy="8" r="3" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 11l1.5 1.5L21 9" /></svg>;
    case "guru":
      return <svg {...common}><path d="M3 5.5h18v13H3zM7 9h6M7 13h3M16 18.5V21M8 21h8" /><path d="m15 12 1.5 1.5L20 10" /></svg>;
    case "siswa":
      return <svg {...common}><path d="m2.5 9 9.5-5 9.5 5-9.5 5zM6 11v5c3.5 3 8.5 3 12 0v-5M21.5 9v6" /></svg>;
    case "kurikulum":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22zM4 5.5v13A2.5 2.5 0 0 1 6.5 16H20M8 7h8M8 10.5h8" /></svg>;
    case "kepsek":
      return <svg {...common}><path d="M3 21h18M5 21V7l7-4 7 4v14M9 10v2M15 10v2M9 15v2M15 15v2M11 21v-4h2v4" /></svg>;
  }
}

export type { LoginRole };

export default function LoginModal({
  isOpen,
  onClose,
  initialRole,
}: LoginModalProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<Step>(initialRole ? "login" : "select");
  const [selectedRole, setSelectedRole] = useState<LoginRole | null>(
    initialRole ?? null,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDestination, setPendingDestination] = useState<string | null>(null);
  const [previousProps, setPreviousProps] = useState({ isOpen, initialRole });

  if (
    previousProps.isOpen !== isOpen ||
    previousProps.initialRole !== initialRole
  ) {
    setPreviousProps({ isOpen, initialRole });

    if (isOpen) {
      setStep(initialRole ? "login" : "select");
      setSelectedRole(initialRole ?? null);
      setEmail("");
      setPassword("");
      setIsPasswordVisible(false);
      setError("");
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    if (!isOpen || !pendingDestination) {
      return;
    }

    if (pathname === pendingDestination) {
      onClose();
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setPendingDestination(null);
      setIsSubmitting(false);
      setError("Login berhasil, tetapi dashboard belum terbuka. Muat ulang halaman untuk melanjutkan.");
    }, 15000);

    return () => window.clearTimeout(timeoutId);
  }, [isOpen, onClose, pathname, pendingDestination]);

  if (!isOpen) {
    return null;
  }

  const activeRole = roles.find((role) => role.id === selectedRole);

  function chooseRole(role: LoginRole) {
    setSelectedRole(role);
    setStep("login");
    setError("");
  }

  function returnToRoleSelection() {
    setStep("select");
    setSelectedRole(null);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    let navigationStarted = false;

    try {
      const response = await apiFetch<LoginResponse>("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.token || !Number.isInteger(response.role_id)) {
        throw new Error("Respons login tidak valid. Silakan coba lagi.");
      }

      const destination = roleIdToPath(response.role_id);
      saveAuth(response.token, response.role_id);
      setPendingDestination(destination);
      navigationStarted = true;
      router.push(destination);
    } catch (submitError) {
      setPendingDestination(null);
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Login gagal. Periksa email dan password Anda.",
      );
    } finally {
      if (!navigationStarted) {
        setIsSubmitting(false);
      }
    }
  }

  return (
    <div
      className="nx-auth-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/55 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="login-modal-title"
        aria-modal="true"
        className={`nx-auth-card relative my-auto max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-2xl border border-white/60 bg-white shadow-[0_32px_100px_-32px_rgba(17,17,17,0.5)] sm:max-h-[calc(100dvh-2.5rem)] ${
          step === "login" ? "max-w-[850px]" : "max-w-[570px]"
        }`}
        role="dialog"
      >
        <button
          aria-label="Tutup modal"
          className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
          onClick={onClose}
          type="button"
        >
          <svg
            aria-hidden="true"
            fill="none"
            height="20"
            viewBox="0 0 24 24"
            width="20"
          >
            <path
              d="m18 6-12 12M6 6l12 12"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>

        {step === "select" ? (
          <div className="nx-role-selection p-5 pt-7 sm:p-9 sm:pt-10">
            <span className="mb-3 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
              <span className="size-2 rounded-full bg-brand" />
              Portal akademik sekolah
            </span>
            <h2
              className="font-[family-name:var(--font-fraunces)] text-[32px] leading-tight text-ink sm:text-[38px]"
              id="login-modal-title"
            >
              Masuk ke NexaEdu
            </h2>
            <p className="mt-2 max-w-[390px] text-sm leading-6 text-muted">
              Pilih peran Anda untuk melanjutkan ke ruang kerja.
            </p>

            <div className="nx-role-grid mt-7 grid gap-2 sm:grid-cols-2">
              {roles.map((role) => (
                <button
                  className="nx-role-option group flex min-h-[94px] items-center gap-3 rounded-2xl border border-line bg-white p-3.5 text-left shadow-sm transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
                  key={role.id}
                  onClick={() => chooseRole(role.id)}
                  type="button"
                >
                  <span className="nx-role-icon relative grid size-12 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                    <RoleIcon role={role.id} />
                    <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full border-2 border-white bg-brand text-[9px] font-bold leading-none text-white">
                      {role.initials}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">
                      {role.name}
                    </span>
                    <span className="mt-1 block text-xs leading-[1.45] text-muted">
                      {role.description}
                    </span>
                  </span>
                  <svg
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="m9 18 6-6-6-6"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                </button>
              ))}
            </div>
            <div className="mt-6 flex items-center gap-3 border-t border-line pt-5 text-xs text-muted">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-brand">
                <svg
                  aria-hidden="true"
                  className="size-4"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M12 3 5 6v5c0 4.5 2.9 8.1 7 10 4.1-1.9 7-5.5 7-10V6l-7-3Z"
                    stroke="currentColor"
                    strokeLinejoin="round"
                    strokeWidth="1.6"
                  />
                  <path
                    d="m9 12 2 2 4-4"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.6"
                  />
                </svg>
              </span>
              Akses masuk tersedia untuk warga sekolah terdaftar.
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-[0.9fr_1.1fr]">
            <aside className="relative hidden min-h-[510px] overflow-hidden bg-gradient-to-br from-brand-dark via-brand to-brand-dark p-9 text-white md:flex md:flex-col md:justify-between">
              <div
                aria-hidden="true"
                className="absolute -bottom-24 -left-20 size-72 rounded-full border border-white/15"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-12 -left-8 size-48 rounded-full border border-white/15"
              />
              <div className="relative">
                <span className="inline-grid size-11 place-items-center rounded-xl border border-white/25 bg-white/10 font-[family-name:var(--font-fraunces)] text-2xl font-semibold">
                  NE
                </span>
                <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">
                  NexaEdu / Ruang belajar digital
                </p>
                <h2 className="mt-4 font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08]">
                  Satu ruang,
                  <br />
                  banyak langkah
                  <br />
                  <span className="italic text-white/70">ke depan.</span>
                </h2>
              </div>
              <div className="relative border-t border-white/20 pt-5">
                <span className="text-xs text-white/70">Masuk sebagai</span>
                <p className="mt-1 text-lg font-semibold">
                  {activeRole?.name ?? "Warga sekolah"}
                </p>
              </div>
            </aside>

            <div className="p-5 pt-7 sm:p-9 md:px-10 md:py-12">
              <span className="mb-3 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
                <span className="size-2 rounded-full bg-brand" />
                Portal akademik sekolah
              </span>
              <h2
                className="font-[family-name:var(--font-fraunces)] text-[32px] leading-tight text-ink sm:text-[38px]"
                id="login-modal-title"
              >
                Masuk
                {activeRole ? ` — ${activeRole.name}` : ""}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Gunakan akun sekolah Anda untuk melanjutkan.
              </p>

              {activeRole && (
                <div className="mt-6 flex items-center gap-3 rounded-xl border border-brand/15 bg-surface p-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-white">
                    {activeRole.initials}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      {activeRole.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {activeRole.description}
                    </span>
                  </span>
                </div>
              )}

              <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
                <label className="block text-sm font-medium text-ink">
                  Email
                  <input
                    autoComplete="email"
                    className="mt-2 block h-12 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink shadow-sm outline-none transition-colors placeholder:text-muted/70 hover:border-brand/35 focus:border-brand focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                    name="email"
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nama@sekolah.sch.id"
                    required
                    type="email"
                    value={email}
                  />
                </label>
                <label className="block text-sm font-medium text-ink">
                  Password
                  <span className="relative mt-2 block">
                    <input
                      autoComplete="current-password"
                      className="block h-12 w-full rounded-xl border border-line bg-white px-3.5 pr-11 text-sm text-ink shadow-sm outline-none transition-colors placeholder:text-muted/70 hover:border-brand/35 focus:border-brand focus:ring-4 focus:ring-brand/10 motion-reduce:transition-none"
                      name="password"
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Masukkan password"
                      required
                      type={isPasswordVisible ? "text" : "password"}
                      value={password}
                    />
                    <button
                      aria-label={
                        isPasswordVisible
                          ? "Sembunyikan password"
                          : "Tampilkan password"
                      }
                      className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand"
                      onClick={() =>
                        setIsPasswordVisible((visible) => !visible)
                      }
                      type="button"
                    >
                      <svg
                        aria-hidden="true"
                        className="size-5"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        {isPasswordVisible ? (
                          <>
                            <path
                              d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="1.7"
                            />
                            <circle
                              cx="12"
                              cy="12"
                              r="2.5"
                              stroke="currentColor"
                              strokeWidth="1.7"
                            />
                          </>
                        ) : (
                          <>
                            <path
                              d="m3 3 18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.5M6.2 6.7C3.8 8.2 2.5 12 2.5 12s3.4 6 9.5 6c1.1 0 2.1-.2 3-.5"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="1.7"
                            />
                          </>
                        )}
                      </svg>
                    </button>
                  </span>
                </label>

                {error && (
                  <p
                    aria-live="polite"
                    className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium text-muted transition hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    disabled={isSubmitting}
                    onClick={returnToRoleSelection}
                    type="button"
                  >
                    <span aria-hidden="true">←</span>
                    Ganti Peran
                  </button>
                  <button
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(152,107,149,0.85)] transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
                    disabled={isSubmitting}
                    type="submit"
                  >
                    {isSubmitting ? "Memproses..." : "Masuk"}
                    {!isSubmitting && <span aria-hidden="true">→</span>}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
