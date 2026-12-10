"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import type { Class } from "@/types";

export interface StudentFormValues {
  name: string;
  email: string;
  password: string;
  nisnNip: string;
  nis: string;
  tempatLahir: string;
  tanggalLahir: string;
  jenisKelamin: string;
  classId: string;
}

interface StudentFormErrors {
  name?: string;
  email?: string;
  password?: string;
}

interface StudentFormFieldsProps {
  values: StudentFormValues;
  classes: Class[];
  errors: StudentFormErrors;
  isEditing: boolean;
  idPrefix: string;
  onChange: (field: keyof StudentFormValues, value: string) => void;
  classError?: string;
  showClassField?: boolean;
  canManageCredentials?: boolean;
  roleField?: ReactNode;
}

const inputClassName = "h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/15";

export default function StudentFormFields({
  values,
  classes,
  errors,
  isEditing,
  idPrefix,
  onChange,
  classError,
  showClassField = true,
  canManageCredentials = true,
  roleField,
}: StudentFormFieldsProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  function fieldId(name: string) {
    return `${idPrefix}-${name}`;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("name")}>Nama Lengkap</label>
          <input autoComplete="name" className={inputClassName} id={fieldId("name")} onChange={(event) => onChange("name", event.target.value)} required value={values.name} />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("email")}>Email</label>
          <input autoComplete="email" className={inputClassName} id={fieldId("email")} onChange={(event) => onChange("email", event.target.value)} readOnly={!canManageCredentials} required type="email" value={values.email} />
          {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
        </div>
        {roleField}
        {canManageCredentials && <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("password")}>Password</label>
          <div className="relative">
            <input
              autoComplete="new-password"
              className={`${inputClassName} pr-11`}
              id={fieldId("password")}
              onChange={(event) => onChange("password", event.target.value)}
              placeholder={isEditing ? "Kosongkan jika tidak diubah" : "Masukkan password"}
              required={!isEditing}
              type={isPasswordVisible ? "text" : "password"}
              value={values.password}
            />
            <button
              aria-label={isPasswordVisible ? "Sembunyikan password" : "Tampilkan password"}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-brand"
              onClick={() => setIsPasswordVisible((visible) => !visible)}
              type="button"
            >
              <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24">
                {isPasswordVisible ? (
                  <>
                    <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                  </>
                ) : (
                  <path d="m3 3 18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6.1 0 9.5 6 9.5 6a16 16 0 0 1-3.1 3.5M6.2 6.7C3.8 8.2 2.5 12 2.5 12s3.4 6 9.5 6c1.1 0 2.1-.2 3-.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
                )}
              </svg>
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
        </div>}
      </div>

      <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("nisn")}>NISN</label>
          <input className={inputClassName} id={fieldId("nisn")} onChange={(event) => onChange("nisnNip", event.target.value)} value={values.nisnNip} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("nis")}>NIS</label>
          <input className={inputClassName} id={fieldId("nis")} onChange={(event) => onChange("nis", event.target.value)} value={values.nis} />
        </div>
        {showClassField && (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("class")}>Kelas</label>
            <select className={inputClassName} id={fieldId("class")} onChange={(event) => onChange("classId", event.target.value)} value={values.classId}>
              <option value="">Belum ada kelas</option>
              {classes.map((schoolClass) => <option key={schoolClass.ID} value={schoolClass.ID}>{schoolClass.ClassName}</option>)}
            </select>
            {classError && <p className="mt-1 text-xs text-red-600">{classError}</p>}
          </div>
        )}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("birthplace")}>Tempat Lahir</label>
          <input className={inputClassName} id={fieldId("birthplace")} onChange={(event) => onChange("tempatLahir", event.target.value)} value={values.tempatLahir} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("birthdate")}>Tanggal Lahir</label>
          <input className={inputClassName} id={fieldId("birthdate")} onChange={(event) => onChange("tanggalLahir", event.target.value)} type="date" value={values.tanggalLahir} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={fieldId("gender")}>Jenis Kelamin</label>
          <select className={inputClassName} id={fieldId("gender")} onChange={(event) => onChange("jenisKelamin", event.target.value)} value={values.jenisKelamin}>
            <option value="">Pilih jenis kelamin</option>
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>
        </div>
      </div>
    </div>
  );
}
