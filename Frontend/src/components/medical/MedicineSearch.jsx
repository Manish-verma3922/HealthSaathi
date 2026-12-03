import VoiceSearchButton from "../VoiceSearchButton";

const MedicineSearch = ({ searchTerm, setSearchTerm, onSearch }) => {
  return (
    <div className="w-full">

      <div className="relative">

        {/* Search Icon */}
        <div className="absolute inset-y-0 left-0 flex items-center pl-5 pointer-events-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-5 h-5 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m21 21-4.35-4.35m1.35-5.65a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
            />
          </svg>
        </div>

        {/* Input */}
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onSearch();
            }
          }}
          aria-label="Search medicines"
          placeholder="Search medicines, brands or health products..."
          className="w-full h-14 pl-14 pr-44 rounded-2xl border border-gray-200 bg-white text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
        />

        {/* Speak to search */}
        <VoiceSearchButton className="absolute right-28 top-2" onResult={setSearchTerm} />

        {/* Search Button */}
        <button
          type="button"
          onClick={onSearch}
          className="absolute right-2 top-2 h-10 px-5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold transition"
        >
          Search
        </button>

      </div>

      {/* Search Hint */}
      <p className="text-xs text-gray-400 mt-2 ml-2">
        Search by medicine name, brand or problem — in English or Hindi (e.g. "बुखार की दवा")
      </p>

    </div>
  );
};

export default MedicineSearch;