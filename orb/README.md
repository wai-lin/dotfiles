# Local services

Shared dev services for every project, run with Docker Compose in OrbStack (any Docker engine works). Defined in [services/compose.yaml](services/compose.yaml); `mise bootstrap` starts them through `[bootstrap.compose.services]` in `mise.toml`.

Traefik is the only container with published ports. It forwards each port to its service, as set in [services/traefik.yaml](services/traefik.yaml).

All credentials are local-only dev values. Don't use them for anything real.

## Services

| Service | Port | URL / connection | Login |
| --- | --- | --- | --- |
| Postgres 18 | 5432 | `postgres://postgres:postgres@localhost:5432/postgres` | postgres / postgres |
| pgweb (Postgres UI) | 8082 | http://localhost:8082 | none |
| Redis 8 | 6379 | `redis://localhost:6379` | none |
| Redis Insight (Redis UI) | 8083 | http://localhost:8083 | none (accept the terms on first open) |
| Turso (libSQL) | 8080 | `http://<db>.turso.localhost:8080`, one URL per database | none |
| Turso admin API | 8081 | http://localhost:8081 | none |
| S3 (RustFS) | 9000 | http://localhost:9000 | rustfsadmin / rustfsadmin |
| S3 console | 9001 | http://localhost:9001/rustfs/console/ | rustfsadmin / rustfsadmin |

## Notes

**Turso:** each database gets its own hostname, and plain `localhost:8080` is the built-in `default` database. Create and delete databases through the admin API:

```bash
curl -X POST localhost:8081/v1/namespaces/<db>/create -H 'content-type: application/json' -d '{}'
```

```bash
curl -X DELETE localhost:8081/v1/namespaces/<db>
```

**S3:**
- Use path-style addressing (`forcePathStyle: true` in the AWS SDK) with any region, such as `us-east-1`.
- Create buckets in the console or with the AWS CLI:

```bash
aws --endpoint-url http://localhost:9000 s3 mb s3://<bucket>
```

## Commands

Start or update everything:

```bash
docker compose -f ~/dotfiles/orb/services/compose.yaml up -d
```

Show what's running:

```bash
docker compose -f ~/dotfiles/orb/services/compose.yaml ps
```

Stop everything (data stays in the volumes):

```bash
docker compose -f ~/dotfiles/orb/services/compose.yaml down
```
