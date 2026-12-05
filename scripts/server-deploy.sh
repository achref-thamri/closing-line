#!/usr/bin/env bash
# Deploys a tar of the repo read from stdin, then waits for the container to report healthy.
#
# Installed on the server as ~/bin/deploy-closing-line and bound to the CI deploy key in ~/.ssh/authorized_keys:
#   command="/home/bot/bin/deploy-closing-line",restrict ssh-ed25519 AAAA... github-actions-deploy-closing-line
# so that key can run nothing else. After changing this file, copy it to the server again by hand.
set -euo pipefail

APP_DIR="$HOME/closing-line"
SERVICES=(worker web)

# A restart costs at most a minute of ticks; job windows are wider, so no deploy window is needed.
# Every app deployed to this server takes the same lock file, so two builds never run at once.
exec 9>"$HOME/.deploy.lock"
flock -n 9 || { echo "another deploy is running" >&2; exit 75; }

# Unpack aside first, so empty or partial input never touches the running checkout.
incoming=$(mktemp -d)
shipped=$(mktemp)
trap 'rm -rf "$incoming" "$shipped"' EXIT
tar -xf - -C "$incoming"
[[ -f $incoming/docker-compose.yml && -f $incoming/package.json ]] || { echo "input is not the repo" >&2; exit 65; }
(cd "$incoming" && find . \( -type f -o -type l \) -print | LC_ALL=C sort) >"$shipped"
mkdir -p "$APP_DIR"
# The backup container runs backup.sh as one long loop, and Compose doesn't recreate it for a change to a mounted
# file, so note a change here and recreate it below. Only then: recreating it during the 03:00 dump would cut it short.
backup_changed=false
cmp -s "$incoming/docker/backup.sh" "$APP_DIR/docker/backup.sh" || backup_changed=true
cp -a "$incoming/." "$APP_DIR/"

# Files the previous deploy shipped that this one does not were deleted from the repo; remove them so they stop
# reaching Docker builds. Files made on the server (.env) were never shipped, so they are never on the list.
manifest="$APP_DIR/.deployed-files"
if [[ -f $manifest ]]; then
    LC_ALL=C comm -23 "$manifest" "$shipped" | while IFS= read -r path; do rm -f -- "$APP_DIR/$path"; done
fi
cp "$shipped" "$manifest"

cd "$APP_DIR"
docker compose build
# Stop the worker while Postgres still runs: a new Postgres image recreates it first, and the worker's clean-shutdown
# write would then fail and the next start would alert about a crash.
docker compose stop worker
docker compose up -d --remove-orphans
if $backup_changed; then
    docker compose up -d --no-deps --force-recreate backup
    echo "backup.sh changed: backup container recreated"
fi

for _ in $(seq 1 36); do
    unhealthy=()
    for service in "${SERVICES[@]}"; do
        status=$(docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q "$service")")
        [[ $status == healthy ]] || unhealthy+=("$service:$status")
    done
    if ((${#unhealthy[@]} == 0)); then
        echo "deployed: ${SERVICES[*]} healthy"
        # Every build leaves cache and an untagged old image behind. Both projects on this server build here, so cap
        # the shared build cache by size (enough for fast rebuilds) rather than by age.
        # Cleanup only: the new containers are already healthy, so a failure here warns instead of failing the deploy.
        docker builder prune -f --max-used-space 3gb >/dev/null || echo "warning: build cache prune failed" >&2
        docker image prune -f >/dev/null || echo "warning: image prune failed" >&2
        exit 0
    fi
    sleep 5
done
echo "not healthy within 3 minutes: ${unhealthy[*]}" >&2
docker compose logs --tail=30 "${SERVICES[@]}" >&2
exit 1
