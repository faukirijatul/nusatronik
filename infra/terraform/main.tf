resource "neon_project" "database" {
  for_each = var.environments

  org_id                    = var.neon_org_id
  name                      = "nusatronik-${each.key}"
  region_id                 = "aws-ap-southeast-1"
  pg_version                = 16
  history_retention_seconds = 21600
}

resource "upstash_redis_database" "cache" {
  database_name  = "nusatronik-shared"
  region         = "global"
  primary_region = "ap-southeast-1"
  tls            = true
}

resource "cloudflare_r2_bucket" "assets" {
  for_each = var.environments

  account_id = var.cloudflare_account_id
  name       = "nusatronik-assets-${each.key}"
  location   = "APAC"
}

resource "render_web_service" "backend" {
  for_each = var.environments

  name          = "nusatronik-backend-${each.key}"
  plan          = "free"
  region        = "singapore"
  start_command = "pnpm --filter backend start"

  runtime_source = {
    native_runtime = {
      repo_url      = var.repo_url
      branch        = each.key
      runtime       = "node"
      build_command = "pnpm install --frozen-lockfile && pnpm --filter backend build"
      auto_deploy   = false
    }
  }

  env_vars = {
    DATABASE_URL = {
      value = neon_project.database[each.key].connection_uri
    }
    REDIS_URL = {
      value = "rediss://default:${upstash_redis_database.cache.password}@${upstash_redis_database.cache.endpoint}:${upstash_redis_database.cache.port}"
    }
    R2_BUCKET = {
      value = cloudflare_r2_bucket.assets[each.key].name
    }
  }
}

resource "render_web_service" "storefront" {
  for_each = var.environments

  name          = "nusatronik-storefront-${each.key}"
  plan          = "free"
  region        = "singapore"
  start_command = "pnpm --filter @nusatronik/frontend-storefront start"

  runtime_source = {
    native_runtime = {
      repo_url      = var.repo_url
      branch        = each.key
      runtime       = "node"
      build_command = "pnpm install --frozen-lockfile && pnpm --filter @nusatronik/frontend-storefront build"
      auto_deploy   = false
    }
  }
}

resource "render_web_service" "admin" {
  for_each = var.environments

  name          = "nusatronik-admin-${each.key}"
  plan          = "free"
  region        = "singapore"
  start_command = "pnpm --filter @nusatronik/frontend-admin start"

  runtime_source = {
    native_runtime = {
      repo_url      = var.repo_url
      branch        = each.key
      runtime       = "node"
      build_command = "pnpm install --frozen-lockfile && pnpm --filter @nusatronik/frontend-admin build"
      auto_deploy   = false
    }
  }
}
