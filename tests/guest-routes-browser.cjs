/* eslint-disable @typescript-eslint/no-require-imports -- Browser regression test. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3131";
const routes = ["/dashboard#journey-registro", "/moonboard", "/registros", "/setup", "/ciclo?dia=12", "/mi-camino", "/bienvenida", "/suscripcion/gestionar", "/admin"];
(async () => {
  assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname), "Solo se ejecuta en local");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ reducedMotion: "reduce", serviceWorkers: "block", viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name: "cookie_consent", value: "rejected", url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    // Catch even one DOM commit with a private page or a navigation bar before login.
    await page.addInitScript(() => {
      window.flashes = [];
      new MutationObserver(() => {
        if (location.pathname.startsWith("/auth/")) return;
        const content = document.querySelector("#main-content, nav[aria-label='Navegación principal']");
        if (content && !window.flashes.length) window.flashes.push(location.pathname);
      }).observe(document, { subtree: true, childList: true });
    });
    for (const route of routes) {
      const response = await page.goto(base + route, { waitUntil: "domcontentloaded" });
      const html = await response.text();
      assert.match(html, /Comprobando tu sesión/);
      assert(!html.includes('id="main-content"'), route);
      await page.waitForURL(u => u.pathname === "/auth/login", { waitUntil: "domcontentloaded" });
      await page.locator("input[type=email]").first().waitFor();
      assert.equal(new URL(page.url()).searchParams.get("next"), route);
      assert.deepEqual(await page.evaluate(() => window.flashes), []);
      console.log("OK", route);
    }
    await page.goto(base + "/", { waitUntil: "domcontentloaded" });
    await page.locator("a[href='/manual']").first().click();
    await page.getByRole("navigation", { name: "Navegación principal" }).waitFor();
    await page.getByRole("link", { name: "Volver al inicio" }).first().click();
    await page.waitForURL(base + "/");
    await page.locator("a[href='/recursos']").first().click();
    await page.getByRole("navigation", { name: "Navegación principal" }).waitFor();
    await page.locator("main a[href='/']").first().waitFor();
    await page.locator("main a[href^='/auth/login?next=']").first().click();
    await page.waitForURL(u => u.pathname === "/auth/login");
    await page.goBack();
    await page.waitForURL(u => u.pathname === "/recursos");
    assert.deepEqual(errors, []);
    console.log("OK public links and Back");
    // Cuenta y API simuladas. El test no escribe en ninguna cuenta real.
    const user = { id: "77777777-7777-4777-8777-777777777777", aud: "authenticated", role: "authenticated", email: "visit@example.invalid", app_metadata: { provider: "email" }, user_metadata: {} };
    const encode = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: user.id, exp: 4102444800, role: "authenticated" }), "fixture"].join(".");
    let offline = false;
    await context.route("**/auth/v1/**", route => {
      const { pathname } = new URL(route.request().url());
      if (pathname.endsWith("/token")) return route.fulfill({ json: { access_token: token, token_type: "bearer", expires_in: 3600, refresh_token: "fixture", user } });
      if (pathname.endsWith("/user") && offline) return route.fulfill({ status: 503, json: { message: "offline" } });
      return route.fulfill({ json: user });
    });
    await context.route("**/rest/v1/**", route => {
      const req = route.request();
      const profile = { perfil_completo: true, fecha_inicio: "2026-01-01", user_id: user.id };
      const row = req.url().includes("/perfiles") ? profile : null;
      const single = req.headers().accept?.includes("vnd.pgrst.object");
      return route.fulfill({ json: single ? row : row ? [row] : [] });
    });
    await page.goto(base + "/moonboard", { waitUntil: "domcontentloaded" });
    await page.waitForURL(u => u.pathname === "/auth/login");
    await page.locator("input[type=email]").fill(user.email);
    await page.locator("input[type=password]").fill("fixture-visitor-example");
    await page.locator("button[type=submit]").first().click();
    await page.waitForURL(u => u.pathname === "/moonboard");
    await page.getByRole("heading", { name: "Moonboard", exact: true }).waitFor();
    console.log("OK return after login");
    offline = true;
    await page.goto(base + "/dashboard", { waitUntil: "domcontentloaded" });
    const retry = page.getByRole("button", { name: "Reintentar", exact: true });
    await retry.waitFor();
    assert.equal(await page.locator("#main-content").count(), 0);
    offline = false;
    await retry.click();
    await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
    await page.waitForURL(base + "/");
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForURL(u => u.pathname === "/auth/login");
    assert.equal(await page.getByRole("heading", { name: "Moonboard", exact: true }).count(), 0);
    assert.deepEqual(errors, []);
    console.log("OK network retry, logout and Back");

  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
