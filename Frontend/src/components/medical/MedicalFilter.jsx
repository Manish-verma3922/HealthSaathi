const MedicalFilter = ({
  categories,
  selectedCategory,
  setSelectedCategory,
  maxPrice,
  setMaxPrice,
  maxDistance,
  setMaxDistance,
  locationAvailable,
  inStockOnly,
  setInStockOnly,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">

      {/* Header */}
      <div className="flex items-center justify-between mb-5">

        <h3 className="text-lg font-bold text-gray-900">
          Filters
        </h3>

        <button
          onClick={() => {
            setSelectedCategory("All");
            setMaxPrice(1000);
            setMaxDistance("any");
            setInStockOnly(false);
          }}
          className="text-xs text-blue-600 hover:text-blue-700 font-semibold"
        >
          Reset
        </button>

      </div>

      {/* Categories */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          Categories
        </h4>

        <div className="space-y-2">

          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition ${
                selectedCategory === category
                  ? "bg-blue-50 text-blue-700 font-semibold"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {category}
            </button>
          ))}

        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-gray-100 my-6"></div>

      {/* Price */}
      <div>
        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          Maximum Price
        </h4>

        <div className="flex items-center justify-between mb-2">

          <span className="text-xs text-gray-400">
            ₹0
          </span>

          <span className="text-sm font-bold text-blue-600">
            ₹{maxPrice}
          </span>

        </div>

        <input
          type="range"
          min="0"
          max="2000"
          step="50"
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-blue-600"
        />

      </div>

      {/* Divider */}
      <div className="border-t border-gray-100 my-6"></div>

      {/* Availability */}
      <div>

        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          Availability
        </h4>

        <label className="flex items-center gap-3 cursor-pointer">

          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />

          <span className="text-sm text-gray-600">
            In Stock Only
          </span>

        </label>

      </div>

      {/* Nearby Stores */}
      <div className="border-t border-gray-100 my-6"></div>

      <div>

        <h4 className="text-sm font-semibold text-gray-700 mb-3">
          Store Distance
        </h4>

        <div className="space-y-2 text-sm text-gray-600">

          <label className="flex items-center gap-3">
            <input
              type="radio"
              name="distance"
              value="5"
              checked={maxDistance === "5"}
              disabled={!locationAvailable}
              onChange={(event) => setMaxDistance(event.target.value)}
              className="accent-blue-600"
            />
            Within 5 km
          </label>

          <label className="flex items-center gap-3">
            <input
              type="radio"
              name="distance"
              value="10"
              checked={maxDistance === "10"}
              disabled={!locationAvailable}
              onChange={(event) => setMaxDistance(event.target.value)}
              className="accent-blue-600"
            />
            Within 10 km
          </label>

          <label className="flex items-center gap-3">
            <input
              type="radio"
              name="distance"
              value="any"
              checked={maxDistance === "any"}
              onChange={(event) => setMaxDistance(event.target.value)}
              className="accent-blue-600"
            />
            Any Distance
          </label>

        </div>
        {!locationAvailable && (
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Enable device location to filter by pharmacy distance.
          </p>
        )}

      </div>

    </div>
  );
};

export default MedicalFilter;