# Startup exercise

Use a disposable directory with Go 1.23+, Bash, OpenSSL, and Docker Compose v2. Copy this folder there. Supply the three files below. The test supplies the blocking service function. The command copies your Go files into a temporary Go module and starts a disposable PostgreSQL 17 container on a random loopback port. Use only this local database configuration without external volumes. Do not provide production credentials.

## compose.yaml

Add the Unit 1 image and health check directly under db at the same indentation as environment.

```yaml
services:
  db:
    environment:
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?provided by check.sh}
    ports:
      - "127.0.0.1::5432"
```

## internal/store/pool.go

Use package store with the supplied imports and function signature. Write the body from the ticket.

```go
package store

import (
    "context"
    "errors"
    "fmt"
    "os"
    "time"
    "github.com/jackc/pgx/v5/pgxpool"
)

func openPool(parent context.Context, localDev bool, localURL string) (*pgxpool.Pool, error)
```

## internal/store/run.go

```go
package store

import "context"

func run(parent context.Context, localDev bool, localURL string) error
```

## Supplied check

Run `bash check.sh` from this directory. The harness uses the two sanitized error messages shown in the lesson. Paste the readiness output and verbose test results. The reviewer must inspect the shared five-second deadline and failed-probe closure in code. Passing tests alone cannot prove either property.
