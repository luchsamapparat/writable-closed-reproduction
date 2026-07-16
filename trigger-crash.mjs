#!/usr/bin/env node
/**
 * Hits the deterministic in-app reproduction route.
 *
 * Prerequisite:
 *   npm run build
 *   npm start
 *
 * Usage:
 *   npm test
 */

const REPRO_URL = process.env.REPRO_URL ?? "http://localhost:3000/";

console.log("Requesting deterministic in-app reproduction route");
console.log(`Connecting to ${REPRO_URL}`);
console.log("The server process should crash on vulnerable versions...\n");

try {
    const response = await fetch(REPRO_URL);
    const body = await response.text();

    console.log(`Response status: ${response.status}`);
    console.log(`Response body: ${body}`);
    console.log("\nThe route returned a response, so the server process did not crash.");
} catch (error) {
    console.error("Request failed. If the server process crashed, this is expected:");
    console.error(error);
}
