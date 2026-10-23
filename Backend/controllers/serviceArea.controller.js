import { getCoordinates } from "../utils/geo.js";
import { findServiceArea, getActiveAreas, publicArea } from "../utils/serviceArea.js";

export const listServiceAreas = async (_req, res, next) => {
  try {
    const areas = await getActiveAreas();
    return res.json({ count: areas.length, serviceAreas: areas.map(publicArea) });
  } catch (error) {
    return next(error);
  }
};

export const checkServiceArea = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (!coordinates) {
      return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    }
    const area = await findServiceArea(coordinates);
    const areas = await getActiveAreas();
    return res.json({
      available: Boolean(area),
      serviceArea: publicArea(area),
      serviceAreas: areas.map(publicArea),
    });
  } catch (error) {
    return next(error);
  }
};
