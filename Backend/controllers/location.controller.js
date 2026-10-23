import { reverseGeocode, searchPlaces } from "../utils/geocoder.js";
import { getCoordinates } from "../utils/geo.js";

const serviceUnavailable = (res) =>
  res.status(502).json({ message: "The location service is unavailable right now. Please try again shortly." });

export const getPlaceForCoordinates = async (req, res) => {
  const coordinates = getCoordinates(req.query);
  if (!coordinates) {
    return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
  }
  try {
    const place = await reverseGeocode(coordinates);
    return res.json({ place });
  } catch (error) {
    console.error("Reverse geocoding failed:", error.message);
    return serviceUnavailable(res);
  }
};

export const searchLocations = async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim().replace(/\s+/g, " ") : "";
  if (query.length < 3 || query.length > 100) {
    return res.status(400).json({ message: "Enter a pincode, area or city (3 to 100 characters)." });
  }
  try {
    const places = await searchPlaces(query);
    return res.json({ count: places.length, places });
  } catch (error) {
    console.error("Location search failed:", error.message);
    return serviceUnavailable(res);
  }
};
