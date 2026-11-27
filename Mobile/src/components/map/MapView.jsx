import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { palette, radius } from "@/theme";

// OpenStreetMap + Leaflet in a WebView — the same free map the website uses (no API key).
// markers: [{ latitude, longitude, label, color }]; route: [[lat, lng], …]
// The page is built once; later marker/route changes are sent in, so the map doesn't flash.
const LEAFLET = "https://unpkg.com/leaflet@1.9.4/dist";

const page = `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${LEAFLET}/leaflet.css">
<style>html,body,#map{margin:0;height:100%;background:#e2e8f0}
.pin{width:18px;height:18px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)}</style>
</head><body><div id="map"></div>
<script src="${LEAFLET}/leaflet.js"></script>
<script>
  var map = L.map('map', { zoomControl: false, attributionControl: true }).setView([22.5, 78.9], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  var layer = L.layerGroup().addTo(map);
  window.draw = function (data) {
    layer.clearLayers();
    var bounds = [];
    (data.markers || []).forEach(function (m) {
      var icon = L.divIcon({ className: '', html: '<div class="pin" style="background:' + (m.color || '#4f46e5') + '"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
      var marker = L.marker([m.latitude, m.longitude], { icon: icon }).addTo(layer);
      if (m.label) marker.bindTooltip(m.label, { direction: 'top', offset: [0, -8] });
      bounds.push([m.latitude, m.longitude]);
    });
    if (data.route && data.route.length > 1) {
      L.polyline(data.route, { color: '#4f46e5', weight: 5, opacity: 0.85 }).addTo(layer);
      bounds = bounds.concat(data.route);
    }
    if (bounds.length === 1) map.setView(bounds[0], 15);
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [36, 36] });
  };
  window.ReactNativeWebView && window.ReactNativeWebView.postMessage('ready');
</script></body></html>`;

const MapView = ({ markers = [], route = null, height = 240, style }) => {
  const webRef = useRef(null);
  const ready = useRef(false);
  const payload = useMemo(() => JSON.stringify({
    markers: markers.filter((m) => Number.isFinite(m?.latitude) && Number.isFinite(m?.longitude)),
    route,
  }), [markers, route]);

  const send = () => webRef.current?.injectJavaScript(`window.draw && window.draw(${payload}); true;`);
  useEffect(() => {
    if (ready.current) send();
    // `send` reads the latest payload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);

  return (
    <View style={[styles.wrap, { height }, style]} accessibilityLabel="Map">
      <WebView
        ref={webRef}
        source={{ html: page, baseUrl: "https://healthsaathi.local/" }}
        originWhitelist={["*"]}
        javaScriptEnabled
        scrollEnabled={false}
        onMessage={(event) => {
          if (event.nativeEvent.data === "ready") {
            ready.current = true;
            send();
          }
        }}
        style={styles.web}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { overflow: "hidden", borderRadius: radius.xl, backgroundColor: palette.slate[200] },
  web: { flex: 1, backgroundColor: "transparent" },
});

export default MapView;
