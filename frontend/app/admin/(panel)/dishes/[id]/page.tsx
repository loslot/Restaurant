"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Suspense, use } from "react";
import DishEditor from "@/components/admin/DishEditor";
import { Skeleton } from "@/components/admin/ui";
import { api } from "@/lib/admin-api";
import type { Dish } from "@/lib/types";

export default function EditDish({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id);
  const q = useQuery({ queryKey: ["dish", id], queryFn: () => api<Dish>(`/api/admin/dishes/${id}`), enabled: Number.isInteger(id) });
  if (q.isError)
    return (
      <p className="text-ink/70">
        That dish doesn&apos;t exist.{" "}
        <Link href="/admin/dishes" className="underline">
          Back to dishes
        </Link>
      </p>
    );
  if (!q.data) return <Skeleton className="h-96" />;
  return (
    <Suspense>
      {/* key: remount the form when another dish loads */}
      <DishEditor key={q.data.id} dish={q.data} />
    </Suspense>
  );
}
