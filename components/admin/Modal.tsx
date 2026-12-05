"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}

export default function Modal({
  title,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: ModalProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="nx-admin-modal-overlay fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-ink/55 p-4 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-labelledby="admin-modal-title"
        aria-modal="true"
        className={`nx-admin-modal-dialog relative my-auto w-full min-h-0 overflow-y-auto overscroll-contain rounded-3xl border border-white/70 bg-white shadow-[0_36px_110px_-34px_rgba(17,17,17,0.55)] ${maxWidth}`}
        role="dialog"
      >
        <button
          aria-label="Tutup modal"
          className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
          onClick={onClose}
          type="button"
        >
          <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24">
            <path
              d="m18 6-12 12M6 6l12 12"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>
        <div className="p-5 pt-7 sm:p-8 sm:pt-9">
          <h2
            className="pr-12 text-2xl leading-tight font-semibold tracking-tight text-ink font-[family-name:var(--font-fraunces)] sm:text-3xl"
            id="admin-modal-title"
          >
            {title}
          </h2>
          {children}
        </div>
      </section>
    </div>,
    document.body,
  );
}
