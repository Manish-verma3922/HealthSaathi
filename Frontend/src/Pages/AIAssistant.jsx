import Navbar from "../components/Navbar";

const AIAssistant = () => {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">
            AI Assistant
          </p>
          <h1 className="mt-4 text-3xl font-bold text-slate-900">
            Smart healthcare guidance
          </h1>
          <p className="mt-4 text-slate-600">
            This is the chat or assistant screen for symptom support, health
            tips, and triage.
          </p>
        </div>
      </main>
    </div>
  );
};

export default AIAssistant;
