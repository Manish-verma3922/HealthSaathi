import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import { getRoute } from "./routing.js";

// A rider position older than this is shown as "last known" rather than live.
const LIVE_WINDOW_MS = 2 * 60 * 1000;

const point = (place) =>
  Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude)
    ? { latitude: place.latitude, longitude: place.longitude }
    : null;

// Map data for one order: store, destination, delivery partner and the road
// route still to travel. Expects `pharmacy` and `deliveryPartner` populated.
export const buildTracking = async (order) => {
  const store = point(order.pharmacy);
  const destination = point(order.delivery?.destination);

  let rider = null;
  if (order.deliveryPartner && ["assigned", "picked_up"].includes(order.status)) {
    const profile = await DeliveryBoyProfile.findOne({ user: order.deliveryPartner._id })
      .select("currentLocation vehicleType vehicleNumber")
      .lean();
    const location = point(profile?.currentLocation);
    const updatedAt = profile?.currentLocation?.updatedAt ?? null;
    rider = {
      name: order.deliveryPartner.fullName,
      mobile: order.deliveryPartner.mobile,
      vehicle: profile ? `${profile.vehicleType} · ${profile.vehicleNumber}` : "",
      location,
      updatedAt,
      isLive: Boolean(updatedAt && Date.now() - new Date(updatedAt).getTime() < LIVE_WINDOW_MS),
    };
  }

  // Remaining legs: rider → store → destination before pickup, rider → destination after.
  let stops = [];
  if (order.status === "assigned" && rider?.location) stops = [rider.location, store, destination];
  else if (order.status === "picked_up" && rider?.location) stops = [rider.location, destination];
  else if (["requested", "accepted", "assigned", "picked_up"].includes(order.status)) stops = [store, destination];

  return {
    status: order.status,
    store: store && { ...store, name: order.pharmacy.name, address: order.pharmacy.address, phone: order.pharmacy.phone || "" },
    destination: destination && {
      ...destination,
      label: order.delivery.mode === "station"
        ? `Station handover · Train ${order.delivery.trainNumber}, coach ${order.delivery.coachNumber}`
        : order.delivery.address,
    },
    rider,
    route: stops.length ? await getRoute(stops) : null,
  };
};
