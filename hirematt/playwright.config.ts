import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 25000,
  expect: { timeout: 4500 },
  use: { baseURL: "http://localhost:8787" },
  webServer: {
    command: "npm start",
    url: "http://localhost:8787",
    reuseExistingServer: !process.env.CI,
  },
  reporter: "list",
});
