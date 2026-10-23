import { Link } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";

const NotFound = () => (
  <>
    <PageNavigation />
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-slate-50 px-4">
      <section className="max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">
          Error 404
        </p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">
          Page not found
        </h1>
        <p className="mt-3 text-slate-600">
          This page may have moved, or the address may be incorrect.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
        >
          Go to Health Saathi home
        </Link>
      </section>
    </main>
  </>
);

export default NotFound;
