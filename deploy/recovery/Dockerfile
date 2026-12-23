ARG CANDIDATE=ideaproxima:local
FROM ${CANDIDATE} AS application
FROM minio/mc@sha256:a7fe349ef4bd8521fb8497f55c6042871b2ae640607cf99d9bede5e9bdf11727 AS client
FROM postgres:17-alpine
COPY --from=client /usr/bin/mc /usr/local/bin/
COPY --from=application /usr/local/bin/node /usr/local/bin/
WORKDIR /app
COPY --from=application /app /app
COPY archive.mjs verify.mjs ./
RUN mkdir /transfer && chown 1000:1000 /transfer && node --version && mc --version
USER 1000:1000
ENV HOME=/tmp NODE_ENV=test LOG_FORMAT=json JOBS_MODE=off LOG_REQUESTS=false
ENTRYPOINT ["node"]
