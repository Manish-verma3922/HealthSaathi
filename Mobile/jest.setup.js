// Test environment for the app: native-only modules are replaced with small fakes.
// Reanimated / Worklets: the official mocks (registered by expo-router/testing-library too).
// jest.resolver.js makes them load their JS builds, which work under Jest.
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
jest.mock("react-native-reanimated", () => require("react-native-reanimated/mock"));

// In-memory keystore so sign-in / sign-out can be tested.
jest.mock("expo-secure-store", () => {
  const store = new Map();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
  };
});

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

jest.mock("expo-font", () => ({
  useFonts: () => [true, null],
  isLoaded: () => true,
  loadAsync: () => Promise.resolve(),
}));

jest.mock("@react-native-masked-view/masked-view", () => {
  const { View } = require("react-native");
  const MaskedView = ({ children }) => <View>{children}</View>;
  return { __esModule: true, default: MaskedView };
});

jest.mock("@react-native-community/datetimepicker", () => {
  const { View } = require("react-native");
  const Picker = () => <View testID="date-picker" />;
  return { __esModule: true, default: Picker };
});

jest.mock("socket.io-client", () => ({
  io: () => ({ on: jest.fn(), off: jest.fn(), emit: jest.fn(), disconnect: jest.fn(), connected: false }),
}));

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

// Maps and payments render inside a WebView; in tests it is a plain view.
jest.mock("react-native-webview", () => {
  const { View } = require("react-native");
  const WebView = (props) => <View testID="webview" {...props} />;
  return { __esModule: true, WebView, default: WebView };
});

jest.mock("expo-task-manager", () => ({ defineTask: jest.fn(), isTaskRegisteredAsync: jest.fn(async () => false) }));

jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: "denied" })),
  requestBackgroundPermissionsAsync: jest.fn(async () => ({ status: "denied" })),
  hasStartedLocationUpdatesAsync: jest.fn(async () => false),
  startLocationUpdatesAsync: jest.fn(async () => {}),
  stopLocationUpdatesAsync: jest.fn(async () => {}),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  Accuracy: { Balanced: 3, High: 4 },
}));

// Speech recognition (voice search) has no native module in tests.
jest.mock("expo-speech-recognition", () => ({
  ExpoSpeechRecognitionModule: {
    isRecognitionAvailable: jest.fn(() => true),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  },
  useSpeechRecognitionEvent: jest.fn(),
}));

// Reading answers aloud: the native speech module is "installed" and every call is recorded.
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock("expo", () => ({
  ...jest.requireActual("expo"),
  requireOptionalNativeModule: jest.fn((name) => (name === "ExpoSpeech" ? {} : jest.requireActual("expo").requireOptionalNativeModule(name))),
}));
