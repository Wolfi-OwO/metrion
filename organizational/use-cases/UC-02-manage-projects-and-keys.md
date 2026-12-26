# UC-02 Manage projects and ingest keys

|               |                                                |
| ------------- | ---------------------------------------------- |
| Primary actor | Account owner                                  |
| Goal          | Get a key that one program can send data with. |
| Trigger       | A new program should report to Metrion.        |

## Preconditions

- The owner is signed in.

## Main success scenario

1. The owner creates a project.
2. The owner creates an API key for it.
3. Metrion shows the key once.

## Extensions

- 2a. The key is bound to one registered application.
- 3a. The key is lost or leaked: the owner revokes it and creates another.

## Postconditions

- Data sent with the key lands in that project only.
