/**
 * MedLoop browser end-to-end smoke suite.
 *
 * Drives the real web app (Vite dev or preview build) against the real API and MongoDB:
 *   A. Register → verify OTP → add medicine → request safe collection → partner schedules/handovers/receives
 *      → admin verifies outcome → consumer sees verified outcome and Impact Points.
 *   B. Pharmacy order with a prescription → pharmacist review blocks payment → approve → pay → pharmacy dispatch
 *      → delivery partner delivers with proof → consumer sees delivered order.
 *   C. Role guard: consumer cannot open the admin console.
 *   D. Scanner: a package without a readable expiry date never gets an invented expiry.
 *
 * Usage: node smoke.mjs   (BASE_URL=http://localhost:5173 by default)
 * Requires the API on http://localhost:8080 with demo mode enabled (demo accounts seeded).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:5173";
const ARTIFACTS = process.env.E2E_ARTIFACTS ?? path.resolve("artifacts");
fs.mkdirSync(ARTIFACTS, { recursive: true });

function findChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  if (fs.existsSync(cache)) {
    const dirs = fs.readdirSync(cache).filter((d) => d.startsWith("chromium-")).sort().reverse();
    for (const dir of dirs) {
      const candidate = path.join(cache, dir, "chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined; // fall back to Playwright's default browser resolution
}

const browser = await chromium.launch({ executablePath: findChromium(), headless: true });
const consoleErrors = [];
let stepCount = 0;

function log(message) {
  console.log(`  [${String(++stepCount).padStart(2, "0")}] ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

async function newSession(label, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`[${label}] ${msg.text().slice(0, 300)}`);
  });
  page.on("pageerror", (error) => consoleErrors.push(`[${label}] pageerror: ${String(error).slice(0, 300)}`));
  return { context, page };
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(ARTIFACTS, `${name}.png`), fullPage: false });
}

async function signIn(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.fill("#login-email", email);
  await page.fill("#login-password", password);
  await page.click("button[type=submit]");
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

async function openCollectionFromList(page, collectionId) {
  await page.goto(`${BASE_URL}/app/collections`, { waitUntil: "networkidle" });
  const link = page.locator(`a[href="/app/collections/${collectionId}"]`).first();
  await link.waitFor({ timeout: 15000 });
  await link.click();
  await page.waitForURL(`**/app/collections/${collectionId}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

const stamp = `${Date.now()}`.slice(-7);
const email = `e2e${stamp}@medloop.in`;
const phone = `9${String(Math.floor(100000000 + Math.random() * 800000000))}`;
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

try {
  // ------------------------------------------------------------------ Flow A: household + collection lifecycle
  console.log("\nFlow A — Registration, cabinet and the full safe collection lifecycle");
  const consumer = await newSession("consumer");
  let page = consumer.page;

  await page.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
  await page.fill("#register-name", "E2E Tester");
  await page.fill("#register-email", email);
  await page.fill("#register-phone", phone);
  await page.fill("#register-password", "Flow@1234");
  await page.fill("#register-confirm", "Flow@1234");
  await page.click("button[type=submit]");
  await page.waitForURL("**/verify-otp", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  const otp = (await page.locator("span.tabular.font-semibold").first().innerText()).trim();
  assert(/^\d{6}$/.test(otp), `expected a 6-digit demo OTP, got "${otp}"`);
  await page.fill("#otp-code", otp);
  await page.click("button:has-text('Verify number')");
  await page.waitForURL("**/app", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  log(`registered ${email}, verified OTP, landed on dashboard`);

  // Add medicine
  await page.goto(`${BASE_URL}/app/medicines/new`, { waitUntil: "networkidle" });
  await page.fill("#add-medicine-name", "E2E Dolo 650");
  await page.fill("#add-medicine-strength", "650 mg");
  await page.fill("#add-medicine-expiry", "2027-12");
  await page.fill("#add-medicine-quantity", "10");
  await page.click("button:has-text('Add to cabinet')");
  await page.waitForURL(/\/app\/medicines\/[a-f0-9]{24}$/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  const medicineUrl = page.url();
  await page.getByRole("heading", { name: /E2E Dolo 650/ }).waitFor({ timeout: 12000 });
  await page.waitForTimeout(500);
  assert(await page.getByText("Within recorded expiry").first().isVisible(), "medicine shows expiry status");
  assert(await page.getByText("Medicine lifecycle passport").isVisible(), "lifecycle passport visible");
  log("added a medicine manually and confirmed status + lifecycle passport");

  // Request safe collection (medicine preselected)
  await page.goto(`${medicineUrl.replace(/\/medicines\/.*/, `/collection?medicineId=${medicineUrl.split("/").pop()}`)}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  assert(await page.getByText("Collection is available for this state").first().isVisible(), "eligibility should confirm collection is available for Karnataka");
  await page.fill("#pickup-line1", "42, 2nd Cross, Indiranagar");
  await page.fill("#pickup-city", "Bengaluru");
  await page.fill("#pickup-pincode", "560038");
  await page.waitForTimeout(600);
  await page.click("button:has-text('Submit collection request')");
  await page.waitForURL(/\/app\/collections\/[a-f0-9]{24}$/, { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  const collectionId = page.url().split("/").pop();
  assert(await page.getByText("Partner assigned").first().isVisible(), "collection should be assigned to the demo partner");
  assert(await page.getByText("Not yet disposed").isVisible(), "honesty callout before disposal is verified");
  await shot(page, "01-collection-assigned");
  log(`collection ${collectionId.slice(-6)} submitted and assigned to the authorised partner`);

  // Collection partner: schedule → handover → receive
  const collector = await newSession("collector");
  await signIn(collector.page, "collector@medloop.in", "Demo@1234");
  await openCollectionFromList(collector.page, collectionId);
  await collector.page.fill("#schedule-date", tomorrow);
  await collector.page.click("button:has-text('Confirm schedule')");
  await collector.page.getByText("Collection scheduled").first().waitFor({ timeout: 10000 });
  await collector.page.waitForTimeout(500);
  await collector.page.fill("#handover-note", "Two strips received, bag sealed (E2E)");
  await collector.page.click("button:has-text('Confirm handover')");
  await collector.page.getByText("Collected — handover confirmed").first().waitFor({ timeout: 10000 });
  await collector.page.waitForTimeout(500);
  assert(await collector.page.getByText("Not yet disposed").isVisible(), "still not disposed after handover");
  await collector.page.fill("#facility-name", "Demo Authorised Facility (E2E)");
  await collector.page.click("button:has-text('Mark received at facility')");
  await collector.page.getByText("Received by authorised facility").first().waitFor({ timeout: 10000 });
  await shot(collector.page, "02-collection-received");
  log("partner scheduled pickup, confirmed handover and recorded facility receipt");

  // Operations admin verifies the final outcome
  const admin = await newSession("admin");
  await signIn(admin.page, "admin@medloop.in", "Admin@1234");
  await admin.page.goto(`${BASE_URL}/app/collections/${collectionId}`, { waitUntil: "networkidle" });
  await admin.page.getByText("Verify final disposal outcome").waitFor({ timeout: 10000 });
  await admin.page.fill("#outcome-facility", "Demo Authorised Facility (E2E)");
  await admin.page.fill("#outcome-cert", "E2E-CERT-001");
  await admin.page.click("button:has-text('Verify outcome')");
  await admin.page.getByText("Final outcome verified").first().waitFor({ timeout: 10000 });
  await admin.page.waitForTimeout(500);
  await shot(admin.page, "03-collection-verified");
  log("operations admin verified the final disposal outcome");

  // Consumer sees the verified outcome and the reward, and the medicine left the cabinet
  await page.goto(`${BASE_URL}/app/collections/${collectionId}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  assert(await page.getByText("Final outcome verified").first().isVisible(), "consumer sees verified outcome");
  assert((await page.getByText("Incineration").count()) > 0, "outcome method shown");
  await page.goto(`${BASE_URL}/app/rewards`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  assert((await page.locator("p.tabular").first().innerText()).trim() === "50", "Impact Points balance should be 50 after a verified outcome");
  await page.getByRole("tab", { name: /Points ledger/i }).click();
  await page.getByText("Verified safe collection and disposal of household medicines").first().waitFor({ timeout: 8000 });
  await page.goto(`${BASE_URL}/app/medicines`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  assert(!(await page.getByText("E2E Dolo 650").first().isVisible().catch(() => false)), "handed-over medicine should leave the cabinet");
  log("consumer sees verified outcome, +50 Impact Points and the medicine removed from cabinet");
  await consumer.context.close();
  await collector.context.close();
  await admin.context.close();

  // ------------------------------------------------------------------ Flow B: pharmacy order with prescription
  console.log("\nFlow B — Prescription-gated pharmacy order, payment, dispatch and delivery");
  const buyer = await newSession("buyer");
  await signIn(buyer.page, email, "Flow@1234");
  await buyer.page.goto(`${BASE_URL}/app/pharmacy`, { waitUntil: "networkidle" });
  await buyer.page.getByRole("tab", { name: /Compare prices/i }).click();
  await buyer.page.getByLabel("Search pharmacies or medicines").fill("Azithral");
  await buyer.page.waitForTimeout(1200);
  const addButton = buyer.page.locator("li button:has-text('Add')").first();
  await addButton.waitFor({ timeout: 10000 });
  await addButton.click();
  await buyer.page.getByText(/added to cart/i).first().waitFor({ timeout: 8000 });
  await buyer.page.goto(`${BASE_URL}/app/cart`, { waitUntil: "networkidle" });
  await buyer.page.waitForTimeout(600);
  await buyer.page.fill("#ship-line1", "42, 2nd Cross, Indiranagar");
  await buyer.page.fill("#ship-city", "Bengaluru");
  await buyer.page.fill("#ship-state", "KARNATAKA");
  await buyer.page.fill("#ship-pincode", "560038");
  const prescriptionPath = path.join(os.tmpdir(), `medloop-e2e-prescription-${stamp}.pdf`);
  fs.writeFileSync(prescriptionPath, "%PDF-1.4 MedLoop E2E demo prescription");
  await buyer.page.setInputFiles("input[aria-label='Upload prescription']", prescriptionPath);
  await buyer.page.click("button:has-text('Place order')");
  await buyer.page.waitForURL(/\/app\/orders\/[a-f0-9]{24}$/, { timeout: 15000 });
  await buyer.page.waitForLoadState("networkidle");
  await buyer.page.waitForTimeout(700);
  const orderId = buyer.page.url().split("/").pop();
  const orderHeading = await buyer.page.locator("h1").first().innerText();
  const orderNumber = orderHeading.replace("Order ", "").trim();
  assert(await buyer.page.getByText("Awaiting prescription review").first().isVisible(), "order awaits pharmacist review");
  assert((await buyer.page.getByRole("button", { name: /^Pay / }).count()) === 0, "pay button must be hidden before pharmacist approval");
  await shot(buyer.page, "04-order-awaiting-review");
  log(`order ${orderNumber} placed with a prescription; payment blocked pending review`);

  // Pharmacist approves
  const pharmacist = await newSession("pharmacist");
  await signIn(pharmacist.page, "pharmacy@medloop.in", "Demo@1234");
  assert(pharmacist.page.url().endsWith("/app/partner/pharmacy"), "pharmacist lands on pharmacy portal");
  await pharmacist.page.waitForTimeout(900);
  await pharmacist.page.getByRole("button", { name: "Review", exact: true }).first().click();
  await pharmacist.page.getByRole("dialog").waitFor({ timeout: 8000 });
  await pharmacist.page.fill("#review-notes", "Prescription verified (E2E demo review)");
  await pharmacist.page.getByRole("button", { name: /Submit review/i }).click();
  await pharmacist.page.getByText("Prescription review recorded").first().waitFor({ timeout: 8000 });
  log("pharmacist approved the prescription");

  // Buyer pays
  await buyer.page.goto(`${BASE_URL}/app/orders/${orderId}`, { waitUntil: "networkidle" });
  await buyer.page.waitForTimeout(700);
  assert(await buyer.page.getByText("Awaiting payment").first().isVisible(), "order awaits payment after approval");
  await buyer.page.getByRole("button", { name: /^Pay / }).first().click();
  await buyer.page.getByRole("dialog").waitFor({ timeout: 8000 });
  await buyer.page.getByRole("dialog").getByRole("button", { name: /^Pay / }).click();
  await buyer.page.getByText("Paid", { exact: true }).first().waitFor({ timeout: 10000 });
  await buyer.page.waitForTimeout(500);
  await shot(buyer.page, "05-order-paid");
  log("buyer paid using the demo payment provider");

  // Pharmacy processes and dispatches
  await pharmacist.page.goto(`${BASE_URL}/app/partner/pharmacy`, { waitUntil: "networkidle" });
  await pharmacist.page.waitForTimeout(900);
  const orderCard = pharmacist.page.locator("li", { hasText: orderNumber }).first();
  await orderCard.getByRole("button", { name: "Start preparing" }).click();
  await pharmacist.page.waitForTimeout(900);
  await orderCard.getByRole("button", { name: /Dispatch order/i }).click();
  await pharmacist.page.waitForTimeout(900);
  log("pharmacy prepared and dispatched the order");

  // Delivery partner completes handover
  const rider = await newSession("delivery");
  await signIn(rider.page, "delivery@medloop.in", "Demo@1234");
  assert(rider.page.url().endsWith("/app/partner/delivery"), "rider lands on delivery portal");
  await rider.page.waitForTimeout(900);
  const assignmentCard = rider.page.locator("div.rounded-xl", { hasText: `Order ${orderNumber}` }).first();
  await assignmentCard.getByRole("button", { name: "Accept assignment" }).click();
  await rider.page.waitForTimeout(700);
  await assignmentCard.getByRole("button", { name: "Mark picked up" }).click();
  await rider.page.waitForTimeout(700);
  await assignmentCard.getByRole("button", { name: /Start delivery/i }).click();
  await rider.page.waitForTimeout(700);
  await assignmentCard.getByRole("button", { name: /Record handover proof/i }).click();
  await rider.page.getByRole("dialog").waitFor({ timeout: 8000 });
  await rider.page.getByRole("dialog").getByRole("button", { name: /Confirm delivery/i }).click();
  await rider.page.getByText(/Handover proof recorded/i).first().waitFor({ timeout: 8000 });
  await shot(rider.page, "06-delivery-proof");
  log("delivery partner accepted, picked up, delivered and recorded proof");

  // Buyer sees delivered
  await buyer.page.goto(`${BASE_URL}/app/orders/${orderId}`, { waitUntil: "networkidle" });
  await buyer.page.waitForTimeout(700);
  assert(await buyer.page.getByText("Delivered", { exact: true }).first().isVisible(), "buyer sees Delivered");
  assert((await buyer.page.getByText("Handover proof").count()) > 0, "handover proof visible on order");
  await shot(buyer.page, "07-order-delivered");
  log("buyer sees the delivered order with handover proof");

  // ------------------------------------------------------------------ Flow C + D in the buyer session
  console.log("\nFlow C — Role guard and scanner behaviour");
  await buyer.page.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
  await buyer.page.waitForTimeout(600);
  assert(await buyer.page.getByText("You don't have access to this area").isVisible(), "consumer is blocked from admin console");
  log("consumer blocked from /admin");

  await buyer.page.goto(`${BASE_URL}/app/scan`, { waitUntil: "networkidle" });
  const imagePath = path.join(os.tmpdir(), `medloop-e2e-noexpiry-${stamp}.png`);
  fs.writeFileSync(imagePath, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
  await buyer.page.setInputFiles("input[aria-label='Upload medicine package image']", imagePath);
  await buyer.page.click("button:has-text('Extract details')");
  await buyer.page.getByText("Needs your attention").waitFor({ timeout: 10000 });
  assert(await buyer.page.getByText("Expiry date missing").first().isVisible(), "missing expiry warning shown before confirming");
  await buyer.page.fill("#scan-medicine-name", "E2E Scan NoExpiry");
  await buyer.page.fill("#scan-medicine-quantity", "5");
  await buyer.page.click("button:has-text('Confirm details & add to cabinet')");
  await buyer.page.waitForURL(/\/app\/medicines\/[a-f0-9]{24}$/, { timeout: 15000 });
  await buyer.page.waitForTimeout(700);
  assert(await buyer.page.getByText("Expiry missing").first().isVisible(), "medicine saved with expiry missing, never invented");
  await shot(buyer.page, "08-scan-no-expiry");
  log("scanner left the missing expiry blank and saved the medicine as 'Expiry missing'");

  await buyer.context.close();

  // ------------------------------------------------------------------ Flow E: mobile layout sanity
  console.log("\nFlow E — Mobile layout and bottom navigation");
  const mobile = await newSession("mobile", { width: 390, height: 844 });
  await signIn(mobile.page, email, "Flow@1234");
  await mobile.page.waitForTimeout(700);
  assert(await mobile.page.getByRole("navigation", { name: "Bottom navigation" }).isVisible(), "mobile bottom navigation visible");
  for (const label of ["Home", "Medicines", "Collect", "Pharmacy", "Profile"]) {
    assert(await mobile.page.getByRole("navigation", { name: "Bottom navigation" }).getByText(label, { exact: true }).isVisible(), `bottom nav has ${label}`);
  }
  await mobile.page.screenshot({ path: path.join(ARTIFACTS, "09-mobile-dashboard.png") });
  await mobile.page.goto(`${BASE_URL}/app/medicines`, { waitUntil: "networkidle" });
  await mobile.page.waitForTimeout(700);
  await mobile.page.screenshot({ path: path.join(ARTIFACTS, "10-mobile-cabinet.png") });
  log("mobile bottom navigation (Home, Medicines, Collect, Pharmacy, Profile) renders correctly");
  await mobile.context.close();

  if (consoleErrors.length > 0) {
    throw new Error(`Browser console errors detected:\n${consoleErrors.slice(0, 10).join("\n")}`);
  }
  console.log(`\n✅ All MedLoop E2E smoke flows passed. Screenshots in ${ARTIFACTS}`);
} catch (error) {
  console.error("\n❌ E2E failure:", error.message);
  if (consoleErrors.length) console.error("Console errors:\n" + consoleErrors.slice(0, 10).join("\n"));
  process.exitCode = 1;
} finally {
  await browser.close();
}
