#!/usr/bin/env bash
# Start a built production image and run e2e-production/ against it: security headers on every
# kind of response, and a Chromium run of the main pages with zero CSP violations.
#
#   docker compose -f docker-compose.ci.yml build
#   tools/production-image-check.sh [image]     # default: the docker-compose.ci.yml image
#
# Safe for a Docker-in-Docker agent: no bind mounts and no published ports. The tests are baked
# into the docker-compose.test.yml image and run inside the web container's network namespace.
# Containers get Docker's random names, so concurrent builds on one daemon cannot collide.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

IMAGE="${1:-$(docker compose -f docker-compose.ci.yml config --images)}"

docker compose -f docker-compose.test.yml build test
TEST_IMAGE="$(docker compose -f docker-compose.test.yml config --images)"

WEB="$(docker run -d "$IMAGE")"
trap 'docker rm -fv "$WEB" >/dev/null 2>&1 || true' EXIT

for _ in $(seq 1 30); do
    docker exec "$WEB" wget -q -O /dev/null http://127.0.0.1:8080/ 2>/dev/null && break
    [ "$(docker inspect -f '{{.State.Running}}' "$WEB")" = true ] || break
    sleep 1
done
docker exec "$WEB" wget -q -O /dev/null http://127.0.0.1:8080/ || {
    echo "production-image-check: $IMAGE does not serve on :8080" >&2
    docker logs "$WEB" >&2
    exit 1
}

docker run --rm --network "container:$WEB" -e BASE_URL=http://127.0.0.1:8080 "$TEST_IMAGE" \
    npx playwright test --config playwright.production.config.ts
echo "production-image-check: PASS ($IMAGE)"
