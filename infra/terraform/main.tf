resource "neon_project" "database" {
  for_each = var.environments

  name                      = "nusatronik-${each.key}"
  region_id                 = "aws-ap-southeast-1"
  pg_version                = 16
  history_retention_seconds = 21600
}

resource "upstash_redis_database" "cache" {
  for_each = var.environments

  database_name = "nusatronik-${each.key}"
  region        = "ap-southeast-1"
  tls           = true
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
      value = "rediss://default:${upstash_redis_database.cache[each.key].password}@${upstash_redis_database.cache[each.key].endpoint}:${upstash_redis_database.cache[each.key].port}"
    }
    R2_BUCKET = {
      value = cloudflare_r2_bucket.assets[each.key].name
    }
  }
}
