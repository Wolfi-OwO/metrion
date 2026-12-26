# UC-07 Publish uptime

|               |                                                  |
| ------------- | ------------------------------------------------ |
| Primary actor | Account owner                                    |
| Goal          | Show visitors how reliable a service has been.   |
| Trigger       | The owner makes an application publicly visible. |

## Preconditions

- The project receives uptime checks.

## Main success scenario

1. The owner switches public status on.
2. A visitor's page asks for the project's uptime.
3. Metrion returns the history.

## Extensions

- 2a. The project did not opt in: nothing is returned.

## Postconditions

- Only the opted-in uptime is public.
