/**
 * THE PRODUCT'S OWN LIMITS, ON A STAND THAT KEEPS THEM.
 *
 * Every other spec runs on a stand whose server widens each request limit (`ADMINIUM_RATE_LIMIT_SCALE`, 50 by default:
 * `stand.mjs`), so none waits out a person's minute. This one runs only on a stand started with
 * `CRM_STAND_RATE_SCALE=1` (`npm run e2e:limits`, a step of its own in `contract.yml`), and proves what a real install
 * holds: a signed-in person's 300 requests a minute, and the sign-ins from one address refused once spent, with the
 * moment they open again. On a widened stand it says so and does nothing.
 */
import { expect, test } from "./fixtures.ts";
import { readState } from "./stand.mjs";

const unscaled = (): boolean => (readState()?.rateScale ?? 1) === 1;

test("a signed-in person has the product's 300 requests a minute", async ({ api }) => {
  test.skip(!unscaled(), "the stand widens its limits: run `npm run e2e:limits`");
  const dana = await api("dana");
  const res = await dana.get("/api/v1/me/prefs");
  expect(res.status()).toBe(200);
  expect(Number(res.headers()["x-ratelimit-limit"])).toBe(300);
  expect(Number(res.headers()["x-ratelimit-remaining"])).toBeLessThan(300);
});

test("sign-ins from one address are refused once spent, saying when they open again", async ({ playwright, stand }) => {
  test.skip(!unscaled(), "the stand widens its limits: run `npm run e2e:limits`");
  const request = await playwright.request.newContext({ baseURL: stand.url });
  let refused: { status: number; resetAt: string | undefined } | null = null;
  // Wrong passwords for a sample person: each one counts, none signs anybody in.
  for (let i = 0; i < 12 && refused === null; i += 1) {
    const res = await request.post("/api/v1/auth/login", { data: { email: stand.people["dana"]!.email, password: `not-the-password-${String(i)}` } });
    if (res.status() === 429) refused = { status: 429, resetAt: ((await res.json()) as { error?: { details?: { resetAt?: string } } }).error?.details?.resetAt };
    else expect(res.status(), `try ${String(i + 1)}`).toBe(401);
  }
  expect(refused, "no 429 within twelve sign-ins").not.toBeNull();
  // When they open again, by the server's own clock (the stand runs on the sample's day, from `startedAt`): soon after.
  const opens = Date.parse(refused!.resetAt ?? "");
  const started = stand.startedAt === null ? Date.now() - 3_600_000 : Date.parse(stand.startedAt);
  expect(opens, `resetAt ${String(refused!.resetAt)}`).toBeGreaterThan(started);
  expect(opens - started).toBeLessThan(24 * 3_600_000);
  await request.dispose();
});
