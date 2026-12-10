import { redirect } from "next/navigation";

export default function AdminStudentsRedirect() {
  redirect("/admin/classes?tab=students");
}
