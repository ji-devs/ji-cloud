#!/usr/bin/env bash
# REMOTE, per environment, by an owner of the Google Cloud project. Safe to repeat. Run it:
# 1. before the first deploy: it makes the account that the server runs as, which has no rights;
# 2. after GitHub's first deploy: it opens the server to the internet and connects its own domain.
#
#   bash backend/mcp/setup.sh sandbox
set -euo pipefail

case "${1:-}" in
  sandbox) project=ji-cloud-developer-sandbox service=ji-cloud-mcp-sandbox others=(ji-cloud-api-sandbox ji-cloud-pages-sandbox) domain=mcp.sandbox.jigzi.org ;;
  release) project=ji-cloud service=ji-cloud-mcp others=(ji-cloud-api ji-cloud-pages) domain=mcp.jigzi.org ;;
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

step 'An account without any rights, because the server needs none'
gcloud iam service-accounts describe "$account" > /dev/null 2>&1 ||
  gcloud iam service-accounts create mcp-server
# Whoever deployed the API or the pages server last is GitHub, which deploys this server too
ci_account=
for other in "${others[@]}"; do
  by=$(gcloud run services describe "$other" --region="$region" \
    --format='value(metadata.annotations["serving.knative.dev/lastModifier"])')
  if [[ "$by" == *.gserviceaccount.com ]]; then ci_account=$by; break; fi
done
if [ -z "$ci_account" ]; then
  echo "A person, and not GitHub, was the last to deploy or change ${others[*]}. Run the workflow of one of them on GitHub first, and then this again." >&2
  exit 1
fi
retry gcloud iam service-accounts add-iam-policy-binding "$account" \
  --member="serviceAccount:$ci_account" --role=roles/iam.serviceAccountUser

if ! gcloud run services describe "$service" --region="$region" > /dev/null 2>&1; then
  printf '\nNext: run the workflow "MCP - Backend" on GitHub, and then this script again.\n'
  exit
fi

step "Opening $service to everybody (it asks each app for its own access)"
gcloud run services add-iam-policy-binding "$service" --region="$region" \
  --member=allUsers --role=roles/run.invoker > /dev/null

step "The domain $domain"
gcloud beta run domain-mappings describe --domain="$domain" --region="$region" > /dev/null 2>&1 ||
  gcloud beta run domain-mappings create --service="$service" --domain="$domain" --region="$region"
echo 'Add these records where the DNS of jigzi.org is managed. The certificate follows by itself, within a day:'
gcloud beta run domain-mappings describe --domain="$domain" --region="$region" \
  --format='table(status.resourceRecords[].name.list(), status.resourceRecords[].type.list(), status.resourceRecords[].rrdata.list())'
