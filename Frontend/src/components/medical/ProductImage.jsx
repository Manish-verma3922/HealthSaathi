import { useState } from "react";
import { Pill } from "lucide-react";

// A product photo that falls back to a neat pill tile when the image is missing or broken.
const ProductImage = ({ src, alt = "", className = "", iconSize = 22 }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <span role={alt ? "img" : undefined} aria-label={alt || undefined} className={`flex items-center justify-center bg-gradient-to-br from-emerald-50 to-cyan-50 text-emerald-600 ${className}`}>
        <Pill size={iconSize} />
      </span>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailedSrc(src)} className={`object-cover ${className}`} />;
};

export default ProductImage;
