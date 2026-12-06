import { useEffect, useRef, useState } from "react";
import {
  Menu,
  X,
  ChevronDown,
  User,
  CalendarDays,
  ShoppingBag,
  LogOut,
  HeartPulse,
  Bot,
  Info,
  MapPin,
  Navigation,
  Store,
  Bike,
  Pill,
  ShieldCheck,
  Users,
  ClipboardList,
  Wallet,
  Siren,
  FlaskConical,
  AlarmClock,
  Activity,
  Syringe,
  ScrollText,
  HeartHandshake,
  LifeBuoy,
  Droplet,
  Building2,
  House,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useCart } from "../context/useCart.js";
import { useAuth } from "../context/useAuth.js";
import { useLocation } from "../context/useLocation.js";
import { avatarFor } from "../utils/profileImage.js";
import NotificationBell from "./NotificationBell.jsx";
import LanguageSwitcher from "./LanguageSwitcher.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const Navbar = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { itemCount } = useCart();
  const { user, logout } = useAuth();
  const { location, locationError, isDetectingLocation, serviceStatus, openLocationPicker: showLocationPicker } = useLocation();
  const openLocationPicker = () => {
    setIsMenuOpen(false);
    showLocationPicker();
  };

  const profileRef = useRef(null);

  // Close the account menu on an outside click or Escape.
  useEffect(() => {
    if (!isProfileOpen) return undefined;
    const onPointer = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) setIsProfileOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setIsProfileOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [isProfileOpen]);

  const role = user?.role?.toLowerCase() || "guest";

  // =====================================================
  // GET ROLE NAME
  // =====================================================

  const getRoleName = () => {
    switch (role) {
      case "doctor":
        return "Doctor";

      case "medical_store":
        return "Medical Store";

      case "delivery_boy":
        return "Delivery Partner";

      case "lab_partner":
        return "Diagnostic Lab";

      case "ambulance_provider":
        return "Ambulance Partner";

      case "patient":
        return "Patient";

      case "admin":
        return "Admin";

      default:
        return "Guest";
    }
  };

  // =====================================================
  // PROFILE MENU
  // =====================================================

  // Grouped account menu, like a professional site's account dropdown.
  // Links already in the top bar (Ambulance, AI Assistant) are not repeated here.
  const profileMenus = {
    patient: [
      {
        title: "Orders & bookings",
        items: [
          { name: "Appointments", icon: CalendarDays, href: "/my-appointments" },
          { name: "Medicine orders", icon: ShoppingBag, href: "/my-orders" },
          { name: "Prescription orders", icon: ScrollText, href: "/rx-requests" },
          { name: "Lab bookings", icon: FlaskConical, href: "/lab-bookings" },
          { name: "Home care", icon: HeartHandshake, href: "/home-care" },
        ],
      },
      {
        title: "My health",
        items: [
          { name: "Health records", icon: ClipboardList, href: "/health-records" },
          { name: "Medicine reminders", icon: AlarmClock, href: "/reminders" },
          { name: "BP & sugar tracker", icon: Activity, href: "/vitals" },
          { name: "Vaccinations", icon: Syringe, href: "/vaccinations" },
          { name: "Diabetes & BP plans", icon: HeartPulse, href: "/care-plans" },
          { name: "My family", icon: Users, href: "/family" },
        ],
      },
      {
        title: "Account",
        items: [
          { name: "My profile", icon: User, href: "/profile" },
          { name: "Wallet & refer", icon: Wallet, href: "/wallet" },
          { name: "Blood donors", icon: Droplet, href: "/blood" },
          { name: "Ayushman hospitals", icon: Building2, href: "/ayushman-hospitals" },
        ],
      },
    ],
    doctor: [{ title: "Work", items: [
      { name: "Doctor dashboard", icon: CalendarDays, href: "/doctor" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    medical_store: [{ title: "Work", items: [
      { name: "Store orders", icon: Store, href: "/store/orders" },
      { name: "Inventory", icon: Pill, href: "/store/inventory" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    delivery_boy: [{ title: "Work", items: [
      { name: "Delivery dashboard", icon: Bike, href: "/delivery" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    ambulance_provider: [{ title: "Work", items: [
      { name: "Ambulance dashboard", icon: Siren, href: "/ambulance-partner" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    lab_partner: [{ title: "Work", items: [
      { name: "Lab dashboard", icon: FlaskConical, href: "/lab/dashboard" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    home_care_provider: [{ title: "Work", items: [
      { name: "Home care visits", icon: HeartHandshake, href: "/home-care/partner" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
    admin: [{ title: "Admin", items: [
      { name: "Admin panel", icon: ShieldCheck, href: "/admin" },
      { name: "My profile", icon: User, href: "/profile" },
    ] }],
  };
  // Patients and visitors shop for care; doctors, stores, riders and admins see their work areas.
  const isShopper = role === "guest" || role === "patient";
  const shopperLinks = [
    { to: "/", label: "Home", end: true, icon: House },
    { to: "/doctors", label: "Doctors" },
    { to: "/medicines", label: "Medicines" },
    { to: "/lab-tests", label: "Lab Tests" },
    { to: "/home-care", label: "Home Care", icon: HeartHandshake },
    { to: "/ambulance", label: "Ambulance", icon: Siren },
    { to: "/ai-assistant", label: "AI Assistant", icon: Bot },
    // Kept out of the desktop bar for space; it is in the mobile menu and the footer.
    { to: "/blood", label: "Blood donors", icon: Droplet, menuOnly: true },
    { to: "/care-plans", label: "Care plans", icon: HeartPulse, menuOnly: true },
    { to: "/ayushman-hospitals", label: "Ayushman hospitals", icon: Building2, menuOnly: true },
    { to: "/about", label: "About", icon: Info, menuOnly: true },
  ];
  const partnerLinks = {
    doctor: [
      { to: "/doctor", label: "Appointments", icon: CalendarDays },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    medical_store: [
      { to: "/store/orders", label: "Orders", icon: Store },
      { to: "/store/inventory", label: "Inventory", icon: Pill },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    delivery_boy: [
      { to: "/delivery", label: "Deliveries", icon: Bike },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    ambulance_provider: [
      { to: "/ambulance-partner", label: "Ambulance", icon: Siren },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    lab_partner: [
      { to: "/lab/dashboard", label: "Lab bookings", icon: FlaskConical },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    home_care_provider: [
      { to: "/home-care/partner", label: "Home visits", icon: HeartHandshake },
      { to: "/earnings", label: "Earnings", icon: Wallet },
    ],
    admin: [
      { to: "/admin", label: "Admin panel", icon: ShieldCheck },
    ],
  };
  const mainLinks = isShopper
    ? shopperLinks
    : [{ to: "/", label: "Home", end: true, icon: House }, ...(partnerLinks[role] ?? []), { to: "/profile", label: "Profile", icon: User }];

  const profileGroups = profileMenus[role] ?? [{ title: "Account", items: [{ name: "My profile", icon: User, href: "/profile" }] }];
  const isWideMenu = profileGroups.length > 1;

  const displayName = user?.fullName || "User";
  const avatarUrl = avatarFor(user);

  // =====================================================
  // GET CURRENT LOCATION
  // =====================================================

  // =====================================================
  // NAV LINK CLASS
  // Center → Both Side Underline Animation
  // =====================================================

  // Pill links: a soft tinted background on hover, a gradient pill when active.
  const navLinkClass =
    "relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] 2xl:px-3 2xl:text-sm font-semibold text-slate-600 transition-all duration-300 hover:bg-indigo-50 hover:text-indigo-700";

  // =====================================================
  // MOBILE NAV LINK CLASS
  // =====================================================

  const mobileNavLinkClass =
    "relative flex w-fit items-center gap-2 px-2 py-3 text-sm font-medium text-slate-700 transition-colors duration-300 hover:text-indigo-600 " +
    "after:absolute after:left-1/2 after:bottom-1 after:h-[2px] after:w-full after:-translate-x-1/2 after:scale-x-0 after:origin-center after:rounded-full after:bg-indigo-600 after:transition-transform after:duration-300 after:ease-out " +
    "hover:after:scale-x-100";

  // =====================================================
  // RETURN
  // =====================================================

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-slate-200/70 bg-white/80 shadow-[0_8px_30px_-18px_rgb(30_41_59/0.25)] backdrop-blur-xl">
      {/* =================================================
          MAIN NAVBAR
      ================================================= */}

      <div className="mx-auto flex h-16 max-w-screen-2xl items-center justify-between gap-2 px-3 sm:h-20 sm:gap-3 sm:px-6 lg:px-8">
        {/* =================================================
            LOGO
        ================================================= */}

        <Link to="/" className="group flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-lg shadow-indigo-600/30 transition duration-500 group-hover:rotate-[10deg] group-hover:scale-105">
            <HeartPulse size={23} strokeWidth={2.5} />
          </div>

          <div className="leading-none">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Health<span className="text-gradient">Saathi</span>
            </h1>

            <p className="mt-1 hidden text-[9px] font-medium uppercase tracking-[0.18em] text-slate-400 min-[400px]:block">
              Your Health Partner
            </p>
          </div>
        </Link>

        {/* =================================================
            LOCATION - DESKTOP
        ================================================= */}

{isShopper && (
        <button
          onClick={openLocationPicker}
          disabled={isDetectingLocation}
          title={location?.address || "Choose location"}
          className="hidden max-w-48 shrink-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-all duration-200 hover:bg-slate-50 xl:flex"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-50 to-cyan-50 text-indigo-600">
            <MapPin size={18} />
          </div>

          <div className="hidden min-w-0 2xl:block">
            <p className="text-[11px] font-medium text-slate-500">
              Deliver to
              {serviceStatus === "unavailable" && (
                <span className="ml-1 font-semibold text-red-600">· Not serviceable</span>
              )}
            </p>

            <p className="truncate text-sm font-semibold text-slate-800">
              {isDetectingLocation ? "Detecting location..." : location?.address || "Select your location"}
            </p>
          </div>

          <ChevronDown size={15} className="ml-auto shrink-0 text-slate-400" />
        </button>
)}
        {locationError && (
          <span role="status" className="sr-only">{locationError}</span>
        )}

        {/* =================================================
            DESKTOP NAVIGATION
        ================================================= */}

        <div className="hidden min-w-0 items-center gap-0.5 xl:flex 2xl:gap-1">
          {mainLinks.filter((link) => !link.menuOnly).map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `${navLinkClass} ${isActive ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white! shadow-md shadow-indigo-600/25" : ""}`
              }
            >
              {label}
            </NavLink>
          ))}
        </div>

        {/* =================================================
            RIGHT SIDE
        ================================================= */}

        <div className="hidden shrink-0 items-center gap-2 xl:flex 2xl:gap-3">
{isShopper && (
          <NavLink
            to="/cart"
            aria-label={`Shopping cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            className={({ isActive }) =>
              `relative flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-blue-50 ${
                isActive ? "bg-blue-50 text-blue-800" : "text-slate-600"
              }`
            }
          >
            <ShoppingBag size={20} />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </NavLink>
)}

          <LanguageSwitcher />

          <ThemeToggle />

          <NotificationBell />

          {/* =================================================
              PROFILE
          ================================================= */}

          {user ? (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={isProfileOpen}
                aria-label="Account menu"
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className={`group flex items-center gap-2 rounded-full border bg-white py-1 pl-1 pr-2 shadow-sm transition-all duration-200 hover:border-indigo-200 hover:shadow-md 2xl:pr-3 ${
                  isProfileOpen ? "account-chip-open border-indigo-300 ring-4 ring-indigo-50" : "border-slate-200"
                }`}
              >
                <span className="relative shrink-0">
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                  <span className="account-dot absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" aria-hidden="true" />
                </span>

                <span className="hidden min-w-0 text-left leading-tight 2xl:block">
                  <span className="block max-w-28 truncate text-sm font-semibold text-slate-800">
                    {displayName.split(" ")[0]}
                  </span>
                  <span className="block text-[11px] font-medium text-slate-500">{getRoleName()}</span>
                </span>

                <ChevronDown
                  size={14}
                  strokeWidth={2.5}
                  className={`shrink-0 text-slate-400 transition-transform duration-200 group-hover:text-indigo-500 ${
                    isProfileOpen ? "rotate-180 text-indigo-500" : ""
                  }`}
                />
              </button>

              {/* PROFILE DROPDOWN */}

              {isProfileOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-[3.6rem] z-50 flex max-h-[calc(100vh-6rem)] origin-top-right flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/15 ring-1 ring-black/5 animate-fade-up [animation-duration:0.25s] ${isWideMenu ? "w-[34rem]" : "w-72"}`}
                >
                  {/* Header */}
                  <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 px-5 py-4">
                    <img src={avatarUrl} alt="" className="h-12 w-12 rounded-full object-cover ring-2 ring-white shadow" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                      {user.email && <p className="truncate text-xs text-slate-500">{user.email}</p>}
                      <span className="mt-1 inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">{getRoleName()}</span>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
                    >
                      View profile
                    </Link>
                  </div>

                  {/* Groups */}
                  <div className={`grid flex-1 gap-x-2 overflow-y-auto p-3 ${isWideMenu ? "grid-cols-2" : "grid-cols-1"}`}>
                    {profileGroups.map((group, index) => (
                      <div key={group.title} className={isWideMenu && index === profileGroups.length - 1 && profileGroups.length % 2 ? "col-span-2 mt-1 border-t border-slate-100 pt-2" : ""}>
                        <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group.title}</p>
                        <div className={isWideMenu && index === profileGroups.length - 1 && profileGroups.length % 2 ? "grid grid-cols-2 gap-x-2" : ""}>
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            return (
                              <NavLink
                                key={item.href}
                                to={item.href}
                                role="menuitem"
                                onClick={() => setIsProfileOpen(false)}
                                className={({ isActive }) =>
                                  `group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                                    isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-700 hover:bg-slate-50 hover:text-indigo-700"
                                  }`
                                }
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-indigo-100 group-hover:text-indigo-600">
                                  <Icon size={16} />
                                </span>
                                {item.name}
                              </NavLink>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
                    <Link
                      to="/help"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-600 transition hover:text-indigo-700"
                    >
                      <LifeBuoy size={16} /> Help & support
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileOpen(false);
                        logout();
                      }}
                      className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut size={16} /> Log out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* =================================================
               GUEST
            ================================================= */

            <Link
              to="/login"
              className="flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
            >
              Login
            </Link>
          )}
        </div>

        {/* =================================================
            MOBILE BUTTONS
        ================================================= */}

        <div className="flex items-center gap-0.5 sm:gap-2 xl:hidden">
{isShopper && (
          <NavLink
            to="/cart"
            aria-label={`Shopping cart, ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            className={({ isActive }) =>
              `relative flex h-10 w-10 items-center justify-center rounded-xl transition hover:bg-blue-50 ${
                isActive ? "bg-blue-50 text-blue-800" : "text-slate-600"
              }`
            }
          >
            <ShoppingBag size={19} />
            {itemCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-700 px-1 text-[9px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </NavLink>
)}

          {/* Mobile Location */}

{isShopper && (
          <button
            onClick={openLocationPicker}
            disabled={isDetectingLocation}
            className="hidden h-10 w-10 items-center justify-center rounded-xl text-blue-600 transition-all duration-200 hover:bg-blue-50 sm:flex"
            aria-label="Choose location"
          >
            <Navigation size={20} />
          </button>
)}

          <ThemeToggle />
          <NotificationBell />

          {/* Menu */}

          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 transition-all duration-200 hover:bg-slate-100"
            aria-label="Toggle menu"
          >
            {isMenuOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>

      {/* =================================================
          LOCATION ERROR
      ================================================= */}

      {locationError && (
        <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-center text-xs font-medium text-red-600">
          {locationError}
        </div>
      )}

      {/* =================================================
          MOBILE MENU
      ================================================= */}

      {isMenuOpen && (
        <div className="border-t border-slate-100 bg-white/95 px-4 pb-5 pt-4 shadow-lg backdrop-blur-xl animate-fade-up [animation-duration:0.35s] xl:hidden">
          <LanguageSwitcher className="mb-3 w-full" />
          {/* Mobile Location Card */}

{isShopper && (
          <button
            onClick={openLocationPicker}
            className="mb-3 flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-50 to-cyan-50 text-indigo-600">
              <MapPin size={19} />
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Deliver to
              </p>

              <p className="truncate text-sm font-semibold text-slate-800">
                {isDetectingLocation ? "Detecting location..." : location?.address || "Select your location"}
              </p>
            </div>

            <ChevronDown size={16} className="ml-auto text-slate-400" />
          </button>
)}

          {/* Main Navigation */}

          <div className="flex flex-col gap-1">
            {mainLinks.map(({ to, label, end, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setIsMenuOpen(false)}
                className={({ isActive }) =>
                  `${mobileNavLinkClass} ${isActive ? "rounded-full bg-gradient-to-r from-indigo-50 to-cyan-50 px-4 font-bold text-indigo-700" : ""}`
                }
              >
                {Icon && <Icon size={17} />}
                {label}
              </NavLink>
            ))}
          </div>

          {/* =================================================
              MOBILE USER
          ================================================= */}

          {user ? (
            <div className="mt-4 border-t border-slate-100 pt-4">
              {/* User Info */}

              <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-11 w-11 rounded-full object-cover"
                />

                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {displayName}
                  </p>

                  <p className="text-xs text-slate-500">{getRoleName()}</p>
                </div>
              </div>

              {/* Profile Menu */}

              <div className="flex flex-col gap-3">
                {profileGroups.map((group) => (
                  <div key={group.title}>
                    <p className="px-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group.title}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.href}
                            to={item.href}
                            onClick={() => setIsMenuOpen(false)}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                                isActive ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                              }`
                            }
                          >
                            <Icon size={16} className="shrink-0" />
                            <span className="truncate">{item.name}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Logout */}

              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  logout();
                }}
                className="mt-3 flex w-full items-center gap-3 rounded-xl border-t border-slate-100 px-4 py-3 text-sm font-medium text-red-500 transition-all duration-200 hover:bg-red-50"
              >
                <LogOut size={17} />
                Logout
              </button>
            </div>
          ) : (
            /* =================================================
               MOBILE GUEST
            ================================================= */

            <div className="mt-4 border-t border-slate-100 pt-4">
              <Link
                to="/login"
                onClick={() => setIsMenuOpen(false)}
                className="block w-full rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 py-3 text-center text-sm font-bold text-white shadow-lg transition-all duration-300 hover:shadow-xl active:scale-[0.98]"
              >
                Login
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
