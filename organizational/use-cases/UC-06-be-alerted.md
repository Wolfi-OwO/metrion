# UC-06 Be alerted by email

|               |                                                       |
| ------------- | ----------------------------------------------------- |
| Primary actor | Account owner                                         |
| Goal          | Learn about a problem without watching the dashboard. |
| Trigger       | A measurement crosses a threshold.                    |

## Preconditions

- A threshold exists for the metric.
- Alert email is configured.

## Main success scenario

1. The owner sets warning and critical limits.
2. The evaluator checks them every minute.
3. A status change is recorded and mailed.

## Extensions

- 2a. A failing dependency explains the problem: the alert says so.
- 2b. The threshold or project is switched off: nothing is sent.

## Postconditions

- The current status and its history are visible.
