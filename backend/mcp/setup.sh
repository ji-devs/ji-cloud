#!/usr/bin/env bash
# REMOTE, once per environment, by an owner of the Google Cloud project, after GitHub deployed the
# MCP server for the first time: opens it to the internet, gives it an account without any rights,
# and connects its own domain. Running it again is safe.
#
#   bash backend/mcp/setup.sh sandbox
set -euo pipefail

case "${1:-}" in
  sandbox) project=ji-cloud-developer-sandbox service=ji-cloud-mcp-sandbox domain=mcp.sandbox.jigzi.org ;;
  release) project=ji-cloud service=ji-cloud-mcp domain=mcp.jigzi.org ;;
  *) echo "Usage: $0 sandbox|release" >&2; exit 1 ;;
esac
region=europe-west1
export CLOUDSDK_CORE_PROJECT=$project CLOUDSDK_CORE_DISABLE_PROMPTS=1
account="mcp-server@$project.iam.gserviceaccount.com"

step() { printf '\n== %s\n' "$*"; }
# New accounts take a little while to be known everywhere
retry() {
  for _ in 1 2 3 4 5; do "$@" > /dev/null && return; sleep 10; done
  echo "This keeps failing: $*" >&2
  exit 1
}

step "Opening $service to everybody (it asks each app for its own access)"
gcloud run services add-iam-policy-binding "$service" --region="$region" \
  --member=allUsers --role=roles/run.invoker > /dev/null

step 'An account without any rights, because the server needs none'
gcloud iam service-accounts describe "$account" > /dev/null 2>&1 ||
  gcloud iam service-accounts create mcp-server
ci_account=$(gcloud run services describe "$service" --region="$region" \
  --format='value(metadata.annotations["serving.knative.dev/lastModifier"])')
case "$ci_account" in
  # GitHub goes on deploying it
  *.gserviceaccount.com)
    retry gcloud iam service-accounts add-iam-policy-binding "$account" \
      --member="serviceAccount:$ci_account" --role=roles/iam.serviceAccountUser
    retry gcloud run services update "$service" --region="$region" --service-account="$account" ;;
  *) echo "Skipped: $service was last deployed by a person, not by GitHub. Run its workflow, and then this again." ;;
esac

step "The domain $domain"
gcloud beta run domain-mappings describe --domain="$domain" --region="$region" > /dev/null 2>&1 ||
  gcloud beta run domain-mappings create --service="$service" --domain="$domain" --region="$region"
echo 'Add these records where the DNS of jigzi.org is managed. The certificate follows by itself, within a day:'
gcloud beta run domain-mappings describe --domain="$domain" --region="$region" \
  --format='table(status.resourceRecords[].name.list(), status.resourceRecords[].type.list(), status.resourceRecords[].rrdata.list())'
