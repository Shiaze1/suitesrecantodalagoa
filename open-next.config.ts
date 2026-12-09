import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Todas as páginas leem o D1 a cada requisição, então não há cache de páginas para configurar.
export default defineCloudflareConfig({});
