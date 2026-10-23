import { LogIn } from "lucide-react";
import { Link } from "react-router-dom";

const SignInRequired = ({ title, message }) => (
  <section className="mx-auto mt-10 max-w-xl rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
      <LogIn size={26} />
    </span>
    <h1 className="mt-5 text-2xl font-bold text-slate-950">{title}</h1>
    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{message}</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3">
      <Link
        to="/login"
        className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
      >
        Sign in
      </Link>
      <Link
        to="/register"
        className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
      >
        Create account
      </Link>
    </div>
  </section>
);

export default SignInRequired;
