"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowRight, Loader2, Mail, ShieldCheck } from "lucide-react";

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


export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      // A patient account with no Patient record yet fills one in first.
      router.push(loggedIn.role === "patient" && !loggedIn.patientCode ? "/patient/setup" : routeForRole(loggedIn.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
      setSubmitting(false);
    }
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

        <motion.div
          variants={fadeUp}
          transition={{ duration: 0.5 }}
          initial="hidden"
          animate="show"
          className="mt-8 flex items-start gap-3 rounded-xl border border-border/70 bg-secondary/50 px-4 py-3 text-xs text-muted-foreground"
        >
          <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-teal-deep" strokeWidth={1.75} />
          <p className="leading-relaxed">Dữ liệu ảnh và kết quả chẩn đoán chỉ hiển thị cho tài khoản đã xác thực.</p>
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
