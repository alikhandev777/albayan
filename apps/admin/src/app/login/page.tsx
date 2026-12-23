"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@albayan/api-client";
import { Alert, Button, FormField, Input } from "@albayan/ui";
import { login, useSession } from "@/lib/session";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address."), password: z.string().min(1, "Enter your password.") });
type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const router = useRouter();
  const status = useSession((s) => s.status);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  useEffect(() => { if (status === "authed") router.replace("/dashboard"); }, [status, router]);

  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      await login(v.email, v.password);
      router.replace("/dashboard");
    } catch (e) {
      if (e instanceof ApiError && e.code === "AUTH_ACCOUNT_LOCKED") setError("Too many failed attempts. Try again in 15 minutes.");
      else if (e instanceof ApiError && e.code === "RATE_LIMITED") setError("Too many attempts. Please wait a few minutes.");
      else if (e instanceof ApiError && e.status === 401) setError("The email or password is incorrect.");
      else setError("Could not sign in. Check your connection and try again.");
    }
  });

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-md space-y-6 rounded-lg border border-line bg-white p-8 shadow-card">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-teal">Albayan</p>
          <h1 className="text-2xl font-bold text-navy">Sign in to the admin</h1>
        </div>
        {error ? <Alert tone="danger" role="alert">{error}</Alert> : null}
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormField id="email" label="Email" error={errors.email?.message}>{(a) => <Input {...a} type="email" autoComplete="username" {...register("email")} />}</FormField>
          <FormField id="password" label="Password" error={errors.password?.message}>{(a) => <Input {...a} type="password" autoComplete="current-password" {...register("password")} />}</FormField>
          <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign in</Button>
        </form>
      </div>
    </main>
  );
}
