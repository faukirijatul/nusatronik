output "backend_service_ids" {
  description = "Render service ID per environment. Used to find the deploy hook in the Render dashboard."
  value       = { for env, service in render_web_service.backend : env => service.id }
}

output "bucket_names" {
  description = "R2 bucket name per environment."
  value       = { for env, bucket in cloudflare_r2_bucket.assets : env => bucket.name }
}
