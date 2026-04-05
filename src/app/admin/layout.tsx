import { redirect } from "next/navigation";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Old admin route — redirect to new superadmin
  redirect("/superadmin");
}
