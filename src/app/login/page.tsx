import { login } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const { error } = await searchParams;

  const errorMessage =
    error === "invalid"
      ? "Invalid email or password."
      : error === "unauthorized"
        ? "This account is not authorized."
        : error === "missing"
          ? "Please enter your email and password."
          : null;

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="brand-mark">P</div>

        <p className="eyebrow">PERSONAL WORKSPACE</p>
        <h1>Welcome back.</h1>
        <p className="muted">
          Sign in to your personal command centre.
        </p>

        {errorMessage && (
          <div className="login-error">{errorMessage}</div>
        )}

        <form action={login} className="login-form">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="Your password"
            autoComplete="current-password"
            required
          />

          <button type="submit">Sign in</button>
        </form>

        <p className="login-footer">
          Private workspace · Owner access only
        </p>
      </div>
    </main>
  );
}