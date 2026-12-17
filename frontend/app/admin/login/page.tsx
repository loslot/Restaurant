"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Field, Input, Spinner } from "@/components/admin/ui";
import { errorMessage, login } from "@/lib/admin-api";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
type Values = z.infer<typeof schema>;

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (v: Values) => {
    setError("");
    try {
      await login(v.email, v.password);
      const next = params.get("next");
      router.replace(next?.startsWith("/admin") ? next : "/admin");
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <Field label="Email" htmlFor="email" error={formState.errors.email?.message}>
        <Input id="email" type="email" autoComplete="username" autoFocus {...register("email")} aria-invalid={!!formState.errors.email} />
      </Field>
      <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
        <Input id="password" type="password" autoComplete="current-password" {...register("password")} aria-invalid={!!formState.errors.password} />
      </Field>
      {error && (
        <p role="alert" className="rounded-xl bg-[#B3261E]/10 px-3 py-2 text-sm text-[#8f1f18]">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={formState.isSubmitting}>
        {formState.isSubmitting && <Spinner />} Log in
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-svh place-items-center bg-paper px-5">
      <div className="w-full max-w-sm rounded-3xl border border-ink/10 bg-white p-8 shadow-[0_30px_80px_-40px_rgba(26,20,15,0.3)]">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink/50">Restaurant admin</p>
        <h1 className="mt-2 font-serif text-4xl">Welcome back</h1>
        <div className="mt-8">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
