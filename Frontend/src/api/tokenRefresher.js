// Access tokens last about 15 minutes. AuthContext registers a function here that swaps the
// refresh token for a new access token; api/client.js calls it when a request gets a 401.
// (Kept apart from client.js so tests that mock the client still load the auth context.)
let refresher = null;

export const setTokenRefresher = (next) => {
  refresher = next;
};

export const getTokenRefresher = () => refresher;
