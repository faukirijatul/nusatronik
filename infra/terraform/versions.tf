terraform {
  required_version = ">= 1.5"

  cloud {
    organization = "nusatronik"

    workspaces {
      name = "nusatronik-infra"
    }
  }

  required_providers {
    render = {
      source = "render-oss/render"
    }
    neon = {
      source = "kislerdm/neon"
    }
    upstash = {
      source = "upstash/upstash"
    }
    cloudflare = {
      source = "cloudflare/cloudflare"
    }
  }
}
