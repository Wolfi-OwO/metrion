FROM public.ecr.aws/docker/library/alpine:3.20
RUN apk upgrade --no-cache && apk add --no-cache openssh-client autossh
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ARG APP_VERSION=dev
ARG APP_REVISION=
ARG APP_BUILD_DATE=
ARG OCI_SOURCE="https://github.com/Wolfi-OwO/metrion"
LABEL org.opencontainers.image.title="metrion-db-tunnel-sidecar" \
    org.opencontainers.image.description="SSH tunnel sidecar that exposes the Metrion database to a remote agent" \
    org.opencontainers.image.vendor="Wolfi-OwO" \
    org.opencontainers.image.source="${OCI_SOURCE}" \
    org.opencontainers.image.url="${OCI_SOURCE}" \
    org.opencontainers.image.licenses="MIT" \
    org.opencontainers.image.version="${APP_VERSION}" \
    org.opencontainers.image.revision="${APP_REVISION}" \
    org.opencontainers.image.created="${APP_BUILD_DATE}"
ENTRYPOINT ["/entrypoint.sh"]
