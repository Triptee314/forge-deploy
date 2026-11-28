# forge-deploy

Docker Compose, seed script and notes for running IMG Forge.

## Start the infrastructure

    docker compose up -d
    docker compose ps          # every service should be "running" / "healthy"

## Check it works

| What | How |
|---|---|
| Identity DB | `psql postgresql://forge:forge@localhost:5441/identity` |
| Tracker DB | `psql postgresql://forge:forge@localhost:5442/tracker` |
| AI DB | `psql postgresql://forge:forge@localhost:5443/ai` |
| NATS | open http://localhost:8222 |
| Mail inbox (OTP emails) | open http://localhost:8025 |

## Ports

| Port | Service |
|---|---|
| 5441, 5442, 5443 | identity-db, tracker-db, ai-db |
| 4222, 8222 | NATS client, NATS monitoring |
| 1025, 8025 | Mailhog SMTP, Mailhog web |

## Rules

- One database per service. Nothing connects to another service's database.
- Services share only the `forge-contracts` repo (generated types).
