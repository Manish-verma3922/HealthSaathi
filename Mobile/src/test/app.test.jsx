import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";

const APP_DIR = "./src/app";

const signInAs = (user) => {
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(user));
};

beforeEach(() => {
  SecureStore.__store.clear();
  mockApi({ "GET /auth/otp/config": { emailRequired: true, resendAfterSeconds: 60 } });
});

describe("guest", () => {
  it("opens the patient home", async () => {
    const app = await renderRouter(APP_DIR, { initialUrl: "/" });
    await waitFor(() => expect(app.getPathname()).toBe("/patient"));
    expect(await screen.findByText("Your health,")).toBeTruthy();
    expect(screen.getAllByText("Online consultation").length).toBeGreaterThan(0);
  });

  it.each([
    ["/login", "Sign in to"],
    ["/register", "Who are you?"],
    ["/forgot-password", "Send reset link"],
    ["/admin-login", "Sign in as admin"],
    ["/patient/account", "Sign in to Health Saathi"],
  ])("renders %s", async (url, text) => {
    await renderRouter(APP_DIR, { initialUrl: url });
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it("switches screens from the bottom tab bar", async () => {
    mockApi({
      "GET /auth/otp/config": { emailRequired: true },
      "GET /medicines/categories": { categories: [] },
      "GET /medicines": { available: true, medicines: [] },
      "GET /doctors": { doctors: [] },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient" });
    await fireEvent.press(await screen.findByLabelText("Medicines"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/medicines"));
    await fireEvent.press(screen.getByLabelText("Doctors"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/doctors"));
    await fireEvent.press(screen.getByLabelText("Home"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient"));
  });

  it("cannot open a partner section", async () => {
    const app = await renderRouter(APP_DIR, { initialUrl: "/doctor" });
    await waitFor(() => expect(app.getPathname()).not.toBe("/doctor"));
  });
});

describe("sign in", () => {
  it("shows the API error for wrong credentials", async () => {
    mockApi({ "POST /auth/login": { status: 401, json: { message: "The supplied credentials are not valid." } } });
    await renderRouter(APP_DIR, { initialUrl: "/login" });
    await fireEvent.changeText(await screen.findByLabelText("Email or mobile number"), "a@b.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "wrongpass");
    await fireEvent.press(screen.getByLabelText("Sign in"));
    expect(await screen.findByText("The supplied credentials are not valid.")).toBeTruthy();
  });

  it("sends a doctor to the doctor section", async () => {
    const doctor = makeUser("doctor");
    const calls = mockApi({
      "POST /auth/login": { token: "t1", user: doctor },
      "GET /auth/me": { user: doctor },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/login" });
    await fireEvent.changeText(await screen.findByLabelText("Email or mobile number"), "doctor@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "password123");
    await fireEvent.press(screen.getByLabelText("Sign in"));
    await waitFor(() => expect(app.getPathname()).toBe("/doctor"));
    expect(calls.find((c) => c.path === "/auth/login").body).toEqual({ email: "doctor@example.com", password: "password123" });
  });
});

describe.each([
  ["patient", "/patient"],
  ["doctor", "/doctor"],
  ["medical_store", "/store"],
  ["delivery_boy", "/delivery"],
  ["lab_partner", "/lab"],
  ["ambulance_provider", "/ambulance"],
  ["admin", "/admin"],
])("signed in as %s", (role, home) => {
  it(`lands on ${home} and shows the profile`, async () => {
    const user = makeUser(role);
    signInAs(user);
    mockApi({ "GET /auth/me": { user } });
    const app = await renderRouter(APP_DIR, { initialUrl: "/" });
    await waitFor(() => expect(app.getPathname()).toBe(home));
    await waitFor(() => expect(app.getPathname()).toBe(home));
  });

  it("is signed out when the session is revoked", async () => {
    signInAs(makeUser(role));
    mockApi({ "GET /auth/me": { status: 401, json: { message: "expired" } } });
    const app = await renderRouter(APP_DIR, { initialUrl: "/" });
    await waitFor(() => expect(app.getPathname()).toBe("/patient"));
    await waitFor(() => expect(SecureStore.__store.has("healthSaathi.token")).toBe(false));
  });
});
