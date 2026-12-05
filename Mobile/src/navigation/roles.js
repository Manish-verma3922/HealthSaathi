import {
  Bike,
  FlaskConical,
  HeartHandshake,
  House,
  LayoutDashboard,
  Pill,
  ShieldCheck,
  Siren,
  Stethoscope,
  Store,
  UserCheck,
  UserRound,
  Wallet,
} from "lucide-react-native";
import { roleThemes } from "@/theme";

// Where each role lands after sign-in (mirrors the website's Navbar links per role).
// Guests browse the patient section, like the website's public pages.
export const ROLE_HOME = {
  patient: "/patient",
  doctor: "/doctor",
  medical_store: "/store",
  delivery_boy: "/delivery",
  lab_partner: "/lab",
  ambulance_provider: "/ambulance",
  home_care_provider: "/homecare",
  admin: "/admin",
};

export const homeFor = (role) => ROLE_HOME[role] ?? "/patient";

// Bottom tabs per role section. `name` is the route file inside src/app/<section>/.
export const ROLE_TABS = {
  patient: [
    { name: "index", title: "Home", icon: House },
    { name: "medicines", title: "Medicines", icon: Pill },
    { name: "doctors", title: "Doctors", icon: Stethoscope },
    { name: "lab-tests", title: "Lab Tests", icon: FlaskConical },
    { name: "account", title: "Account", icon: UserRound },
  ],
  doctor: [
    { name: "index", title: "Appointments", icon: Stethoscope },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  medical_store: [
    { name: "index", title: "Orders", icon: Store },
    { name: "inventory", title: "Inventory", icon: Pill },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  delivery_boy: [
    { name: "index", title: "Deliveries", icon: Bike },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  lab_partner: [
    { name: "index", title: "Bookings", icon: FlaskConical },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  ambulance_provider: [
    { name: "index", title: "Trips", icon: Siren },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  home_care_provider: [
    { name: "index", title: "Visits", icon: HeartHandshake },
    { name: "earnings", title: "Earnings", icon: Wallet },
    { name: "account", title: "Profile", icon: UserRound },
  ],
  admin: [
    { name: "index", title: "Overview", icon: LayoutDashboard },
    { name: "approvals", title: "Approvals", icon: UserCheck },
    { name: "account", title: "Profile", icon: ShieldCheck },
  ],
};

export const tabGradient = (role) => (roleThemes[role] ?? roleThemes.patient).gradient;

