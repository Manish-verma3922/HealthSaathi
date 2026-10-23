import Navbar from "../components/Navbar";
import { Link } from "react-router-dom";

const About = () => {
  const ecosystem = [
    {
      number: "01",
      title: "Patients",
      icon: "❤️",
      text: "Patients are at the heart of Health Saathi. Our platform is designed to make everyday healthcare easier by helping people discover healthcare professionals, access medical services, and manage their healthcare journey from one connected place.",
    },
    {
      number: "02",
      title: "Doctors",
      icon: "🩺",
      text: "Doctors can build their professional presence, connect with patients, and become a part of a digital healthcare ecosystem designed to make healthcare interactions more convenient.",
    },
    {
      number: "03",
      title: "Medical Stores",
      icon: "💊",
      text: "Medical stores become an important part of the Health Saathi network, helping connect patients with medicines and healthcare products through a more organized digital experience.",
    },
    {
      number: "04",
      title: "Delivery Partners",
      icon: "🚚",
      text: "Delivery partners help complete the healthcare journey by supporting the movement of medicines and healthcare products from stores to customers.",
    },
  ];

  const values = [
    {
      icon: "🔗",
      title: "Connected",
      text: "We believe healthcare works better when patients, doctors, medical stores, and delivery partners can work together through one connected ecosystem.",
    },
    {
      icon: "✨",
      title: "Simple",
      text: "Healthcare can already feel complicated. Our goal is to make the digital experience straightforward, easy to understand, and convenient to use.",
    },
    {
      icon: "🔐",
      title: "Secure",
      text: "Healthcare information deserves care and responsibility. We are building the platform with authentication, role-based access, and security in mind.",
    },
    {
      icon: "🤝",
      title: "Trust",
      text: "We want every interaction on Health Saathi to be built around transparency, reliability, and a better experience for everyone involved.",
    },
  ];

  const steps = [
    {
      step: "01",
      title: "Create your account",
      text: "Choose your role and create an account according to your healthcare needs or professional requirements.",
    },
    {
      step: "02",
      title: "Complete your profile",
      text: "Provide the information required for your selected role so Health Saathi can create a more relevant experience for you.",
    },
    {
      step: "03",
      title: "Connect with the ecosystem",
      text: "Once your account is ready, you can access the services and features available for your role.",
    },
    {
      step: "04",
      title: "Manage your healthcare journey",
      text: "Use Health Saathi to interact with the healthcare services and people that are relevant to your needs.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="overflow-hidden">

        {/* =====================================================
            HERO
        ===================================================== */}
        <section className="relative bg-slate-950">
          <div className="absolute inset-0">
            <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
            <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
          </div>

          <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 lg:py-36">
            <div className="max-w-4xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-300">
                <span className="h-2 w-2 rounded-full bg-blue-400" />
                Reimagining the healthcare experience
              </div>

              <h1 className="mt-7 text-5xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl lg:text-7xl">
                Healthcare that feels
                <span className="block text-blue-400">
                  more connected.
                </span>
              </h1>

              <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
                Health Saathi is a digital healthcare ecosystem designed to
                connect patients, doctors, medical stores, and delivery
                partners through one simple and convenient platform.
              </p>

              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400">
                We are building a platform where different parts of the
                healthcare journey can come together — making access,
                communication, and everyday healthcare services easier to
                navigate.
              </p>
            </div>

            {/* Hero bottom stats */}
            <div className="mt-16 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ["01", "Connected Platform"],
                ["04", "Core Roles"],
                ["24/7", "Digital Access"],
                ["∞", "Possibilities"],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
                >
                  <p className="text-2xl font-bold text-white">{value}</p>
                  <p className="mt-1 text-sm text-slate-400">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =====================================================
            OUR STORY
        ===================================================== */}
        <section className="bg-white py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-16 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">

              <div>
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
                  Our Story
                </p>

                <h2 className="mt-5 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
                  Healthcare is more than a single appointment.
                </h2>
              </div>

              <div className="space-y-6 text-lg leading-8 text-slate-600">
                <p>
                  A healthcare journey can involve many different people and
                  services. A patient may need a doctor, a prescription,
                  medicines from a medical store, and sometimes a delivery
                  partner — all as part of the same journey.
                </p>

                <p>
                  Health Saathi was created around a simple idea:{" "}
                  <span className="font-semibold text-slate-900">
                    what if these different parts of healthcare could be
                    connected through one platform?
                  </span>
                </p>

                <p>
                  Instead of treating every healthcare service as a separate
                  experience, Health Saathi aims to create an ecosystem where
                  patients and healthcare service providers can interact more
                  easily.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================
            MISSION
        ===================================================== */}
        <section className="bg-slate-50 py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

            <div className="grid gap-6 lg:grid-cols-2">

              <div className="relative overflow-hidden rounded-[2rem] bg-blue-600 p-8 text-white sm:p-12">
                <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10" />

                <div className="relative">
                  <span className="text-5xl">🎯</span>

                  <p className="mt-10 text-sm font-bold uppercase tracking-[0.25em] text-blue-100">
                    Our Mission
                  </p>

                  <h2 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">
                    Making healthcare easier to navigate.
                  </h2>

                  <p className="mt-6 leading-8 text-blue-100">
                    Our mission is to build a connected digital healthcare
                    ecosystem that simplifies the way people access and
                    interact with healthcare services.
                  </p>

                  <p className="mt-5 leading-8 text-blue-100">
                    We want Health Saathi to reduce unnecessary complexity and
                    bring important healthcare services closer to people
                    through technology.
                  </p>
                </div>
              </div>

              <div className="rounded-[2rem] border border-slate-200 bg-white p-8 sm:p-12">
                <span className="text-5xl">🌍</span>

                <p className="mt-10 text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
                  Our Vision
                </p>

                <h2 className="mt-4 text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">
                  One ecosystem for a better healthcare experience.
                </h2>

                <p className="mt-6 leading-8 text-slate-600">
                  We envision Health Saathi as a platform where patients,
                  healthcare professionals, pharmacies, and delivery partners
                  can participate in a connected healthcare network.
                </p>

                <p className="mt-5 leading-8 text-slate-600">
                  Our long-term vision is to use technology to make healthcare
                  services more accessible, organized, and convenient.
                </p>
              </div>

            </div>
          </div>
        </section>

        {/* =====================================================
            ECOSYSTEM
        ===================================================== */}
        <section className="bg-white py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
                The Health Saathi Ecosystem
              </p>

              <h2 className="mt-4 text-4xl font-bold text-slate-900 sm:text-5xl">
                Four roles. One connected experience.
              </h2>

              <p className="mt-5 text-lg leading-8 text-slate-600">
                Every role has a different responsibility in healthcare.
                Health Saathi brings these roles together while providing
                experiences designed around their individual needs.
              </p>
            </div>

            <div className="mt-14 space-y-5">
              {ecosystem.map((item) => (
                <div
                  key={item.number}
                  className="group rounded-3xl border border-slate-200 bg-slate-50 p-7 transition duration-300 hover:border-blue-200 hover:bg-blue-50/40 sm:p-9"
                >
                  <div className="grid gap-6 md:grid-cols-[80px_240px_1fr] md:items-start">

                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-xl shadow-sm">
                      {item.icon}
                    </div>

                    <div>
                      <p className="text-sm font-bold text-blue-600">
                        {item.number}
                      </p>

                      <h3 className="mt-1 text-2xl font-bold text-slate-900">
                        {item.title}
                      </h3>
                    </div>

                    <p className="leading-8 text-slate-600">
                      {item.text}
                    </p>

                  </div>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* =====================================================
            HOW IT WORKS
        ===================================================== */}
        <section className="bg-slate-950 py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

            <div className="mx-auto max-w-3xl text-center">
              <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-400">
                How Health Saathi Works
              </p>

              <h2 className="mt-4 text-4xl font-bold text-white sm:text-5xl">
                Simple by design.
              </h2>

              <p className="mt-5 text-lg leading-8 text-slate-400">
                We want technology to simplify healthcare — not make it more
                complicated.
              </p>
            </div>

            <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {steps.map((item) => (
                <div
                  key={item.step}
                  className="rounded-3xl border border-slate-800 bg-slate-900 p-7"
                >
                  <p className="text-sm font-bold text-blue-400">
                    STEP {item.step}
                  </p>

                  <h3 className="mt-6 text-xl font-bold text-white">
                    {item.title}
                  </h3>

                  <p className="mt-4 text-sm leading-7 text-slate-400">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* =====================================================
            VALUES
        ===================================================== */}
        <section className="bg-white py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">

            <div className="grid gap-14 lg:grid-cols-[0.75fr_1.25fr]">

              <div>
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
                  What We Believe
                </p>

                <h2 className="mt-4 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
                  Technology should serve people.
                </h2>

                <p className="mt-6 leading-8 text-slate-600">
                  Every feature we build should have a simple purpose:
                  creating a healthcare experience that is easier to
                  understand, easier to access, and more useful for the
                  people who depend on it.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                {values.map((value) => (
                  <div
                    key={value.title}
                    className="rounded-3xl border border-slate-200 p-7"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-xl">
                      {value.icon}
                    </div>

                    <h3 className="mt-6 text-xl font-bold text-slate-900">
                      {value.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-slate-600">
                      {value.text}
                    </p>
                  </div>
                ))}
              </div>

            </div>
          </div>
        </section>

        {/* =====================================================
            FUTURE
        ===================================================== */}
        <section className="bg-blue-50 py-24">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">

            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">
              Looking Ahead
            </p>

            <h2 className="mt-5 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              We are building more than a website.
            </h2>

            <p className="mx-auto mt-6 max-w-3xl text-lg leading-8 text-slate-600">
              Health Saathi is being built as a complete healthcare ecosystem.
              As the platform grows, we aim to introduce more services,
              smarter tools, better communication, and improved experiences
              for everyone who becomes part of the network.
            </p>

            <p className="mx-auto mt-5 max-w-3xl text-lg leading-8 text-slate-600">
              The journey is just beginning — and the goal remains simple:
              make healthcare more connected, accessible, and convenient.
            </p>

          </div>
        </section>

        {/* =====================================================
            FINAL CTA
        ===================================================== */}
        <section className="bg-white py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">

            <div className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-7 py-14 text-center sm:px-12 sm:py-16">

              <div className="absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-blue-600/20 blur-3xl" />

              <div className="relative">
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-400">
                  Welcome to Health Saathi
                </p>

                <h2 className="mt-5 text-3xl font-bold text-white sm:text-4xl">
                  A smarter way to connect with healthcare.
                </h2>

                <p className="mx-auto mt-5 max-w-2xl leading-7 text-slate-400">
                  Whether you are a patient looking for healthcare services,
                  a doctor serving patients, a medical store, or a delivery
                  partner — Health Saathi is designed to bring you into one
                  connected ecosystem.
                </p>

                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link
                    to="/register"
                    className="rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-500"
                  >
                    Join Health Saathi
                  </Link>

                  <Link
                    to="/login"
                    className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-slate-200 transition hover:bg-slate-900"
                  >
                    Sign In
                  </Link>
                </div>
              </div>

            </div>
          </div>
        </section>

      </main>
    </div>
  );
};

export default About;