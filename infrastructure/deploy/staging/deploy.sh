#!/usr/bin/env bash
# Forced command for the Metrion staging key (installed as /opt/metrion-staging/deploy.sh):
#   command="/opt/metrion-staging/deploy.sh",restrict ssh-ed25519 AAAA...
# Two calls per deployment, like production:
#   1. no command, a tarball of the migrator on stdin  -> migrates the staging database
#   2. the command `<tag>` (vX.Y.Z or main-<7 hex>)   -> pulls both images, restarts the stack, smoke-tests it
# Nothing here touches the production stack or its database.
set -euo pipefail
cd /opt/metrion-staging
exec 7>/run/lock/vps-deploy.lock
flock -w 1200 7 || { echo "another deploy held the VPS lock for 20 minutes" >&2; exit 1; }
set -a; . ./.env; set +a
P=(docker compose -p metrion-staging -f docker-compose.yml)

CMD="${SSH_ORIGINAL_COMMAND:-${*:-}}"

# `stop` frees the RAM once production runs the release; `start` brings the same build back. Data volumes stay.
case "$CMD" in
    stop|start)
        ids=$(docker ps -a -q --filter "label=com.docker.compose.project=metrion-staging")
        [ -n "$ids" ] && docker "$CMD" $ids >/dev/null
        echo "STAGING ${CMD^^} OK"
        exit 0 ;;
esac
if [ -z "$CMD" ]; then
    # compose validates every service, even when only the database is started; the tag is a placeholder here.
    export STAGING_TAG=main-0000000
    rm -rf migrate && mkdir migrate
    tar xz -C migrate
    "${P[@]}" up -d db
    for _ in $(seq 1 60); do
        [ "$(docker inspect -f '{{.State.Health.Status}}' metrion-staging-db-1 2>/dev/null)" = healthy ] && break
        sleep 2
    done
    cd migrate
    npm install pg@8.23.0 --omit=dev --no-save --no-audit --no-fund >/dev/null
    DATABASE_URL="postgres://metrion:${POSTGRES_PASSWORD}@127.0.0.1:5433/metrion?sslmode=require&uselibpqcompat=true" node dist/migrate.js
    echo "MIGRATED"
    exit 0
fi

TAG="${CMD#deploy }"
[[ "$TAG" =~ ^v[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$ || "$TAG" =~ ^main-[0-9a-f]{7}$ ]] \
    || { echo "refusing: '${CMD}' is not a release tag or main-<sha>" >&2; exit 64; }
export STAGING_TAG="$TAG"
for attempt in 1 2 3 4 5; do "${P[@]}" pull ingest staging-viewer && break; echo "pull failed (${attempt}/5)" >&2; sleep $((attempt * 8)); done
"${P[@]}" up -d --force-recreate ingest staging-viewer

probe() { docker exec "metrion-staging-$1-1" node -e "$2"; }
ready() { # service port
    local ok=0
    for _ in $(seq 1 60); do
        if probe "$1" "fetch('http://127.0.0.1:$2/api/v1/health/liveness').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null; then ok=$((ok + 1)); [ "$ok" -ge 3 ] && return 0; else ok=0; fi
        sleep 2
    done
    return 1
}
ready ingest 8090 && ready staging-viewer 8080 || { echo "staging: ${TAG} never became ready" >&2; "${P[@]}" logs --tail 60 ingest staging-viewer >&2; exit 1; }

probe staging-viewer "
(async()=>{
  const bad=[];
  let r=await fetch('http://127.0.0.1:8080/'); if(r.status!==200) bad.push('viewer shell '+r.status);
  r=await fetch('http://127.0.0.1:8080/api/v1/projects'); if(r.status!==401) bad.push('anonymous project list gave '+r.status+', wanted 401');
  if(bad.length){console.error('SMOKE FAILED\n'+bad.join('\n'));process.exit(1)}
  console.log('smoke ok');
})().catch(e=>{console.error(e);process.exit(1)});
"
echo "STAGING OK ${TAG}"
