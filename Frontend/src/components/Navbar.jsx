import { useState } from "react";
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
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useCart } from "../context/useCart.js";
import { useAuth } from "../context/useAuth.js";
import { useLocation } from "../context/useLocation.js";
import { avatarFor } from "../utils/profileImage.js";
import NotificationBell from "./NotificationBell.jsx";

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

  const profileMenus = {
    patient: [
      { name: "My Profile", icon: User, href: "/profile" },
      { name: "My Appointments", icon: CalendarDays, href: "/my-appointments" },
      { name: "My Orders", icon: ShoppingBag, href: "/my-orders" },
      { name: "Health Records", icon: ClipboardList, href: "/health-records" },
      { name: "My Family", icon: Users, href: "/family" },
      { name: "Lab Bookings", icon: FlaskConical, href: "/lab-bookings" },
      { name: "Ambulance", icon: Siren, href: "/ambulance" },
      { name: "AI Assistant", icon: Bot, href: "/ai-assistant" },
    ],
    doctor: [
      { name: "Doctor Dashboard", icon: CalendarDays, href: "/doctor" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    medical_store: [
      { name: "Store Orders", icon: Store, href: "/store/orders" },
      { name: "Inventory", icon: Pill, href: "/store/inventory" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    delivery_boy: [
      { name: "Delivery Dashboard", icon: Bike, href: "/delivery" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    ambulance_provider: [
      { name: "Ambulance Dashboard", icon: Siren, href: "/ambulance-partner" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    lab_partner: [
      { name: "Lab Dashboard", icon: FlaskConical, href: "/lab/dashboard" },
      { name: "Earnings", icon: Wallet, href: "/earnings" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
    admin: [
      { name: "Admin Panel", icon: ShieldCheck, href: "/admin" },
      { name: "My Profile", icon: User, href: "/profile" },
    ],
  };
  // Patients and visitors shop for care; doctors, stores, riders and admins see their work areas.
  const isShopper = role === "guest" || role === "patient";
  const shopperLinks = [
    { to: "/", label: "Home", end: true },
    { to: "/doctors", label: "Doctors" },
    { to: "/medicines", label: "Medicines" },
    { to: "/lab-tests", label: "Lab Tests" },
    { to: "/ambulance", label: "Ambulance", icon: Siren },
    { to: "/ai-assistant", label: "AI Assistant", icon: Bot },
    { to: "/about", label: "About", icon: Info },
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
    admin: [
      { to: "/admin", label: "Admin panel", icon: ShieldCheck },
    ],
  };
  const mainLinks = isShopper
    ? shopperLinks
    : [{ to: "/", label: "Home", end: true }, ...(partnerLinks[role] ?? []), { to: "/profile", label: "Profile", icon: User }];

  const getProfileMenu = () => profileMenus[role] ?? [{ name: "My Profile", icon: User, href: "/profile" }];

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
    "relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm 2xl:px-3.5 font-semibold text-slate-600 transition-all duration-300 hover:bg-indigo-50 hover:text-indigo-700";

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

      <div className="mx-auto flex h-20 max-w-screen-2xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* =================================================
            LOGO
        ================================================= */}

        <Link to="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-lg shadow-indigo-600/30 transition duration-500 group-hover:rotate-[10deg] group-hover:scale-105">
            <HeartPulse size={23} strokeWidth={2.5} />
          </div>

          <div className="leading-none">
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Health<span className="text-gradient">Saathi</span>
            </h1>

            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.18em] text-slate-400">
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
          className="hidden max-w-57.5 shrink-0 items-center gap-2 rounded-xl px-2 py-2 text-left transition-all duration-200 hover:bg-slate-50 xl:flex 2xl:px-3"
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
          {mainLinks.map(({ to, label, end, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `${navLinkClass} ${isActive ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white! shadow-md shadow-indigo-600/25" : ""}`
              }
            >
              {Icon && <Icon size={16} />}
              {label}
            </NavLink>
          ))}
        </div>

        {/* =================================================
            RIGHT SIDE
        ================================================= */}

        <div className="hidden shrink-0 items-center gap-3 xl:flex 2xl:gap-4">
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

          <NotificationBell />

          {/* =================================================
              PROFILE
          ================================================= */}

          {user ? (
            <div className="relative">
              <button
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-3 rounded-xl px-2 py-1.5 transition-all duration-200 hover:bg-slate-50"
              >
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-full border-2 border-slate-200 object-cover"
                />

                <div className="hidden text-left 2xl:block">
                  <p className="max-w-32 truncate text-sm font-semibold text-slate-800">
                    {displayName}
                  </p>

                  <p className="text-xs text-slate-500">{getRoleName()}</p>
                </div>

                <ChevronDown
                  size={16}
                  className={`text-slate-400 transition-transform duration-200 ${
                    isProfileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* PROFILE DROPDOWN */}

              {isProfileOpen && (
                <div className="absolute right-0 top-14 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl backdrop-blur-xl animate-fade-up [animation-duration:0.3s]">
                  {/* Header */}

                  <div className="border-b border-slate-100 bg-slate-50 px-4 py-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="h-11 w-11 rounded-full object-cover"
                      />

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {displayName}
                        </p>

                        <p className="text-xs text-slate-500">
                          {getRoleName()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Menu */}

                  <div className="p-2">
                    {getProfileMenu().map((item) => {
                      const Icon = item.icon;

                      return (
                        <Link
                          key={item.name}
                          to={item.href}
                          onClick={() => setIsProfileOpen(false)}
                          className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Icon size={17} />
                          {item.name}
                        </Link>
                      );
                    })}

                    {/* Logout */}

                    <button
                      onClick={() => {
                        setIsProfileOpen(false);
                        logout();
                      }}
                      className="mt-2 flex w-full items-center gap-3 rounded-xl border-t border-slate-100 px-3 py-3 text-sm font-medium text-red-500 transition-all duration-200 hover:bg-red-50"
                    >
                      <LogOut size={17} />
                      Logout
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

        <div className="flex items-center gap-2 xl:hidden">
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
            className="flex h-10 w-10 items-center justify-center rounded-xl text-blue-600 transition-all duration-200 hover:bg-blue-50"
            aria-label="Choose location"
          >
            <Navigation size={20} />
          </button>
)}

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

              <div className="flex flex-col gap-1">
                {getProfileMenu().map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.name}
                      to={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition-all duration-200 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Icon size={17} />
                      {item.name}
                    </Link>
                  );
                })}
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
