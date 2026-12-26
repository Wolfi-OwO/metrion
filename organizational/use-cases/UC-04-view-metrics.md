# UC-04 View metrics

|               |                                       |
| ------------- | ------------------------------------- |
| Primary actor | Account owner                         |
| Goal          | See how a resource behaves over time. |
| Trigger       | The owner opens a project.            |

## Preconditions

- The project has received data.

## Main success scenario

1. The owner picks a resource and a time range.
2. Metrion returns a downsampled series.
3. The dashboard draws the chart.

## Extensions

- 1a. Nothing was sent in the range: an empty state says so.
- 1b. The project is someone else's: it is reported as not found.

## Postconditions

- Nothing is changed.
