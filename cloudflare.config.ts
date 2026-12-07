import { bindings, defineConfig, exports } from "cf/config";

/**
 * One Worker serves the built single-page app and the small API behind it,
 * with one Durable Object per split. Deployed with `cf deploy`.
 */

export default defineConfig({
	worker: {
		name: "split-by-item",
		compatibilityDate: "2026-12-01",
		compatibilityFlags: [
			"nodejs_compat",
		],
		entrypoint: "worker/index.ts",
		domains: ["split.jackoregankenny.com"],
		// Keep the workers.dev address working too: a custom domain turns it off by default.
		workersDev: true,
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "single-page-application",
			runWorkerFirst: [
				"/api/*",
			],
		},
		env: {
			ROOMS: bindings.durableObject({
				worker: "split-by-item",
				exportName: "Room",
			}),
		},
		exports: {
			Room: exports.durableObject({
				storage: "sqlite",
			}),
		},
	},
});
