import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthProvider";
import { errMsg } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LOGIN, REGISTER } from "@/constants/testIds/auth";

export function SignInPage() {
  const { isSignedIn, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isSignedIn) return <Navigate to="/nba" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email, password);
      toast.success("Welcome back");
      navigate("/nba", { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-12" data-testid="auth-page">
      <div className="surface p-8">
        <p className="eyebrow mb-2">Account access</p>
        <h1 className="display text-4xl text-foreground">Sign in</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Follow teams, customize your news feed, and manage game alerts.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              data-testid={LOGIN.emailInput}
            />
          </div>
          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              data-testid={LOGIN.passwordInput}
            />
          </div>
          <Button type="submit" disabled={busy} className="w-full" data-testid={LOGIN.submitButton}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          New to Asphalt &amp; Arena?{" "}
          <Link to="/sign-up" className="font-semibold text-[#FF5E1E] hover:underline" data-testid={LOGIN.registerLink}>
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function SignUpPage() {
  const { isSignedIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (isSignedIn) return <Navigate to="/nba" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      await signUp({ name, email, password });
      toast.success("Account created");
      navigate("/nba", { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-12" data-testid="auth-page">
      <div className="surface p-8">
        <p className="eyebrow mb-2">Join the court</p>
        <h1 className="display text-4xl text-foreground">Create account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Save your favorite teams across NBA, WNBA, and NCAA basketball.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}
          <div>
            <Label htmlFor="reg-name">Name</Label>
            <Input
              id="reg-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              data-testid={REGISTER.nameInput}
            />
          </div>
          <div>
            <Label htmlFor="reg-email">Email</Label>
            <Input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              data-testid={REGISTER.emailInput}
            />
          </div>
          <div>
            <Label htmlFor="reg-password">Password</Label>
            <Input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              data-testid={REGISTER.passwordInput}
            />
          </div>
          <div>
            <Label htmlFor="reg-confirm">Confirm password</Label>
            <Input
              id="reg-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              data-testid={REGISTER.passwordConfirmInput}
            />
          </div>
          <Button type="submit" disabled={busy} className="w-full" data-testid={REGISTER.submitButton}>
            {busy ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/sign-in" className="font-semibold text-[#FF5E1E] hover:underline" data-testid={REGISTER.loginLink}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
