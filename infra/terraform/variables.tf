variable "environments" {
  description = "Environments to provision. Each one gets its own database, bucket, and backend service. Redis is shared across all environments because the Upstash free plan allows one database."
  type        = set(string)
  default     = ["dev", "staging"]
}

variable "repo_url" {
  description = "GitHub repository that Render builds the backend from. Each environment deploys from the branch with the same name."
  type        = string
  default     = "https://github.com/faukirijatul/nusatronik"
}

variable "render_api_key" {
  description = "Render API key."
  type        = string
  sensitive   = true
}

variable "render_owner_id" {
  description = "Render workspace owner ID."
  type        = string
}

variable "neon_org_id" {
  type        = string
  description = "Neon organization ID (format org-...)."
}

variable "neon_api_key" {
  description = "Neon API key."
  type        = string
  sensitive   = true
}

variable "upstash_email" {
  description = "Email of the Upstash account."
  type        = string
}

variable "upstash_api_key" {
  description = "Upstash management API key."
  type        = string
  sensitive   = true
}

variable "cloudflare_api_token" {
  description = "Cloudflare API token with R2 edit permission."
  type        = string
  sensitive   = true
}

variable "cloudflare_account_id" {
  description = "Cloudflare account ID that owns the R2 buckets."
  type        = string
}
