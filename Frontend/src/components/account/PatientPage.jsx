import Navbar from "../Navbar";
import PageHeader from "../PageHeader";
import SignInRequired from "./SignInRequired";
import { useAuth } from "../../context/useAuth";

// Layout for patient-only pages: navbar, coloured header, and a sign-in prompt for everyone else.
const PatientPage = ({ icon, tone = "indigo", eyebrow = "My health", title, subtitle, actions, signInMessage, children, wide = false }) => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className={`mx-auto ${wide ? "max-w-6xl" : "max-w-5xl"} px-4 py-10 sm:px-6 lg:px-8`}>
        {isPatient ? (
          <>
            <PageHeader icon={icon} tone={tone} eyebrow={eyebrow} title={title} subtitle={subtitle} actions={actions} />
            <div className="mt-8">{children}</div>
          </>
        ) : (
          <SignInRequired title={`Sign in to use ${title}`} message={signInMessage ?? "Sign in with a patient account to use this."} />
        )}
      </main>
    </div>
  );
};

export default PatientPage;
