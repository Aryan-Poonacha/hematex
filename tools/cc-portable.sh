#!/bin/bash
# Links so that glibc 2.34 is enough (Ubuntu 22.04, Debian 12, RHEL 9), not 2.36.
exec "${CC:-clang-19}" "${@//,pack-relative-relocs/,nopack-relative-relocs}"
