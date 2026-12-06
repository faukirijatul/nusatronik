# Infrastructure (Terraform)

Provisions the demo infrastructure on free tiers for the `dev` and `staging` environments.

| Resource | Provider | Free tier | One per environment |
|---|---|---|---|
| Backend web service | Render (`render-oss/render`) | Web service, `free` plan | Yes |
| Storefront web service | Render (`render-oss/render`) | Web service, `free` plan | Yes |
| Admin web service | Render (`render-oss/render`) | Web service, `free` plan | Yes |
| PostgreSQL | Neon (`kislerdm/neon`) | Free plan | Yes |
| Redis | Upstash (`upstash/upstash`) | Free plan | Yes |
| Object storage | Cloudflare R2 (`cloudflare/cloudflare`) | Free plan | Yes |

Environments are defined in `variables.tf` (`environments`). All resources live in one Terraform Cloud workspace, `nusatronik-infra`.

R2 scope today: Terraform creates the buckets and passes `R2_BUCKET` to the backend. Access keys, bucket CORS, the public asset domain/CDN, and the worker runtime are not managed here yet; they are Phase 0.5 work in ROADMAP.md.

Free-tier notes:
- Render free web services sleep after 15 minutes without traffic, and the first request after that is slow.
- Neon, Upstash, and R2 regions are in Singapore (`aws-ap-southeast-1`, `ap-southeast-1`, and `APAC`). ADR-005 requires Jakarta for production data. This setup is for the demo only.

## One-time setup

1. Create the Terraform Cloud organization `nusatronik` and a workspace named `nusatronik-infra` (execution mode: Local). The organization name is set in `versions.tf`.
2. In the workspace, add these variables. Mark API keys and tokens as sensitive.

   | Variable | Type | Source |
   |---|---|---|
   | `render_api_key` | Terraform, sensitive | Render Account Settings > API Keys |
   | `render_owner_id` | Terraform | Render workspace ID (`tea-...` or `usr-...`) |
   | `neon_api_key` | Terraform, sensitive | Neon Account > API keys |
   | `upstash_email` | Terraform | Upstash account email |
   | `upstash_api_key` | Terraform, sensitive | Upstash Console > Account > Management API |
   | `cloudflare_api_token` | Terraform, sensitive | Cloudflare token with R2 edit permission |
   | `cloudflare_account_id` | Terraform | Cloudflare dashboard sidebar |

3. Connect the GitHub repository to Render in the Render dashboard, so Render can clone and build it.
4. Run `terraform login`, then `terraform init` in this folder.

## Apply

```bash
cd infra/terraform
terraform fmt -check
terraform validate
terraform plan
terraform apply
```

Render services are created with `auto_deploy = false`. Deploys come from the CD workflow (`.github/workflows/cd.yml`), which calls one deploy hook per service. Store each hook URL as a GitHub secret in the matching environment (`dev` or `staging`), and get the URL from the service's Settings > Deploy Hook in the Render dashboard:

| GitHub secret | Render service |
|---|---|
| `RENDER_DEPLOY_HOOK_URL` | `nusatronik-backend-<env>` |
| `RENDER_STOREFRONT_DEPLOY_HOOK_URL` | `nusatronik-storefront-<env>` |
| `RENDER_ADMIN_DEPLOY_HOOK_URL` | `nusatronik-admin-<env>` |

The CD job fails if any secret is missing.

## Frontend services

- The storefront and admin run `next start` in production. Render sets `PORT` automatically, and `next start` reads it.
- Frontend services have no env vars yet, because the skeletons do not call the API. When they do, add `NEXT_PUBLIC_API_URL` in `main.tf`. Then set the backend URL, such as `https://nusatronik-api.fauki.com`, in the Render dashboard.
- Render free tier allows only 2 custom domains. Staging uses the backend `nusatronik-api.fauki.com` and the storefront `nusatronik.fauki.com`. Everything else uses the default `onrender.com` URL. Add each custom domain in Render under Settings > Custom Domains, then add the CNAME record Render shows in your DNS. Update `CORS_ORIGINS` in the backend to match.
- Current URLs:
  - Storefront: staging `https://nusatronik.fauki.com`, dev `https://nusatronik-dev.onrender.com`
  - Admin: staging `https://nusatronik-admin.onrender.com`, dev `https://nusatronik-admin-dev.onrender.com`
  - Backend: staging `https://nusatronik-api.fauki.com`, dev `https://nusatronik-backend-dev.onrender.com`

## Notes

- `terraform.tfstate` is stored in Terraform Cloud, not in git. `.gitignore` blocks local state and `*.tfvars` files.
- The database URL and Redis URL are passed to Render as environment variables. They are kept in Terraform state, which is encrypted in Terraform Cloud.
- `backend/` has no application code yet. The build and start commands in `main.tf` (`pnpm --filter backend build` and `start`) will fail until the backend has those scripts.
