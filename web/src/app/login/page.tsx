"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Loader2, Mail, Sparkles, Stethoscope, UserRound } from "lucide-react";

import { AuthShell } from "@/components/auth/auth-shell";
import { IconTextField } from "@/components/common/form/icon-text-field";
import { PasswordField } from "@/components/common/form/password-field";
import { FormMessage } from "@/components/common/form/form-message";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};


// Public demo accounts (already in the DB) so visitors can try both sides of
// the app without registering.
const DEMO_ACCOUNTS = [
  { role: "Bệnh nhân", email: "patient@gmail.com", password: "123456", icon: UserRound, tone: "bg-teal-deep/10 text-teal-deep" },
  { role: "Bác sĩ", email: "doctor@gmail.com", password: "123456", icon: Stethoscope, tone: "bg-maroon-deep/10 text-maroon-deep" },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<string | null>(null);

  async function signIn(withEmail: string, withPassword: string) {
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(withEmail, withPassword);
      // A patient account with no Patient record yet fills one in first.
      router.push(loggedIn.role === "patient" && !loggedIn.patientCode ? "/patient/setup" : routeForRole(loggedIn.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
      setSubmitting(false);
      setDemoLoading(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void signIn(email, password);
  }

  function signInAsDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setDemoLoading(account.email);
    void signIn(account.email, account.password);
  }

  return (
    <AuthShell
      title="Chào mừng trở lại."
      description="Mọi lần sàng lọc và ghi chú của bác sĩ, ở cùng một nơi."
    >
      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.1, delayChildren: 0.2 }}
        className="w-full max-w-[400px]"
      >
        <motion.div variants={fadeUp} transition={{ duration: 0.5 }} className="mb-8">
          <h2 className="font-display text-[2rem] leading-tight font-semibold tracking-tight text-foreground">Đăng nhập</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">Nhập email và mật khẩu tài khoản của bạn.</p>
        </motion.div>

        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
            <IconTextField
              id="email"
              label="Email"
              icon={Mail}
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="ban@vidu.com"
              autoComplete="email"
            />
          </motion.div>

          <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
            <PasswordField
              id="password"
              label="Mật khẩu"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              autoComplete="current-password"
              labelExtra={
                <Link href="/login" className="text-xs font-medium text-teal-deep transition-colors hover:text-foreground">
                  Quên mật khẩu?
                </Link>
              }
            />
          </motion.div>

          <motion.label
            variants={fadeUp}
            transition={{ duration: 0.5 }}
            className="flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground select-none"
          >
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border text-teal-deep accent-(--color-teal-deep) focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            Ghi nhớ đăng nhập trên thiết bị này
          </motion.label>

          {error && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
              <FormMessage kind="error" className="rounded-lg bg-destructive/10 px-3 py-2.5">
                {error}
              </FormMessage>
            </motion.div>
          )}

          <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="glossy shadow-bubble group mt-2 h-11 w-full gap-2 rounded-xl text-[15px] transition-transform active:scale-[0.99]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? "Đang đăng nhập…" : "Đăng nhập"}
              {!submitting && (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" data-icon="inline-end" />
              )}
            </Button>
          </motion.div>
        </form>

        {/* Demo accounts: secondary, below the main action -- one click fills
            the form and signs in through the same flow. */}
        <motion.div variants={fadeUp} transition={{ duration: 0.5 }} className="mt-6">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3 text-teal-deep" strokeWidth={2} />
              hoặc dùng thử
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((a) => {
              const Icon = a.icon;
              const busy = demoLoading === a.email;
              return (
                <button
                  key={a.email}
                  type="button"
                  onClick={() => signInAsDemo(a)}
                  disabled={submitting}
                  title={`Đăng nhập bằng ${a.email}`}
                  className="group flex h-12 min-w-0 items-center gap-2.5 rounded-full border border-border bg-card py-1 pr-3 pl-1 text-left shadow-[0_1px_2px_rgba(23,19,16,0.04)] transition-all hover:border-teal-deep/40 hover:bg-secondary/40 disabled:pointer-events-none disabled:opacity-60"
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${a.tone}`}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" strokeWidth={1.75} />}
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-sm font-medium text-foreground">{a.role}</span>
                    <span className="block truncate font-mono text-[10px] text-muted-foreground">{a.email}</span>
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-all group-hover:translate-x-0.5 group-hover:text-teal-deep"
                    strokeWidth={2}
                  />
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            Mật khẩu chung: <span className="font-mono text-foreground">123456</span>
          </p>
        </motion.div>


        <p className="mt-8 text-center text-sm text-muted-foreground">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-teal-deep">
            Đăng ký
          </Link>
        </p>
      </motion.div>
    </AuthShell>
  );
}
