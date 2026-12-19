# Rimagine: Decisions

## Stack and setup
- ASP.NET Core MVC on .NET 9 (STS). Out of support, but the class uses it. Mention in the report.
- Database: SQL Server LocalDB, connection string `DefaultConnection`, database `aspnet-Rimagine-065bbcf6-aea9-4cef-81cb-82e2e73fba72`.
- Namespaces start with `Rimagine.` (project root namespace is `Rimagine`).

## Decisions that differ from the manual
- ASP.NET Core Identity instead of BCrypt + manual cookies (less code, tested by Microsoft). One owner only: register page locks after the first user.
- Dapper instead of plain ADO.NET (taught in class, less repeated code). Parameterized SQL only.
- Identity tables by EF Core migration; Products and Designs by SQL scripts in /Database.
- JavaScript as ES modules, no bundler.
- "On this car" panel is under the canvas, not a right panel.
- Slot rule: choosing another product in the same category swaps it in place.
- Decals are never auto-mirrored; a Flip button turns the choice around.
- Photo width rules only in the browser (reject < 600 px, warn < 1000 px).
- Harmonize uses our own canvas code, not Fabric filters:
  - Light = gain with a LOCAL reference (not additive, not whole photo, no mixing with white).
  - Soft edge = alpha channel only (colours are never blurred).
  - Per-item realism switch + Light, and a saved output switch for Export/Compare/Share.
- IMemoryCache with a decorator (CachedProductRepository).
- The editor receives all products as JSON in the page.
- Designs list page added.
- Sessions and SignalR: taught but rejected (state lives in browser + database; nothing needs real-time).

## Security notes
- Semester-level security, not a production audit.
- Share token: 12 random characters; same 404 for all bad tokens; rate limit 30/min per IP.

## Final tuned values (fill on Week 4 Day 2)
- harmonize.js: autoLightLimit 0.2, lightReference "local", edgeSoftenPasses 1, noise 8,
  shadowBlur 6, shadowOffsetY 3, shadowOpacity 0.35, wheelRingOpacity 0.45,
  wheelRingStart 0.4, shadowSliderDefault 40, maxWorkingSide 1600, cacheSize 40
  (current values; final values: ______)
- wrap-style.js: ______

## Week 4 decisions
- AI Polish: ______ (decide after the feasibility result)