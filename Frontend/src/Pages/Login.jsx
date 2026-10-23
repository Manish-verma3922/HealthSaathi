import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";
import { useAuth } from "../context/useAuth";

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setNotice("");
    try {
      await login({ identity: identity.trim(), password, remember });
      navigate("/", { replace: true });
    } catch (error) {
      setNotice(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageNavigation />
      <div className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[85vh] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/60 lg:grid-cols-2">
          {/* ================= LEFT SECTION ================= */}
          <div className="relative hidden overflow-hidden bg-linear-to-br from-blue-600 via-blue-600 to-cyan-500 p-10 text-white lg:flex lg:flex-col lg:justify-between">
            {/* Background Decorations */}
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10"></div>
            <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-white/10"></div>

            {/* Logo */}
            <div className="relative z-10">
              <Link to="/" className="inline-flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl font-bold text-blue-600 shadow-lg">
                  H
                </div>

                <div>
                  <h1 className="text-2xl font-bold tracking-tight">
                    Health Saathi
                  </h1>
                  <p className="text-xs text-blue-100">
                    Your Healthcare Companion
                  </p>
                </div>
              </Link>
            </div>

            {/* Main Content */}
            <div className="relative z-10 max-w-md">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-3xl backdrop-blur-sm">
                ❤️
              </div>

              <h2 className="text-4xl font-bold leading-tight">
                Your Health,
                <br />
                Our Priority.
              </h2>

              <p className="mt-5 text-base leading-7 text-blue-100">
                Connect with doctors, manage your healthcare, access medicines
                and get the support you need — all in one place.
              </p>

              {/* Features */}
              <div className="mt-8 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    ✓
                  </div>
                  <span className="text-sm text-blue-50">
                    Connect with qualified healthcare professionals
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    ✓
                  </div>
                  <span className="text-sm text-blue-50">
                    Order medicines from trusted stores
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    ✓
                  </div>
                  <span className="text-sm text-blue-50">
                    Manage your healthcare in one place
                  </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Text */}
            <div className="relative z-10 text-sm text-blue-100">
              <p>Healthcare made simpler with Health Saathi.</p>
            </div>
          </div>

          {/* ================= RIGHT SECTION ================= */}
          <div className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              {/* Mobile Logo */}
              <div className="mb-8 flex justify-center lg:hidden">
                <Link to="/" className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-xl font-bold text-white shadow-md">
                    H
                  </div>

                  <div>
                    <h1 className="text-xl font-bold text-slate-800">
                      Health Saathi
                    </h1>
                    <p className="text-xs text-slate-500">
                      Your Healthcare Companion
                    </p>
                  </div>
                </Link>
              </div>

              {/* Heading */}
              <div className="mb-8">
                <p className="mb-2 text-sm font-semibold text-blue-600">
                  Welcome Back 👋
                </p>

                <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                  Login to your account
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Enter your details to continue to Health Saathi.
                </p>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email / Mobile */}
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Email or Mobile Number
                  </label>

                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      ✉
                    </span>

                    <input
                      id="email"
                      type="text"
                      value={identity}
                      onChange={(event) => setIdentity(event.target.value)}
                      placeholder="Enter email or mobile number"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-sm font-semibold text-slate-700"
                    >
                      Password
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        setNotice(
                          "Password reset by email is not available yet. If you are signed in, you can change your password from My Profile.",
                        )
                      }
                      className="text-sm font-medium text-blue-600 transition-colors hover:text-blue-700"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {notice && (
                    <p
                      role="status"
                      className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900"
                    >
                      {notice}
                    </p>
                  )}

                  <div className="relative">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                      🔒
                    </span>

                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-12 text-sm text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400 transition-colors hover:text-blue-600"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {/* Remember Me */}
                <div className="flex items-center gap-2">
                  <input
                    id="remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />

                  <label
                    htmlFor="remember"
                    className="cursor-pointer text-sm text-slate-600"
                  >
                    Remember me
                  </label>
                </div>

                {/* Login Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="disabled:cursor-wait disabled:opacity-70 group relative flex w-full items-center justify-center overflow-hidden rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-500/25 active:translate-y-0 active:scale-[0.98]"
                >
                  <span className="relative z-10">
                    {isSubmitting ? "Signing in..." : "Login to Health Saathi"}
                  </span>

                  <span className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full"></span>
                </button>
              </form>

              {/* Divider */}
              <div className="my-7 flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-200"></div>

                <span className="text-xs font-medium text-slate-400">OR</span>

                <div className="h-px flex-1 bg-slate-200"></div>
              </div>

              {/* Register */}
              <div className="text-center">
                <p className="text-sm text-slate-500">
                  Don't have an account?{" "}
                  <Link
                    to="/register"
                    className="font-semibold text-blue-600 transition-colors hover:text-blue-700"
                  >
                    Create Account
                  </Link>
                </p>
              </div>

              {/* Security Note */}
              <div className="mt-8 flex items-start gap-3 rounded-xl bg-blue-50 p-4">
                <div className="mt-0.5 text-blue-600">🔐</div>

                <p className="text-xs leading-5 text-blue-700">
                  Your sign-in is sent to the configured Health Saathi API.
                  Never enter a password you use on another service.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
