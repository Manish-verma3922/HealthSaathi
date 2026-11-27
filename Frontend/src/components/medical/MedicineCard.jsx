import { Link } from "react-router-dom";
import ProductImage from "./ProductImage";

const MedicineCard = ({ medicine, onAddToCart }) => {
  return (
    <div className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-900/10">
      
      {/* Medicine Image Section */}
      <div className="relative h-52 bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center overflow-hidden">
        
        {/* Stock Badge */}
        {medicine.inStock && (
          <span className="absolute top-4 right-4 z-10 bg-green-100 text-green-700 text-xs font-semibold px-3 py-1.5 rounded-full">
            ✓ In Stock
          </span>
        )}

        {/* Prescription Badge */}
        {medicine.prescriptionRequired && (
          <span className="absolute top-4 left-4 z-10 bg-orange-100 text-orange-700 text-xs font-semibold px-3 py-1.5 rounded-full">
            Prescription
          </span>
        )}

        <ProductImage
          src={medicine.image}
          alt={medicine.name}
          className="h-36 w-36 rounded-2xl transition-transform duration-300 group-hover:scale-110"
          iconSize={44}
        />
      </div>

      {/* Medicine Information */}
      <div className="p-5">

        {/* Category */}
        <p className="text-xs font-medium text-blue-600 uppercase tracking-wide mb-1">
          {medicine.category}
        </p>

        {/* Medicine Name */}
        <h3 className="text-lg font-bold text-gray-900 line-clamp-1">
          <Link
            to={`/medicines/${medicine.id}`}
            className="hover:text-blue-700"
          >
            {medicine.name}
          </Link>
        </h3>

        {/* Brand */}
        <p className="text-sm text-gray-500 mt-1">
          {medicine.brand}
        </p>

        {/* Rating */}
        <div className="flex items-center gap-2 mt-3">
          <div className="flex items-center gap-1 bg-yellow-50 px-2 py-1 rounded-lg">
            <span className="text-yellow-500">★</span>

            <span className="text-sm font-semibold text-gray-700">
              {medicine.rating}
            </span>
          </div>

          <span className="text-xs text-gray-400">
            ({medicine.reviews} reviews)
          </span>
        </div>

        {/* Price */}
        <div className="mt-4">
          <p className="text-xs text-gray-400">
            Price
          </p>

          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-blue-600">
              ₹{medicine.price}
            </span>

            {medicine.originalPrice && (
              <span className="text-sm text-gray-400 line-through">
                ₹{medicine.originalPrice}
              </span>
            )}
          </div>
        </div>

        {/* Store Information */}
        <div className="mt-4 p-3 bg-gray-50 rounded-xl">

          <div className="flex items-center gap-2">
            <span className="text-lg">🏪</span>

            <div>
              <p className="text-sm font-semibold text-gray-800">
                {medicine.storeName}
              </p>

              <p className="text-xs text-gray-500">
                📍 {medicine.distance === null || medicine.distance === undefined
                  ? "Distance unavailable"
                  : `Approx. ${medicine.distance} km away`}
              </p>
            </div>
          </div>

          <Link
            to={`/medicines/${medicine.id}`}
            className="mt-3 inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900"
          >
            View product details
          </Link>

        </div>

        {/* Add To Cart */}
        <button
          onClick={() => onAddToCart(medicine)}
          disabled={!medicine.inStock}
          className={`w-full mt-4 py-3 rounded-xl font-semibold transition-all duration-200 ${
            medicine.inStock
              ? "bg-blue-700 hover:bg-blue-800 text-white hover:shadow-lg"
              : "bg-gray-100 text-gray-400 cursor-not-allowed"
          }`}
        >
          {medicine.inStock ? "Add to Cart" : "Out of Stock"}
        </button>

      </div>
    </div>
  );
};

export default MedicineCard;