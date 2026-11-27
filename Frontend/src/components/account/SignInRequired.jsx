import { LogIn } from "lucide-react";
import { Link } from "react-router-dom";

const SignInRequired = ({ title, message }) => (
  <section className="relative mx-auto mt-10 max-w-xl overflow-hidden rounded-[2rem] border border-white bg-white/90 px-6 py-14 text-center shadow-2xl shadow-indigo-900/10 animate-fade-up">
    <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-indigo-200/50 blur-3xl animate-blob" aria-hidden="true" />
    <div className="absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-cyan-200/50 blur-3xl animate-blob [animation-delay:-5s]" aria-hidden="true" />
    <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-xl shadow-indigo-600/30 animate-float">
      <LogIn size={28} />
    </span>
    <h1 className="relative mt-6 text-2xl font-extrabold text-slate-950">{title}</h1>
    <p className="relative mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{message}</p>
    <div className="relative mt-7 flex flex-wrap justify-center gap-3">
      <Link
        to="/login"
        className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white transition"
      >
        Sign in
      </Link>
      <Link
        to="/register"
        className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
      >
        Create account
      </Link>
    </div>
  </section>
);

export default SignInRequired;
