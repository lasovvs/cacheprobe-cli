# cacheprobe-cli

Probe cache headers for a CSV list of URLs. The CLI sends HEAD requests and reports status, max-age, ETag, and Last-Modified values.

```sh
node --experimental-strip-types src/cacheprobe.ts urls.csv --method HEAD
```

Input is a CSV with a `url` column or one URL per line. Use `--json` for machine-readable output.

Run the test suite with:

```sh
node --experimental-strip-types --test tests/*.test.ts
```
