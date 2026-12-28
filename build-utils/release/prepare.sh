#!/usr/bin/env bash
# REMOTE, before `sandbox` is merged into `master`, by an owner of the Google Cloud project ji-cloud, in Cloud Shell:
# checks what the live site needs for the release, and makes what is missing. Safe to repeat: it never changes a secret,
# an account or a setting that is already there.
# See documentation/docs/operations/production-readiness.md.
#
#   bash build-utils/release/prepare.sh            everything below, one after the other
#   bash build-utils/release/prepare.sh secrets    asks for the secrets that are missing
#   bash build-utils/release/prepare.sh accounts   the account of the MCP server
#   bash build-utils/release/prepare.sh check      only looks
#   bash build-utils/release/prepare.sh rehearse   tries the new migrations on a copy of the database, and times them
#
# It never prints the value of a secret. Its summary can be shown to Claude.
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
project=ji-cloud sandbox=ji-cloud-developer-sandbox region=europe-west1
api=ji-cloud-api pages=ji-cloud-pages database=ji-cloud-003
export CLOUDSDK_CORE_DISABLE_PROMPTS=1

ai_keys=(ANTHROPIC_API_KEY RECRAFT_API_KEY GEMINI_API_KEY)
# Withdrawn on purpose: see WITHDRAWN_MIGRATIONS in backend/api/src/db.rs
withdrawn_migrations=20261220120000

summary=() copy='' proxy_pid=''
work=$(mktemp -d)
step() { printf '\n== %s\n' "$*"; }
ok() { summary+=("ok    $*"); printf '  ok    %s\n' "$*"; }
todo() { summary+=("TO DO $*"); printf '  TO DO %s\n' "$*"; }
look() { summary+=("look  $*"); printf '  look  %s\n' "$*"; }

run() { gcloud --project="$project" "$@"; }

# Only if Google says so, not after an error
is_gone() {
  local found
  found=$(run sql instances list --filter="name=$1" --format='value(name)' 2> /dev/null) && [ -z "$found" ]
}

# Asks Google what this account may do, before anything is made. Every step would fail with a message of its own otherwise.
rights() {
  local needed=(
    secretmanager.secrets.create secretmanager.versions.add secretmanager.versions.get secretmanager.versions.access
    iam.serviceAccounts.create iam.serviceAccounts.get iam.serviceAccounts.setIamPolicy resourcemanager.projects.getIamPolicy
    run.services.get run.services.setIamPolicy cloudsql.instances.list cloudsql.instances.clone cloudsql.instances.connect
    cloudsql.instances.update cloudsql.instances.delete cloudsql.backupRuns.create
  )
  local answer missing
  # The token goes through stdin, so that no other program sees it
  answer=$(printf 'header = "Authorization: Bearer %s"\n' "$(gcloud auth print-access-token 2> /dev/null || true)" |
    curl -s -m 20 -K - -H 'Content-Type: application/json' \
      -d "$(printf '%s\n' "${needed[@]}" | jq -nR '{ permissions: [inputs] }')" \
      "https://cloudresourcemanager.googleapis.com/v1/projects/$project:testIamPermissions" || true)
  # Without a clear answer, the steps below find out for themselves
  if ! missing=$(jq -er 'if type == "object" and (has("error") | not) then ($ARGS.positional - (.permissions // [])) | join(" ") else error end' \
    --args "${needed[@]}" <<< "$answer" 2> /dev/null); then
    look "couldn't ask Google what this account may do"
    return
  fi
  if [ -z "$missing" ]; then ok 'this account may do all that is needed'; return; fi
  todo "this account may not do all that is needed in the project $project. An owner of the project has to run this, or give this account the role Owner until the release is through. Missing: $missing"
  [ "$1" = check ] || { echo '  Nothing was made or changed.'; exit 1; }
}

delete_copy() { # a new one can still be busy, and has the protection of the original
  for _ in 1 2 3 4 5 6; do
    run sql instances patch "$1" --no-deletion-protection > /dev/null 2>&1 || true
    if run sql instances delete "$1" > /dev/null 2>&1 || is_gone "$1"; then
      ok "the copy $1 is deleted"
      return
    fi
    sleep "${WAIT:-30}"
  done
  todo "THE COPY COULD NOT BE DELETED, and holds the data of the live site. Run: gcloud sql instances delete $1 --project $project"
}

finish() {
  local status=$?
  set +e
  trap - EXIT
  [ -z "$proxy_pid" ] || kill "$proxy_pid" 2> /dev/null
  if [ -n "$copy" ]; then
    step "Deleting the copy $copy"
    delete_copy "$copy"
  fi
  rm -rf "$work"
  [ "$status" = 0 ] || todo "the script stopped early (status $status): see the message above"
  if [ "${#summary[@]}" -gt 0 ]; then
    step 'Summary (copy this for Claude)'
    printf '%s\n' "${summary[@]}"
  fi
  exit "$status"
}
trap finish EXIT

# The state of the latest version, which is the one that the API reads: enabled, disabled or destroyed. "missing" only
# if Google says so, and "unknown" after any other error.
secret_state() {
  local answer
  if answer=$(run secrets versions describe latest --secret="$1" --format='value(state)' 2>&1); then
    tr '[:upper:]' '[:lower:]' <<< "$answer"
  elif grep -qi 'NOT_FOUND' <<< "$answer"; then
    echo missing
  else
    echo unknown
  fi
}
secret() { run secrets versions access latest --secret="$1" 2> /dev/null; }

make_secret() { # the value comes from stdin
  run secrets describe "$1" > /dev/null 2>&1 || run secrets create "$1" --replication-policy=automatic > /dev/null
  run secrets versions add "$1" --data-file=- > /dev/null
}

secrets() {
  step 'Secrets'
  local name value state
  for name in CLASS_PASSWORD_KEY "${ai_keys[@]}"; do
    state=$(secret_state "$name")
    case "$state" in
      missing) ;;
      unknown) todo "couldn't find out whether the secret $name is there, so nothing was changed. Try again"; continue ;;
      *) echo "  $name is there ($state)"; continue ;;
    esac
    if [ "$name" = CLASS_PASSWORD_KEY ]; then
      # Never changed later: another one makes every student's password and printed card unreadable
      openssl rand -hex 32 | tr -d '\n' | make_secret "$name"
      echo "  $name was made"
      continue
    fi
    printf '\n  %s is missing. Paste the key for the live site and press Enter (it stays invisible).\n' "$name"
    printf '  Or type "sandbox" to use the same key as sandbox. Only Enter skips it: '
    read -rs value || value=
    echo
    if [ "$value" = sandbox ]; then
      if ! value=$(gcloud --project="$sandbox" secrets versions access latest --secret="$name" 2> /dev/null) || [ -z "$value" ]; then
        echo "  sandbox has no $name that you may read"
        continue
      fi
    fi
    if [ -z "$value" ]; then
      echo "  $name was skipped"
    else
      printf '%s' "$value" | make_secret "$name"
      echo "  $name was added"
    fi
  done
}

accounts() {
  step 'The account of the MCP server'
  bash "$root/backend/mcp/setup.sh" release || todo 'the setup of the MCP server stopped: see its message above'
}

# Empty if it can't be read
service() { gcloud run services describe "$1" --project="$2" --region="$region" --format="value($3)" 2> /dev/null || true; }

account_of() {
  local account
  account=$(service "$1" "$project" spec.template.spec.serviceAccountName)
  echo "${account:-$(gcloud projects describe "$project" --format='value(projectNumber)' 2> /dev/null || true)-compute@developer.gserviceaccount.com}"
}

megabytes() { # 512Mi, 1Gi, 2G or 1024M
  case "$1" in
    *Gi | *G) awk -v n="${1%%G*}" 'BEGIN { print int(n * 1024) }' ;;
    *Mi | *M) echo "${1%%M*}" ;;
    *) echo 0 ;;
  esac
}

check() {
  step 'Checking'
  local name roles account live_timeout live_memory sandbox_memory version major state jobs job location old app key rights

  for name in CLASS_PASSWORD_KEY "${ai_keys[@]}" ANTHROPIC_MODEL GEMINI_IMAGE_MODEL; do
    state=$(secret_state "$name")
    case "$name:$state" in
      CLASS_PASSWORD_KEY:enabled)
        if grep -qxE '[0-9a-fA-F]{64}' <<< "$(secret "$name" | tr -d '[:space:]')"; then
          ok "secret $name"
        else
          todo "the secret $name isn't 32 bytes as hex: the API would not start"
        fi ;;
      *:enabled) if grep -q '[^[:space:]]' <<< "$(secret "$name")"; then ok "secret $name"; else todo "the secret $name is empty"; fi ;;
      *_MODEL:missing) ;; # the API has a default
      *:missing) todo "the secret $name is missing" ;;
      *:unknown) todo "couldn't read the state of the secret $name" ;;
      *) todo "the latest version of the secret $name is $state: the API would not start" ;;
    esac
  done

  # Both read all the secrets when they start
  for name in "$api" "$pages"; do
    account=$(account_of "$name")
    # Its roles on the whole project, without those that come with a condition
    roles=$(gcloud projects get-iam-policy "$project" --flatten='bindings[].members' \
      --format='csv[no-heading](bindings.members,bindings.role,bindings.condition.title)' 2> /dev/null |
      awk -F, -v member="serviceAccount:$account" '$1 == member && $3 == "" { print $2 }' || true)
    if grep -qE '^roles/(owner|secretmanager\.(secretAccessor|admin))$' <<< "$roles"; then
      ok "$name may read every secret"
    else
      todo "the account of $name needs Secret Manager Secret Accessor on the whole project. It has: $(tr '\n' ' ' <<< "$roles")"
    fi
  done

  live_timeout=$(service "$api" "$project" spec.template.spec.timeoutSeconds)
  live_memory=$(service "$api" "$project" 'spec.template.spec.containers[0].resources.limits.memory')
  sandbox_memory=$(service "$api-sandbox" "$sandbox" 'spec.template.spec.containers[0].resources.limits.memory')
  if [ "${live_timeout:-0}" -ge 300 ]; then ok "the API's time limit: $live_timeout s"; else todo "the API's time limit is ${live_timeout:-unknown} s, and has to be at least 300"; fi
  if [ -n "$sandbox_memory" ] && [ "$(megabytes "$live_memory")" -ge "$(megabytes "$sandbox_memory")" ]; then
    ok "the API's memory: $live_memory (sandbox: $sandbox_memory)"
  else
    todo "the API's memory is ${live_memory:-unknown}; on sandbox it is ${sandbox_memory:-unknown}"
  fi
  for name in "$api $project" "$api-sandbox $sandbox"; do
    # shellcheck disable=SC2086 # two words
    look "${name% *}: $(service $name 'spec.template.spec.containers[0].resources.limits.cpu, spec.template.spec.containerConcurrency, spec.template.metadata.annotations["autoscaling.knative.dev/minScale"], spec.template.metadata.annotations["autoscaling.knative.dev/maxScale"], spec.template.spec.containers[0].startupProbe' | tr '\t' '|') (processors | requests at once | least | most | start probe)"
  done

  version=$(run sql instances describe "$database" --format='value(databaseVersion)' 2> /dev/null || true)
  major=$(cut -d_ -f2 <<< "$version")
  if [ "${major:-0}" -ge 13 ]; then ok "database $version"; else todo "the database is ${version:-unknown}, and has to be 13 or newer"; fi
  if old=$(run sql instances list --filter='name~^ji-cloud-rehearsal-' --format='value(name)' 2> /dev/null); then
    for name in $old; do
      todo "an old copy of the database is still there. Run: gcloud sql instances delete $name --project $project"
    done
  else
    todo "couldn't look for old copies of the database"
  fi

  jobs=
  for location in "$region" us-central1; do
    jobs+=$(run scheduler jobs list --location="$location" --format='value(httpTarget.uri,state)' 2> /dev/null || true)$'\n'
  done
  for job in media-clean update-algolia; do
    if grep -q "scheduler/${job}[[:space:]]*ENABLED" <<< "$jobs"; then ok "scheduled job $job"; else todo "the scheduled job $job isn't there, or is off"; fi
  done

  if run iam service-accounts describe "mcp-server@$project.iam.gserviceaccount.com" > /dev/null 2>&1; then
    ok 'the account of the MCP server'
  else
    todo 'the account of the MCP server is missing'
  fi

  while read -r name; do
    [ -z "$name" ] || look "function $name"
  done <<< "$(run functions list --format='value(name.basename(), environment, runtime, state, status)' 2> /dev/null | tr '\t' ' ' || true)"

  app=$(secret ALGOLIA_PROJECT_ID || true) key=$(secret ALGOLIA_MANAGEMENT_KEY || true)
  # The key goes through stdin, so that no other program sees it
  rights=$(printf 'url = "https://%s-dsn.algolia.net/1/keys/%s"\nheader = "X-Algolia-Application-Id: %s"\nheader = "X-Algolia-API-Key: %s"\n' \
    "$app" "$key" "$app" "$key" | curl -s -m 20 -K - | jq -r '.acl // [] | join(" ")' 2> /dev/null || true)
  if [[ " $rights " == *' settings '* && " $rights " == *' editSettings '* ]]; then
    ok 'the Algolia management key may read and change settings'
  else
    todo "the Algolia management key needs the rights settings and editSettings. It has: ${rights:-(it did not answer)}"
  fi
}

proxy_binary() {
  local found
  if found=$(command -v cloud-sql-proxy); then echo "$found"; return; fi
  curl -sSf -o "$work/cloud-sql-proxy" https://storage.googleapis.com/cloud-sql-connectors/cloud-sql-proxy/v2.20.0/cloud-sql-proxy.linux.amd64
  chmod +x "$work/cloud-sql-proxy"
  echo "$work/cloud-sql-proxy"
}

# Content that only the live site may have, and that the new code reads in another way
old_contents() {
  local unreadable modes no_video
  if ! IFS='|' read -r unreadable modes no_video < <(psql -X -At << 'SQL'
with activity as (
  select kind, contents -> 'content' as content from jig_data_module where kind in (6, 7, 8, 14)
  union all select kind, contents -> 'content' from course_data_module where kind in (6, 7, 8, 14)
  union all select kind, contents -> 'content' from playlist_data_module where kind in (6, 7, 8, 14)
  union all select kind, contents -> 'content' from resource_data_module where kind in (6, 7, 8, 14)
)
select count(*) filter (where kind in (6, 8) and jsonb_typeof(content) <> 'null'),
       count(*) filter (where kind = 14 and content ->> 'mode' not in ('Quiz', 'Worksheets', 'ProjectBasedLearning', 'ClassProject', 'Portfolio', 'Forms')),
       count(*) filter (where kind in (7, 14) and jsonb_typeof(content) = 'object' and not jsonb_path_exists(content, '$.base.stickers[*].Embed'))
from activity
SQL
  ); then
    todo "couldn't look for old contents"
    return
  fi
  # Tracing and Word Puzzles have numbers that other activities had years ago. Reading a JIG with one of those can fail.
  if [ "$unreadable" = 0 ]; then ok 'no old activity has the number of Tracing or Word Puzzles'; else todo "$unreadable old activities have the number of Tracing or Word Puzzles, and their JIGs may not open"; fi
  look "$modes Embed activities have a mode that is gone. They can't be opened, before the release either"
  look "$no_video Video and Embed activities have no video or page. They play as before, but can't be published again without one"
}

rehearse() {
  step 'Trying the new migrations on a copy of the database'
  local file name start took total=0 applied state='' sum
  copy="ji-cloud-rehearsal-$(date +%m%d%H%M%S)"
  echo "  Making the copy $copy. This takes 5 to 30 minutes; leave this tab open, and press Enter now and then, so that"
  echo "  Cloud Shell doesn't take you for gone. The copy is deleted at the end."
  echo "  If this tab closes before that, delete it yourself: gcloud sql instances delete $copy --project $project"
  if ! run sql instances clone "$database" "$copy" --async > /dev/null 2> "$work/clone"; then
    cat "$work/clone"
    # A 4xx means that Google refused, so there is no copy
    if grep -q 'HTTPError 4' "$work/clone" || is_gone "$copy"; then copy=''; fi
    todo "couldn't copy the database: see the message above"
    return
  fi
  for _ in {1..240}; do
    state=$(run sql instances describe "$copy" --format='value(state)' 2> /dev/null || true)
    [[ "$state" != RUNNABLE && "$state" != FAILED ]] || break
    printf .
    sleep 15
  done
  echo
  if [ "$state" != RUNNABLE ]; then todo "the copy of the database didn't get ready (${state:-no state})"; return; fi

  "$(proxy_binary)" --gcloud-auth --port 6543 "$project:$region:$copy" > "$work/proxy.log" 2>&1 &
  proxy_pid=$!
  PGPASSWORD=$(secret DB_PASS || true)
  export PGPASSWORD PGHOST=127.0.0.1 PGPORT=6543 PGUSER=postgres PGDATABASE=jicloud
  for _ in {1..30}; do psql -Atc 'select 1' > /dev/null 2>&1 && break; sleep 2; done
  # Without our own proxy, psql could reach another database
  if ! kill -0 "$proxy_pid" 2> /dev/null || ! applied=$(psql -Atc "select version || ' ' || encode(checksum, 'hex') from _sqlx_migrations where success"); then
    tail -n 5 "$work/proxy.log"
    todo "couldn't connect to the copy of the database"
    return
  fi

  # The API doesn't start if a migration that ran is gone, or isn't the same any more
  while read -r name sum; do
    file=$(compgen -G "$root/backend/api/migrations/${name}_*.sql" || true)
    if [ -z "$file" ]; then
      [ "$name" = "$withdrawn_migrations" ] || todo "the migration $name ran on the live site, but isn't in the code: the API would not start"
    elif [ "$(sha384sum < "$file" | cut -d' ' -f1)" != "$sum" ]; then
      todo "the migration $name was changed after it ran on the live site: the API would not start"
    fi
  done <<< "$applied"

  for file in "$root"/backend/api/migrations/*.sql; do
    name=$(basename "$file" .sql)
    ! grep -q "^${name%%_*} " <<< "$applied" || continue
    start=$(date +%s%3N)
    # As the API does it: each in a transaction of its own. Terse, because the details of an error can hold people's data.
    if ! psql -q -X -v ON_ERROR_STOP=1 -v VERBOSITY=terse --single-transaction -f "$file" > "$work/out" 2>&1; then
      cat "$work/out"
      todo "the migration $name FAILED on the copy"
      return
    fi
    took=$(($(date +%s%3N) - start))
    total=$((total + took))
    printf '  %7d ms  %s\n' "$took" "$name"
    [ "$took" -lt 10000 ] || look "the migration $name takes $((took / 1000)) s"
  done
  if [ "$total" -lt 120000 ]; then
    ok "all new migrations work on a copy of the database, in $((total / 1000)) s together"
  else
    todo "the new migrations work, but take $((total / 1000)) s together: Cloud Run may give up on the API's start"
  fi
  look "to send to Algolia again: $(psql -Atc "select (select count(*) from image_metadata join image_upload on image_id = id where last_synced_at is not null and not has_english_index and processed_at is not null) || ' images and ' || (select count(*) from jig_data join jig on jig.live_id = jig_data.id where last_synced_at is not null and not has_english_index) || ' JIGs'")"
  old_contents
}

echo "Project $project, as $(gcloud config get-value account 2> /dev/null)"
look "this is version $(git -C "$root" log -1 --format='%h of %cd' --date=iso 2> /dev/null || echo unknown)"
case "${1:-all}" in all | secrets | accounts | check | rehearse) rights "${1:-all}" ;; esac
case "${1:-all}" in
  all) secrets; accounts; check; rehearse ;;
  secrets) secrets ;;
  accounts) accounts ;;
  check) check ;;
  rehearse) rehearse ;;
  *) echo "Usage: $0 [secrets|accounts|check|rehearse]" >&2; exit 1 ;;
esac
