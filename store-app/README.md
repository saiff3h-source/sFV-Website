# SF V Standalone Store

Separate Cloudflare Pages app under root directory `store-app`. Create a NEW Pages project from branch `standalone-store`, root directory `store-app`, and bind a NEW D1 database as `DB`. Add encrypted secrets `STORE_ADMIN_PASSWORD` and `STORE_INVENTORY_PASSWORD`. The two passwords must be different. The admin secret protects catalog and orders; inventory secret protects stock counts and adjustments. This app does not connect to the old SFV user sessions or finance database. Configure these items before publishing.
