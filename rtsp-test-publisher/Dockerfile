FROM jrottenberg/ffmpeg:6.1-alpine

RUN apk add --no-cache busybox-extras

COPY entrypoint.sh /usr/local/bin/rtsp-test-publisher
RUN chmod 755 /usr/local/bin/rtsp-test-publisher

ENTRYPOINT ["/bin/sh", "/usr/local/bin/rtsp-test-publisher"]
