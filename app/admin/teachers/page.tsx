import { redirect } from "next/navigation";

export default function AdminTeachersPage() {
  redirect("/admin/teaching?tab=teachers");
}