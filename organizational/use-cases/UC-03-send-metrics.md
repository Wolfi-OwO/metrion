# UC-03 Send metrics

|               |                                      |
| ------------- | ------------------------------------ |
| Primary actor | Reporting program                    |
| Goal          | Store measurements.                  |
| Trigger       | The program has something to report. |

## Preconditions

- The program holds a valid API key.

## Main success scenario

1. The program posts one or more points to the ingest endpoint.
2. Metrion checks the key and the shape of the data.
3. The points are stored under the key's project.

## Extensions

- 2a. Unknown or revoked key: refused.
- 2b. Invalid data: refused with the reason.
- 2c. Too many permanent uptime rows in an hour: refused.

## Postconditions

- The points can be charted and evaluated.
