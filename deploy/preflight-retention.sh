#!/bin/sh
set -eu

# The release service writes only timestamped .dump and .partial files here.
find "$1" -maxdepth 1 -type f -mtime +29 \
  \( -name '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z-*.dump' \
     -o -name '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z-*.partial' \) \
  -delete
