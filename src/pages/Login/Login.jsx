import { useLayoutEffect, useRef, useState } from "react";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

/* =====================================================
   THEME DETECTION
   The login page follows the same theme as the rest of your app.
   It understands:
     - data-theme="light" | "dark" on <html> / <body> / a wrapper
     - class "light", "light-mode", "light-theme" (or the dark ones)
     - localStorage "theme" / "admin-theme" / "rizztixx-theme"
   Dark is the default when nothing is set.
   You can also force it:  <Login theme="light" />
===================================================== */

const LIGHT_CLASS = /(^|\s)(light|light-mode|light-theme)(\s|$)/;
const DARK_CLASS = /(^|\s)(dark|dark-mode|dark-theme)(\s|$)/;

function resolveTheme(el) {
  if (typeof document === "undefined") return "dark";

  const holder = el ? el.closest("[data-theme]") : null;

  const attr =
    holder?.getAttribute("data-theme") ??
    document.documentElement.getAttribute("data-theme") ??
    document.body?.getAttribute("data-theme");

  if (attr) return attr.toLowerCase().includes("light") ? "light" : "dark";

  const nodes = [document.documentElement, document.body];
  const cls = (n) => (n && typeof n.className === "string" ? n.className : "");

  if (nodes.some((n) => LIGHT_CLASS.test(cls(n)))) return "light";
  if (nodes.some((n) => DARK_CLASS.test(cls(n)))) return "dark";

  try {
    const saved =
      localStorage.getItem("rizztix-admin-theme") ||
      localStorage.getItem("theme") ||
      localStorage.getItem("admin-theme") ||
      localStorage.getItem("rizztixx-theme");
    if (saved) return saved.toLowerCase().includes("light") ? "light" : "dark";
  } catch {
    /* storage unavailable */
  }

  return "dark";
}

export default function Login({ theme: themeProp }) {
  const pageRef = useRef(null);
  const [autoTheme, setAutoTheme] = useState("dark");
  const theme = themeProp || autoTheme;

  /* FOLLOW THE APP THEME */

  useLayoutEffect(() => {
    if (themeProp) return undefined;

    const update = () => setAutoTheme(resolveTheme(pageRef.current));
    update();

    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      subtree: true,
      attributeFilter: ["data-theme", "class"],
    });

    window.addEventListener("storage", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("storage", update);
    };
  }, [themeProp]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();

    // Demo-only client-side check; use a backend for real authentication.
    if (
      email.trim().toLowerCase() === "admin@example.com" &&
      password === "Admin@123"
    ) {
      setError("");
      navigate("/admin");
      return;
    }

    setError("Invalid email or password.");
  };

  return (
    <main ref={pageRef} data-lp-theme={theme} className="login-page">
      {/* Background Decorations */}
      <div className="bg-shape bg-shape-one"></div>
      <div className="bg-shape bg-shape-two"></div>
      <div className="bg-shape bg-shape-three"></div>

      <div className="bg-decoration decoration-one"></div>
      <div className="bg-decoration decoration-two"></div>

      {/* Logo */}
      <div className="login-logo">
        <img
          alt="Rizztixx"
          className="rizztix-logo"
          draggable="false"
          src="/rizztixx-logo-dark-theme.png"
        />
      </div>

      {/* Login Card */}
      <section className="login-card">
        <div className="login-content">
          {/* Heading */}
          <div className="login-header">
            <h1>Welcome Back</h1>
            <p>Sign in to your account to continue</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit}>
            {/* Email */}
            <div className="login-input-group">
              <div className="login-input">
                <Mail size={25} />

                <input
                  type="email"
                  placeholder="Email Address"
                  aria-label="Email Address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="login-input-group">
              <div className="login-input">
                <LockKeyhole size={25} />

                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  aria-label="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <Eye size={23} /> : <EyeOff size={23} />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="login-options">
              <label className="remember-option">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />

                <span>Remember Me</span>
              </label>

              <a href="/forgot-password">Forgot Password?</a>
            </div>

            {/* Error */}
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            {/* Login Button */}
            <button type="submit" className="login-button">
              <span>Login</span>

              <ArrowRight size={25} />
            </button>
          </form>

          {/* Divider */}
          <div className="login-divider">
            <span></span>
            <p>or</p>
            <span></span>
          </div>

          {/* Footer */}
          <div className="login-footer">
            <p>
              Don't have an account?
              <a href="/contact-admin"> Contact Admin</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
