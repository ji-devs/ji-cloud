// The page of an app on the dev server: what backend/pages/templates/spa.html gives the same app, less analytics,
// Hotjar, Hubspot, the page metadata, the manifest and the service worker (all of them come from the pages server), and
// less Stripe's script, which the subscription page adds itself. Consumer: server.ts. Cases: server.test.ts.
import { studentsApiScript } from "./api-proxy.ts";
import { RELOAD_PATH } from "./reload.ts";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Roboto:wght@400;500&display=swap";
const FIREBASE = ["https://www.gstatic.com/firebasejs/7.14.2/firebase-app.js", "https://www.gstatic.com/firebasejs/7.14.2/firebase-auth.js"];
// The key of the local target (shared/rust/src/config.rs google_maps_url).
const GOOGLE_MAPS = "https://maps.googleapis.com/maps/api/js?key=AIzaSyCtU4taX_GG36bXfZr98HSwZTBNYo9HS1I&libraries=places";

/** The outside scripts of an app, as spa_template_with in backend/pages/src/templates/spa.rs chooses them. */
function scriptsOf(app: string): string[] {
  return [...(app === "user" ? FIREBASE : []), ...(app === "user" || app === "community" ? [GOOGLE_MAPS] : [])];
}

const escaped = (url: string): string => url.replace(/&/g, "&amp;");

export function shellHtml(app: string, apiUrl: string): string {
  return `<!DOCTYPE html>
<html>

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
    <title>Jigzi</title>
    <link rel="shortcut icon" href="/static/favicon.ico" type="image/x-icon">
    <link rel="stylesheet" type="text/css" href="/static/head.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="${escaped(FONTS)}" rel="stylesheet">
${scriptsOf(app)
  .map((url) => `    <script src="${escaped(url)}"></script>\n`)
  .join("")}</head>

<body>
    <div id="root"></div>
${app === "kids" ? `    ${studentsApiScript(apiUrl)}\n` : ""}    <script src="/${app}/js/index.js" type="module"></script>
    <script>
        new WebSocket("ws://" + location.host + "${RELOAD_PATH}${app}").onmessage = () => location.reload();
    </script>
</body>

</html>
`;
}
