"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Logo } from "./ui";

function PasswordPage({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md">
        <Logo />
        <section className="panel mt-8 p-7 sm:p-9">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display-font mt-3 text-3xl font-bold">{title}</h1>
          <p className="muted mt-3 text-sm leading-6">{description}</p>
          {children}
        </section>
      </div>
    </main>
  );
}

export function PasswordRecoveryForm() {
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/update-password`,
      });
      if (recoveryError) throw recoveryError;
      setMessage("If an account exists for this address, a password-reset link has been sent.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a password-reset link.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PasswordPage
      eyebrow="Account recovery"
      title="Reset your password."
      description="Enter your account email and we’ll send a link to choose a new password."
    >
      <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Email address</span>
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-blue-400"
          />
        </label>
        <Button className="w-full">{submitting ? "Sending..." : "Send reset link"}</Button>
        {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-300">{error}</p>}
        {message && <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-300">{message}</p>}
      </form>
      <p className="muted mt-7 text-center text-sm">
        <Link className="font-semibold text-blue-300 hover:text-blue-200" href="/login">Back to login</Link>
      </p>
    </PasswordPage>
  );
}

export function PasswordUpdateForm() {
  const supabase = useMemo(() => createClient(), []);
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [updated, setUpdated] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setHasSession(Boolean(data.session));
      setCheckingSession(false);
    }).catch((sessionError: unknown) => {
      if (!active) return;
      setError(sessionError instanceof Error ? sessionError.message : "Could not verify the reset link.");
      setCheckingSession(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setHasSession(Boolean(session));
      setCheckingSession(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setUpdated(true);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update your password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PasswordPage
      eyebrow="Account recovery"
      title="Choose a new password."
      description="Set a new password for your StudyMate account."
    >
      {checkingSession ? (
        <p className="muted mt-7 text-sm">Verifying your reset link...</p>
      ) : updated ? (
        <div className="mt-7 space-y-4">
          <p role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-300">
            Your password has been updated.
          </p>
          <Button href="/materials" className="w-full">Open study materials</Button>
        </div>
      ) : !hasSession ? (
        <div className="mt-7 space-y-4">
          <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-300">
            This reset link is invalid or expired. Request a new one to continue.
          </p>
          <Button href="/forgot-password" variant="secondary" className="w-full">Request another link</Button>
        </div>
      ) : (
        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">New password</span>
            <input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none focus:border-blue-400"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-300">Confirm new password</span>
            <input
              required
              minLength={8}
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm text-white outline-none focus:border-blue-400"
            />
          </label>
          {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-300">{error}</p>}
          <Button className="w-full">{submitting ? "Updating..." : "Update password"}</Button>
        </form>
      )}
    </PasswordPage>
  );
}
