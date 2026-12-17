"use client";

import { Suspense } from "react";
import DishEditor from "@/components/admin/DishEditor";

export default function NewDish() {
  return (
    <Suspense>
      <DishEditor />
    </Suspense>
  );
}
