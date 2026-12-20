package store

import (
 "context"
 "errors"
 "os"
 "strings"
 "github.com/jackc/pgx/v5/pgconn"
 "testing"
 "time"

 "github.com/jackc/pgx/v5/pgxpool"
)

var observed *pgxpool.Pool
var stop = errors.New("simulated service stop")

func serve(ctx context.Context, pool *pgxpool.Pool) error {
 observed = pool
 if err := pool.Ping(ctx); err != nil { return errors.New("pool unavailable during service") }
 return stop
}

func TestStartup(t *testing.T) {
 url := os.Getenv("TEST_IDLE_URL")
 if url == "" { t.Fatal("Use check.sh with a disposable local database") }
 ctx := context.Background()
 t.Run("empty production",func(t *testing.T){
  t.Setenv("DATABASE_URL","")
  p, err := openPool(ctx,false,url)
  if p!=nil || err==nil || err.Error()!="database configuration missing" { t.Fatal("expected sanitized rejection") }
 })
 t.Run("malformed",func(t *testing.T){
  t.Setenv("DATABASE_URL","postgres://bad:secret@localhost:invalid/db")
  p, err := openPool(ctx,true,url)
  if p!=nil || err==nil || err.Error()!="invalid database configuration" { t.Fatal("expected sanitized parse rejection") }
 })
 t.Run("local fallback and limits",func(t *testing.T){
  t.Setenv("DATABASE_URL","")
  p, err := openPool(ctx,true,url)
  if err!=nil || p==nil { t.Fatal("local fallback unavailable") }
  defer p.Close()
  cfg:=p.Config()
  t.Logf("maximum=%d minimum=%d",cfg.MaxConns,cfg.MinConns)
  if cfg.MaxConns!=8 || cfg.MinConns!=0 { t.Fatal("budget mismatch") }
 })
 t.Run("earlier parent deadline",func(t *testing.T){
  t.Setenv("DATABASE_URL",url)
  parent, cancel:=context.WithDeadline(ctx,time.Now().Add(-time.Second))
  defer cancel()
  p, err := openPool(parent,false,"")
  if p!=nil || !errors.Is(err,context.DeadlineExceeded) { t.Fatal("earlier deadline or cause lost") }
 })
 t.Run("rejected credentials",func(t *testing.T){
  t.Setenv("DATABASE_URL",strings.Replace(url,os.Getenv("POSTGRES_PASSWORD"),"wrong",1))
  p, err:=openPool(ctx,false,"")
  var cause *pgconn.PgError
  if p!=nil || !errors.As(err,&cause) || cause.Code!="28P01" { t.Fatal("expected wrapped connection error") }
 })
 t.Run("service ownership",func(t *testing.T){
  t.Setenv("DATABASE_URL",url)
  observed=nil
  if !errors.Is(run(ctx,false,""),stop) || observed==nil { t.Fatal("service never used a live pool") }
  if observed.Ping(ctx)==nil { t.Fatal("pool still usable after return") }
 })
}
