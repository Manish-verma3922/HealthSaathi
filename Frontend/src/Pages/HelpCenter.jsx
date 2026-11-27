import { useMemo, useState } from "react";
import { ChevronDown, LifeBuoy, MessageSquareText, Search, SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import { helpTopics } from "../data/helpContent";

const HelpCenter = () => {
  const [query, setQuery] = useState("");
  const [topicId, setTopicId] = useState("all");

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return helpTopics
      .filter((topic) => topicId === "all" || topic.id === topicId)
      .map((topic) => ({
        ...topic,
        questions: topic.questions.filter(([question, answer]) => !term || `${question} ${answer}`.toLowerCase().includes(term)),
      }))
      .filter((topic) => topic.questions.length);
  }, [query, topicId]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader icon={LifeBuoy} tone="violet" eyebrow="Help Center" title="How can we help?" subtitle="Answers about consultations, orders, payments, refunds and your account.">
          <label className="flex h-13 max-w-xl items-center gap-3 rounded-2xl bg-white px-4 text-slate-900 shadow-xl">
            <Search size={20} className="shrink-0 text-indigo-500" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search, e.g. refund, prescription, reschedule"
              aria-label="Search help articles"
              className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
        </PageHeader>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {helpTopics.map(({ id, title, icon: Icon, color }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTopicId(topicId === id ? "all" : id)}
              aria-pressed={topicId === id}
              className={`flex flex-col items-center gap-2 rounded-3xl border p-4 text-center text-sm font-semibold transition hover:-translate-y-1 hover:shadow-lg ${topicId === id ? "border-indigo-300 bg-indigo-50 text-indigo-800 shadow-md" : "border-slate-200 bg-white text-slate-700"}`}
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-md`}><Icon size={20} /></span>
              {title}
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-8">
          {results.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <SearchX size={36} className="mx-auto text-indigo-500" />
              <p className="mt-4 font-bold text-slate-950">No answers match “{query}”.</p>
              <p className="mt-1 text-sm text-slate-600">Try other words, or send us a message.</p>
            </div>
          ) : results.map(({ id, title, icon: Icon, color, questions }) => (
            <section key={id} aria-label={title}>
              <h2 className="flex items-center gap-3 text-lg font-extrabold text-slate-950">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white`}><Icon size={17} /></span>
                {title}
              </h2>
              <div className="mt-4 space-y-3">
                {questions.map(([question, answer]) => (
                  <details key={question} className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm transition open:border-indigo-200 open:shadow-md [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-900">
                      {question}
                      <ChevronDown size={18} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 p-8 text-white shadow-xl">
          <div>
            <h2 className="text-xl font-extrabold">Still need help?</h2>
            <p className="mt-1 text-sm text-blue-100">Our support team replies within one working day.</p>
          </div>
          <Link to="/contact" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow-lg transition hover:-translate-y-0.5">
            <MessageSquareText size={17} /> Contact us
          </Link>
        </section>
      </main>
    </div>
  );
};

export default HelpCenter;
