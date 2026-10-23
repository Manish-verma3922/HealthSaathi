// Verifies Firebase Authentication ID tokens without the Admin SDK or any secret:
// tokens are RS256-signed by Google, so checking them only needs Google's public
// certificates and the Firebase project id (FIREBASE_PROJECT_ID).
// See https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
import jwt from "jsonwebtoken";

const CERTS_URL = () =>
  process.env.FIREBASE_CERTS_URL || "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cache = { certs: null, expiresAt: 0 };

const loadCerts = async () => {
  if (cache.certs && Date.now() < cache.expiresAt) return cache.certs;
  const response = await fetch(CERTS_URL(), { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Could not load Google certificates (${response.status})`);
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("cache-control") || "")?.[1] || 3600);
  cache = { certs: await response.json(), expiresAt: Date.now() + maxAge * 1000 };
  return cache.certs;
};

export const isFirebaseConfigured = () => Boolean(process.env.FIREBASE_PROJECT_ID);

// Returns the token's claims (including phone_number) or throws if it is not a
// valid, current ID token for our Firebase project.
export const verifyFirebaseIdToken = async (idToken) => {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const decoded = jwt.decode(String(idToken || ""), { complete: true });
  if (!decoded?.header?.kid) throw new Error("Malformed ID token.");
  let certs = await loadCerts();
  // Google rotates keys; refresh once if the key id is new to us.
  if (!certs[decoded.header.kid]) {
    cache.expiresAt = 0;
    certs = await loadCerts();
  }
  const cert = certs[decoded.header.kid];
  if (!cert) throw new Error("ID token was signed with an unknown key.");
  const claims = jwt.verify(idToken, cert, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });
  if (!claims.sub || (claims.auth_time && claims.auth_time * 1000 > Date.now() + 60_000)) {
    throw new Error("ID token has invalid subject or auth time.");
  }
  return claims;
};

// Test hook: forget cached certificates.
export const clearFirebaseCertCache = () => {
  cache = { certs: null, expiresAt: 0 };
};
