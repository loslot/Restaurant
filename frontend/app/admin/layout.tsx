import type { Metadata } from "next";
import Providers from "@/components/admin/Providers";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin bg-paper font-body text-ink [--focus:var(--color-gold)]">
      <Providers>{children}</Providers>
    </div>
  );
}
