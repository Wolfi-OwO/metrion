# UC-01 Sign in

|               |                          |
| ------------- | ------------------------ |
| Primary actor | Account owner            |
| Goal          | Reach the own projects.  |
| Trigger       | The owner opens Metrion. |

## Preconditions

- The owner has a Google, Microsoft or GitHub account.

## Main success scenario

1. The owner picks a sign-in provider.
2. The provider confirms who they are.
3. Metrion opens a session and shows the dashboard.

## Extensions

- 1a. The visitor opens the public demo instead and gets a short read-only session.
- 2a. The provider refuses or the request expired: no session is opened.

## Postconditions

- A session is open. It ends after three days, a demo session after two hours.
