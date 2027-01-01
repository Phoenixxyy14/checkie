const fs = require("fs");
function change(file, pairs) {
    let text = fs.readFileSync(file, "utf8");
    for (const [from, to] of pairs) {
        if (text.includes(to)) continue;
        if (!text.includes(from)) { console.log("NOT FOUND in " + file + ": " + from); process.exitCode = 1; continue; }
        text = text.replace(from, () => to);
    }
    fs.writeFileSync(file, text);
    console.log("checked " + file);
}
change("app/api/act/route.ts", [
    ['import { Polar } from "@polar-sh/sdk";', 'import { createPolar } from "@polar-sh/sdk/2026-10";'],
    ["new Polar({", "createPolar({"],
    ['server: process.env.POLAR_SERVER', 'environment: process.env.POLAR_SERVER'],
    ["successUrl: back", "success_url: back"],
]);
change("app/api/webhook/route.ts", [
    ['import { validateEvent, WebhookVerificationError } from "@polar-sh/sdk/webhooks";', 'import { webhooks } from "@polar-sh/sdk/2026-10";'],
    ["const event = validateEvent(", "const event = await webhooks.validateEvent("],
    ["event.data.productId", "event.data.product_id"],
    ["e instanceof WebhookVerificationError", "e instanceof webhooks.PolarWebhookVerificationError"],
]);