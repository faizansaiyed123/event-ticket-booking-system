#!/bin/sh
set -eu

: "${POSTGRES_DEV_USER:?POSTGRES_DEV_USER is required}"
: "${POSTGRES_DEV_PASSWORD:?POSTGRES_DEV_PASSWORD is required}"
: "${POSTGRES_TEST_USER:?POSTGRES_TEST_USER is required}"
: "${POSTGRES_TEST_PASSWORD:?POSTGRES_TEST_PASSWORD is required}"

psql \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 \
  --set=dev_user="$POSTGRES_DEV_USER" \
  --set=dev_password="$POSTGRES_DEV_PASSWORD" \
  --set=test_user="$POSTGRES_TEST_USER" \
  --set=test_password="$POSTGRES_TEST_PASSWORD" <<'SQL'
CREATE ROLE :"dev_user" LOGIN PASSWORD :'dev_password';
CREATE DATABASE event_ticket_booking_dev OWNER :"dev_user";
REVOKE CONNECT ON DATABASE event_ticket_booking_dev FROM PUBLIC;
GRANT CONNECT ON DATABASE event_ticket_booking_dev TO :"dev_user";

CREATE ROLE :"test_user" LOGIN PASSWORD :'test_password';
CREATE DATABASE event_ticket_booking_test OWNER :"test_user";
REVOKE CONNECT ON DATABASE event_ticket_booking_test FROM PUBLIC;
GRANT CONNECT ON DATABASE event_ticket_booking_test TO :"test_user";
SQL
