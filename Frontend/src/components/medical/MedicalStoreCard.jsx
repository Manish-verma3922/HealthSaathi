const MedicalStoreCard = ({ store, onVisitStore }) => {
  return (
    <div className="group bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden">

      {/* Store Image */}
      <div className="relative h-48 bg-gradient-to-br from-blue-50 to-cyan-50 overflow-hidden">

        <img
          src={store.image}
          alt={store.storeName}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />

        {/* Open / Closed */}
        <div className="absolute top-4 left-4">
          <span className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {store.isOpen === null
              ? "Hours not verified"
              : store.isOpen
                ? "Open Now"
                : "Closed"}
          </span>
        </div>

        {/* Distance */}
        <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-3 py-1.5 rounded-full">
          <span className="text-xs font-semibold text-gray-700">
            📍 {store.distance === null || store.distance === undefined
              ? "Distance unavailable"
              : `Approx. ${store.distance} km`}
          </span>
        </div>

      </div>

      {/* Store Details */}
      <div className="p-5">

        {/* Store Name */}
        <h3 className="text-xl font-bold text-gray-900">
          {store.storeName}
        </h3>

        {/* Owner */}
        <p className="text-sm text-gray-500 mt-1">
          {store.ownerName}
        </p>

        {/* Rating */}
        <div className="flex items-center gap-2 mt-3">

          {store.reviews > 0 ? (
            <>
              <div className="flex items-center gap-1 rounded-lg bg-yellow-50 px-2 py-1">
                <span className="text-yellow-500">★</span>
                <span className="text-sm font-semibold text-gray-700">
                  {store.rating}
                </span>
              </div>
              <span className="text-xs text-gray-400">
                {store.reviews} reviews
              </span>
            </>
          ) : (
            <span className="text-xs text-gray-500">Ratings not verified</span>
          )}

        </div>

        {/* Address */}
        <div className="flex items-start gap-2 mt-4">

          <span className="text-blue-600">
            📍
          </span>

          <p className="text-sm text-gray-600 line-clamp-2">
            {store.address}
          </p>

        </div>

        {/* Medicine Count */}
        <div className="mt-4 bg-blue-50 rounded-xl p-3">

          <p className="text-xs text-blue-600">
            Medicines Available
          </p>

          <p className="text-lg font-bold text-blue-700">
            {store.totalMedicines === "Sample"
              ? "Sample listings"
              : typeof store.totalMedicines === "number"
                ? `${store.totalMedicines}+`
                : "Browse catalogue"}
          </p>

        </div>

        {/* Timing */}
        <div className="flex items-center justify-between mt-4">

          <div>
            <p className="text-xs text-gray-400">
              Opening Hours
            </p>

            <p className="text-sm font-semibold text-gray-700">
              {store.openingTime && store.closingTime
                ? `${store.openingTime} - ${store.closingTime}`
                : "Hours not verified"}
            </p>
          </div>

          <button
            onClick={() => onVisitStore(store)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-semibold transition"
          >
          Browse medicines →
          </button>

        </div>

      </div>
    </div>
  );
};

export default MedicalStoreCard;