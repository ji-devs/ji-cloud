#!/usr/bin/env bash
# REMOTE: deploys the two Cloud Functions of Custom Activities. `setup.sh` has to have run once.
# Used by `task deploy:sandbox-html-packages` and by `setup.sh`.
set -euo pipefail

case "${1:-}" in
  sandbox) project=ji-cloud-developer-sandbox bucket=ji-cloud-sandbox-html-packages-eu-001 ;;
  release) project=ji-cloud bucket=ji-cloud-html-packages-eu-001 ;;
  *) echo "Usage: $0 sandbox|release" >&2; exit 1 ;;
esac
region=europe-west1
accounts="$project.iam.gserviceaccount.com"

deploy() {
  gcloud functions deploy "$@" --quiet --gen2 --trigger-http --runtime=nodejs22 \
    --project="$project" --region="$region" --source="$(dirname "$0")"
}

# The package server
deploy html-package --entry-point=servePackage \
  --service-account="html-package@$accounts" \
  --set-env-vars="PACKAGES_BUCKET=$bucket,PACKAGES_URL=https://$region-$project.cloudfunctions.net/html-package" \
  --memory=512Mi --cpu=1 --concurrency=40 --max-instances=20 --timeout=60s

# The test browser: one package at a time. Only the API may call it, so never make it public.
deploy html-package-check --entry-point=checkPackage \
  --service-account="html-package-check@$accounts" \
  --memory=2Gi --cpu=2 --concurrency=1 --max-instances=5 --timeout=120s
