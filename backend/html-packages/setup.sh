#!/usr/bin/env bash
# REMOTE, once per environment, by an owner of the Google Cloud project: makes everything that
# Custom Activities need, and deploys their functions for the first time. Running it again is safe:
# it adds what is missing and changes nothing else.
#
#   bash backend/html-packages/setup.sh sandbox
set -euo pipefail

case "${1:-}" in
  sandbox)
    project=ji-cloud-developer-sandbox bucket=ji-cloud-sandbox-html-packages-eu-001
    api=ji-cloud-api-sandbox queue_region=europe-west1 ;;
  release)
    project=ji-cloud bucket=ji-cloud-html-packages-eu-001
    api=ji-cloud-api queue_region=us-central1 ;;
  *) echo "Usage: $0 sandbox|release" >&2; exit 1 ;;
esac
region=europe-west1
queue=html-package-check
export CLOUDSDK_CORE_PROJECT=$project CLOUDSDK_CORE_DISABLE_PROMPTS=1
accounts="$project.iam.gserviceaccount.com"
settings=$(mktemp -d)
trap 'rm -rf "$settings"' EXIT

step() { printf '\n== %s\n' "$*"; }
# New accounts take a little while to be known everywhere
retry() {
  for _ in 1 2 3 4 5; do "$@" > /dev/null && return; sleep 10; done
  echo "This keeps failing: $*" >&2
  exit 1
}

step 'Finding the accounts that are already there'
service() { gcloud run services describe "$api" --region="$region" --format="value($1)"; }
api_account=$(service spec.template.spec.serviceAccountName)
if [ -z "$api_account" ]; then
  api_account="$(gcloud projects describe "$project" --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
fi
# Whoever deployed the API last is GitHub
ci_account=$(service 'metadata.annotations["serving.knative.dev/lastModifier"]')
# The key with which the API reaches the storage. This is its name, not the secret part.
key_name=$(gcloud secrets versions access latest --secret=GOOGLE_S3_ACCESS_KEY)
storage_account=$(gcloud storage hmac describe "$key_name" --format='value(serviceAccountEmail)')
printf '%-10s%s\n' API "$api_account" GitHub "$ci_account" storage "$storage_account"
case "$ci_account" in
  *.gserviceaccount.com) ;;
  *) echo 'The API was last deployed by a person, not by GitHub. Set ci_account by hand.' >&2; exit 1 ;;
esac

step 'Switching on the Google services'
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com cloudtasks.googleapis.com

step "The bucket $bucket"
gcloud storage buckets describe "gs://$bucket" > /dev/null 2>&1 ||
  gcloud storage buckets create "gs://$bucket" --location=EU \
    --uniform-bucket-level-access --public-access-prevention
# Browsers upload straight to it, with an address that the API signs for one file.
cat > "$settings/cors.json" <<'JSON'
[{ "origin": ["*"], "method": ["PUT"], "responseHeader": ["Content-Type"], "maxAgeSeconds": 3600 }]
JSON
cat > "$settings/lifecycle.json" <<'JSON'
{ "rule": [
  { "action": { "type": "Delete" }, "condition": { "age": 2, "matchesPrefix": ["uploads/"] } },
  { "action": { "type": "Delete" }, "condition": { "age": 30, "matchesPrefix": ["checked/"] } }
] }
JSON
gcloud storage buckets update "gs://$bucket" --cors-file="$settings/cors.json" \
  --lifecycle-file="$settings/lifecycle.json" --clear-soft-delete

step 'The accounts of the two functions'
for account in html-package html-package-check; do
  gcloud iam service-accounts describe "$account@$accounts" > /dev/null 2>&1 ||
    gcloud iam service-accounts create "$account"
  # GitHub deploys them from now on
  retry gcloud iam service-accounts add-iam-policy-binding "$account@$accounts" \
    --member="serviceAccount:$ci_account" --role=roles/iam.serviceAccountUser
done
# The test browser's account gets nothing at all, because strangers' code runs there.
# `--condition=None`: once `cdn/setup.js` has given a right with a condition, Google wants to know.
retry gcloud storage buckets add-iam-policy-binding "gs://$bucket" \
  --member="serviceAccount:html-package@$accounts" --role=roles/storage.objectViewer --condition=None
retry gcloud storage buckets add-iam-policy-binding "gs://$bucket" \
  --member="serviceAccount:$storage_account" --role=roles/storage.objectAdmin --condition=None

step 'The queue of checks'
if gcloud tasks queues describe "$queue" --location="$queue_region" > /dev/null 2>&1; then
  action=update
else
  action=create
fi
gcloud tasks queues "$action" "$queue" --location="$queue_region" --max-attempts=12 \
  --min-backoff=15s --max-backoff=120s --max-concurrent-dispatches=5
retry gcloud tasks queues add-iam-policy-binding "$queue" --location="$queue_region" \
  --member="serviceAccount:$api_account" --role=roles/cloudtasks.enqueuer

step 'The two functions (this takes a few minutes)'
bash "$(dirname "$0")/deploy.sh" "$1"
retry gcloud functions add-invoker-policy-binding html-package --region="$region" --member=allUsers
retry gcloud functions add-invoker-policy-binding html-package-check --region="$region" \
  --member="serviceAccount:$api_account"

step 'Done'
