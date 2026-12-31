ARG CANDIDATE=ideaproxima:local
FROM ${CANDIDATE} AS application
# Upstream rclone 1.76.1. The isolated rehearsal serves S3 with this same binary.
FROM docker.io/rclone/rclone@sha256:62dae32d3bf7a5d665b6bdb184ae8a154f94a4ef3481de0172d9f25768166134 AS client
FROM postgres:17-alpine
COPY --from=client /usr/local/bin/rclone /usr/local/bin/
COPY rclone.LICENSE /usr/local/share/licenses/rclone/LICENSE
COPY --from=application /usr/local/bin/node /usr/local/bin/
WORKDIR /app
COPY --from=application /app /app
COPY archive.mjs verify.mjs ./
RUN mkdir /transfer && chown 1000:1000 /transfer
USER 1000:1000
ENV HOME=/tmp NODE_ENV=test LOG_FORMAT=json JOBS_MODE=off LOG_REQUESTS=false
RUN node --version && rclone version
ENTRYPOINT ["node"]
