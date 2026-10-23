// Great-circle distance in kilometres between two { latitude, longitude } points.
export const distanceInKm = (first, second) => {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(first.latitude)) *
      Math.cos(radians(second.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

// Reads optional ?latitude=&longitude= query parameters.
// Returns null when absent, false when present but invalid.
export const getCoordinates = (query) => {
  if (query.latitude === undefined && query.longitude === undefined) return null;
  const latitude = Number(query.latitude);
  const longitude = Number(query.longitude);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) return false;
  return { latitude, longitude };
};

// Distance from the visitor to a located record, or null when either side has no GPS.
export const distanceFrom = (coordinates, place) =>
  coordinates && Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude)
    ? Number(distanceInKm(coordinates, place).toFixed(1))
    : null;
