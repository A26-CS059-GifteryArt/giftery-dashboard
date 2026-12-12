import { ProtectedDashboard } from "@/components/session";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedDashboard>{children}</ProtectedDashboard>;
}
